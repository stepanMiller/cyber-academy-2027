'use strict';
// Optional single-node service. No user-supplied path, SQL or shell is executed.
const http = require('node:http');
const profiles = require('./profiles.cjs');
const oauth = require('./mcp/oauth.cjs');
const { createCloud } = require('./cloud.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');
const { createHash, randomBytes, randomUUID } = require('node:crypto');

const HOST = '127.0.0.1';
const DB_PATH = path.join(__dirname, 'private', 'academy.sqlite');
const INDEX = path.join(__dirname, 'dist', 'index.html');
const MAX_STATE = 900000;
const LIFETIME = 12 * 60 * 60;
const token = () => randomBytes(32).toString('base64url');
const digest = (type, text) => createHash('sha256').update(type + ':' + text).digest('hex');
const validKey = key => typeof key === 'string' && /^[A-Za-z0-9_-]{43}$/.test(key);
const schemaVersion = db => db.prepare('PRAGMA user_version').get().user_version;

function openDatabase(file = DB_PATH) {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    if (!fs.existsSync(file)) fs.closeSync(fs.openSync(file, 'wx', 0o600));
  }
  const db = new DatabaseSync(file, { timeout: 2500 });
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA trusted_schema = OFF; PRAGMA secure_delete = ON;');
    if (schemaVersion(db) === 0) {
      db.exec(`
        BEGIN IMMEDIATE;
        CREATE TABLE accounts (
          id TEXT PRIMARY KEY, key_hash TEXT NOT NULL UNIQUE,
          revision INTEGER NOT NULL DEFAULT 0 CHECK(revision >= 0),
          state TEXT, modified INTEGER NOT NULL
        ) STRICT;
        CREATE TABLE sessions (
          hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
          expires INTEGER NOT NULL
        ) STRICT;
        CREATE INDEX by_expiry ON sessions(expires);
        PRAGMA user_version = 1;
        COMMIT;
      `);
    }
    if (schemaVersion(db) !== 1) throw new Error('Несовместимая версия БД');
    profiles.install(db);
    oauth.install(db);
    return db;
  } catch (e) {
    db.close();
    throw e;
  }
}

function createUser(db) {
  const id = randomUUID(), key = token();
  db.prepare('INSERT INTO accounts(id,key_hash,modified) VALUES (?,?,?)')
    .run(id, digest('key', key), Date.now());
  return { id, key };
}

function rotateKey(db, id) {
  const key = token();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare("UPDATE accounts SET key_hash=? WHERE id=? AND key_hash NOT LIKE 'cloud:%'").run(digest('key', key), id).changes)
      throw new Error('Профиль не найден');
    db.prepare('DELETE FROM sessions WHERE account=?').run(id);
    db.prepare('DELETE FROM grants WHERE account=?').run(id);
    db.exec('COMMIT');
    return { id, key };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// A backup must be new. Even a failed backup never replaces an older one.
async function snapshot(db, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.closeSync(fs.openSync(file, 'wx', 0o600));
  await backup(db, file);
  const image = new DatabaseSync(file);
  try {
    image.exec('PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;');
    profiles.install(image);
    oauth.install(image);
    image.exec('DELETE FROM sessions; DELETE FROM grants; VACUUM;');
    if (schemaVersion(image) !== 1 || image.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
      throw new Error('Ошибка проверки резервной копии');
  } finally {
    image.close();
  }
}

class ClientError extends Error {
  constructor(status) { super(); this.status = status; }
}
function invalid(status = 400) { throw new ClientError(status); }

// Drain over-limit requests without buffering their full bodies.
async function rawBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) invalid(413);
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes <= limit) chunks.push(chunk);
  }
  if (bytes > limit) invalid(413);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)); }
  catch { invalid(); }
}

async function jsonBody(req, limit) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type'] || '')) invalid(415);
  const raw = await rawBody(req, limit);
  try {
    const value = JSON.parse(raw, (key, x) => {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) invalid();
      if (typeof x === 'number' && !Number.isFinite(x)) invalid();
      return x;
    });
    if (!value || Array.isArray(value) || typeof value !== 'object') invalid();
    return value;
  } catch {
    invalid();
  }
}

function createServer(db, options = {}) {
  const external = options.origin;
  if (external && (!external.startsWith('https://') || new URL(external).origin !== external))
    throw new Error('ACADEMY_ORIGIN должен быть точным HTTPS origin без пути и завершающего слеша');
  const cookieName = external ? '__Host-academy' : 'academy_local';
  const cookie = (sid, seconds) => cookieName + '=' + sid + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    seconds + (external ? '; Secure' : '');
  const clock = options.clock || Date.now;
  const cloud = options.cloud;
  const store = profiles.createProfiles(db, cloud, clock, invalid);
  const remove = db.prepare('DELETE FROM sessions WHERE hash=?');
  let badLogins = [];
  let logins = 0;
  async function authenticate({ key, email, password }) {
    const now = clock();
    badLogins = badLogins.filter(t => now - t < 60000);
    if (badLogins.length + logins >= 10) invalid(429);
    logins++;
    try {
      let identity;
      if (cloud) {
        try { identity = await cloud.login(email, password); }
        catch (e) { invalid(e.status === 429 ? 429 : 502); }
        if (identity) {
          const marker = 'cloud:' + identity.id;
          db.prepare('INSERT OR IGNORE INTO accounts(id,key_hash,modified) VALUES (?,?,?)')
            .run(identity.id, marker, clock());
          if (!db.prepare('SELECT 1 FROM accounts WHERE id=? AND key_hash=?').get(identity.id, marker)) invalid(403);
        }
      } else if (validKey(key)) {
        identity = db.prepare('SELECT id FROM accounts WHERE key_hash=?').get(digest('key', key));
      }
      if (!identity) { badLogins.push(now); invalid(401); }
      return identity;
    } finally { logins--; }
  }
  function requireSite(req, origin) {
    const h = req.headers;
    if (h['x-academy'] !== '1' ||
        ((req.method !== 'GET' || h.origin !== undefined) && h.origin !== origin) ||
        (h['sec-fetch-site'] && h['sec-fetch-site'] !== 'same-origin')) invalid(403);
  }
  const mcp = oauth.createOAuth(db, { clock, authenticate, jsonBody, rawBody, fail:invalid,
    read:store.read, cloud:!!cloud, requireSite });
  const cleanup = () => {
    mcp.gc();
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(clock());
  };
  cleanup();

  const server = http.createServer({
    maxHeaderSize: 8192, headersTimeout: 10000, requestTimeout: 15000, keepAliveTimeout: 4000
  }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const send = (status, data) => {
      res.statusCode = status;
      res.end(status === 202 ? undefined : JSON.stringify(data));
    };
    try {
      const origin = external || 'http://' + HOST + ':' + req.socket.localPort;
      const headers = req.headers;
      if (headers.host !== new URL(origin).host) invalid(403);
      const route = req.method + ' ' + req.url;
      if (route === 'GET /' || route === 'HEAD /') {
        const html = fs.readFileSync(options.index || INDEX, 'utf8')
          .replace('<meta name="academy-server" content="0">', cloud ? '<meta name="academy-server" content="supabase">' : '<meta name="academy-server" content="1">');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('X-Academy-Server', '1');
        return res.end(req.method === 'GET' ? html : undefined);
      }
      if (req.url.startsWith('/oauth/') || req.url.startsWith('/.well-known/') ||
          /^\/mcp(?:\?|$)/.test(req.url) || route === 'POST /api/mcp/authorize')
        return await mcp.route(req, res, origin, send);
      const history = /^GET \/api\/backups(?:\/(0|[1-9][0-9]{0,15}))?$/.exec(route);
      if (!history && !['POST /api/login','POST /api/logout','GET /api/progress',
        'PUT /api/progress','POST /api/mcp/revoke'].includes(route)) invalid(404);
      requireSite(req, origin);
      const sid = (headers.cookie || '').split(/;\s*/).find(item => item.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
      const hash = validKey(sid) ? digest('session', sid) : '';
      if (route === 'POST /api/login') {
        const identity = await authenticate(await jsonBody(req, 4096));
        const fresh = token();
        const ctx = { id: identity.id, hash: digest('session', fresh) };
        cleanup();
        db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(ctx.hash, ctx.id, clock()+LIFETIME*1000);
        try {
          if (cloud) db.prepare('INSERT INTO upstream VALUES (?,?)').run(ctx.hash, identity.sealed);
          const profile = await store.read(ctx);
          remove.run(hash);
          res.setHeader('Set-Cookie', cookie(fresh, LIFETIME));
          return send(200, profile);
        } catch (e) { remove.run(ctx.hash); throw e; }
      }
      const ctx = { ...store.user(hash), hash };
      const owner = headers['x-academy-profile'];
      if ((history || owner !== undefined || route === 'POST /api/mcp/revoke') && owner !== ctx.id) invalid(403);
      if (route === 'POST /api/logout' || route === 'POST /api/mcp/revoke') {
        await jsonBody(req, 1024);
        store.user(hash);
        if (route === 'POST /api/logout') {
          remove.run(hash);
          res.setHeader('Set-Cookie', cookie('', 0));
        } else mcp.revokeAll(ctx.id);
        return send(200, { ok: true });
      }
      if (history) return send(200, await store.backups(ctx, history[1]));
      if (route === 'GET /api/progress') return send(200, await store.read(ctx));
      return send(200, await store.write(ctx, await jsonBody(req, 2 * MAX_STATE + 512)));
    } catch (e) {
      req.resume();
      const status = e instanceof ClientError ? e.status : 500;
      if (status === 429) res.setHeader('Retry-After','60');
      if (status === 500) console.error('Сервер не выполнил запрос. Проверьте сборку и файл базы.');
      if (!res.destroyed && !res.headersSent) send(status, { error: status });
    }
  });
  const timer = setInterval(cleanup, 60000).unref();
  server.once('close', () => clearInterval(timer));
  server.maxConnections = 64;
  server.setTimeout(20000);
  return server;
}

async function main([action = 'serve', arg]) {
  const file = process.env.ACADEMY_DB ? path.resolve(process.env.ACADEMY_DB) : DB_PATH;
  if (action === 'restore') {
    if (!arg || !fs.existsSync(arg)) throw new Error('Укажите файл своей копии');
    const source = new DatabaseSync(arg, { readOnly: true });
    try {
      if (schemaVersion(source) !== 1) throw new Error('Несовместимая версия копии');
      await snapshot(source, file);
      console.log('Восстановлено в новый файл', file);
    } finally { source.close(); }
    return;
  }
  if (!['serve', 'create-user', 'rotate-key', 'backup', 'list-users'].includes(action))
    throw new Error('Команды: serve, create-user, list-users, rotate-key <id>, backup, restore <файл>');
  if (['backup', 'list-users', 'rotate-key'].includes(action) && !fs.existsSync(file))
    throw new Error('База не найдена');
  if (action === 'serve') fs.accessSync(INDEX, fs.constants.R_OK);
  const db = openDatabase(file);
  if (action === 'serve') {
    const port = Number(process.env.ACADEMY_PORT || 4827);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Некорректный порт');
    const origin = process.env.ACADEMY_ORIGIN;
    const url = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
    const encryptionKey = process.env.ACADEMY_SESSION_KEY;
    const cloud = url || publishableKey || encryptionKey ? createCloud({ url, publishableKey, encryptionKey }) : null;
    const app = createServer(db, { origin, cloud });
    app.once('close', () => db.close());
    app.listen(port, HOST, () => console.log('Cyber Academy', origin || 'http://' + HOST + ':' + port + '/'));
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close());
    return;
  }
  try {
    if (['create-user','rotate-key','list-users'].includes(action) &&
        (process.env.SUPABASE_URL || db.prepare("SELECT 1 FROM providers WHERE backend <> 'local'").get()))
      throw Error('В этом режиме профилями управляет Supabase Auth.');
    if (action === 'backup') {
      const target = path.join(path.dirname(file), 'backups', new Date().toISOString().replace(/[:.]/g, '-') + '.sqlite');
      await snapshot(db, target);
      console.log('Копия проверена', target);
    } else if (action === 'list-users') {
      console.table(db.prepare('SELECT id,revision FROM accounts').all());
    } else {
      const user = action === 'create-user' ? createUser(db) : rotateKey(db, arg || '');
      console.log('ID', user.id);
      console.log('Сохраните ключ в менеджере паролей. Он показывается один раз.');
      console.log(user.key);
    }
  } finally { db.close(); }
}

if (require.main === module) main(process.argv.slice(2)).catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
module.exports = { openDatabase, createUser, rotateKey, createServer, snapshot };
