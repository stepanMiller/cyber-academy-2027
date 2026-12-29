'use strict';
const { retains } = require('./src/year.js');
const { validate } = require('./src/engine.js');

function install(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS archives (
      account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      revision INTEGER NOT NULL, created INTEGER NOT NULL, state TEXT, source TEXT NOT NULL,
      PRIMARY KEY(account,revision)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS providers (
      name TEXT PRIMARY KEY CHECK (name='backend'), backend TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS upstream (
      hash TEXT PRIMARY KEY REFERENCES sessions(hash) ON DELETE CASCADE, sealed TEXT NOT NULL
    ) STRICT;
  `);
}

// Never reinterpret existing local credentials as a hosted account or vice versa.
function bind(db, cloud) {
  const name = cloud?.url || 'local';
  if (cloud && db.prepare("SELECT 1 FROM accounts WHERE key_hash NOT LIKE 'cloud:%' LIMIT 1").get())
    throw Error('Для Supabase нужен отдельный файл ACADEMY_DB.');
  db.prepare("INSERT OR IGNORE INTO providers VALUES ('backend',?)").run(name);
  if (db.prepare('SELECT backend FROM providers').get().backend !== name)
    throw Error('Эта БД привязана к другому хранилищу. Проверьте ACADEMY_DB.');
}

function createProfiles(db, cloud, clock, fail) {
  bind(db, cloud);
  const queues = new Map();
  const local = db.prepare('SELECT revision,state FROM accounts WHERE id=?');
  const current = db.prepare('SELECT account AS id FROM sessions WHERE hash=? AND expires>?');
  const user = hash => current.get(hash, clock()) || fail(401);
  function authorize(ctx) {
    if (ctx.grant) {
      const grant = db.prepare('SELECT account AS id FROM grants WHERE id=? AND deadline>? AND access_hash=? AND access_until>?')
        .get(ctx.grant, clock(), ctx.access, clock());
      if (grant?.id !== ctx.id) fail(401);
    } else if (user(ctx.hash).id !== ctx.id) fail(401);
  }

  // Only one process serves this DB. Serialize refresh rotation per login, including
  // simultaneous reads by ChatGPT. Browser and MCP logins use distinct token pairs.
  async function rpc(ctx, routine, params = {}) {
    if (ctx.grant && routine !== 'academy_read') fail(403);
    const index = ctx.grant || ctx.hash;
    const prior = queues.get(index) || Promise.resolve();
    const next = prior.catch(() => {}).then(async () => {
      authorize(ctx);
      const table = ctx.grant ? 'grants' : 'upstream';
      const column = ctx.grant ? 'id' : 'hash';
      const row = db.prepare(`SELECT sealed FROM ${table} WHERE ${column}=?`).get(index);
      if (!row?.sealed) fail(401);
      const save = sealed => {
        if (!db.prepare(`UPDATE ${table} SET sealed=? WHERE ${column}=?`).run(sealed, index).changes) fail(401);
      };
      try {
        const data = await cloud.request(ctx.id, row.sealed, routine, params, save);
        authorize(ctx);
        return data;
      } catch (e) {
        if (e.status === 401) {
          if (ctx.grant) db.prepare('DELETE FROM grants WHERE id=?').run(index);
          else db.prepare('DELETE FROM sessions WHERE hash=?').run(index);
          fail(401);
        }
        fail([403,409,429].includes(e.status) ? e.status : 502);
      }
    });
    queues.set(index, next);
    try { return await next; } finally { if (queues.get(index) === next) queues.delete(index); }
  }
  async function read(ctx) {
    authorize(ctx);
    const row = cloud ? await rpc(ctx, 'academy_read') : local.get(ctx.id);
    if (!Number.isSafeInteger(row?.revision) || row.revision < 0 ||
        (row.state === null) !== (row.revision === 0)) fail(502);
    const state = cloud ? row.state : JSON.parse(row.state);
    if (state !== null) validate(state);
    return { id: ctx.id, revision: row.revision, state };
  }
  async function write(ctx, { id, revision, state, source }) {
    if (ctx.grant || id !== ctx.id) fail(403);
    if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER) fail(400);
    for (const copy of source === undefined ? [state] : [state, source]) {
      if (!copy || copy.version !== 1) fail(400);
      if (Buffer.byteLength(JSON.stringify(copy)) >= 900000) fail(413);
      try { validate(copy); } catch { fail(400); }
    }
    if (source && !retains(source,state)) fail(409);
    if (cloud) {
      if (revision) {
        const current = await read(ctx);
        if (current.revision !== revision || !retains(current.state,state)) fail(409);
      }
      const r = await rpc(ctx, 'academy_write', { p_revision: revision, p_state: state, p_source: source ?? null });
      if (r?.conflict === true) fail(409);
      if (r?.revision !== revision + 1) fail(502);
    } else {
      db.exec('BEGIN IMMEDIATE');
      try {
        authorize(ctx);
        const old = local.get(id);
        if (old.revision !== revision || !retains(JSON.parse(old.state),state)) fail(409);
        if (source) db.prepare('INSERT INTO archives VALUES (?,?,?,?,?)')
          .run(id, revision, clock(), old.state, JSON.stringify(source));
        db.prepare('UPDATE accounts SET revision=revision+1,state=?,modified=? WHERE id=?')
          .run(JSON.stringify(state), clock(), id);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    }
    return { revision: revision + 1 };
  }
  async function backups(ctx, rev) {
    authorize(ctx);
    if (rev === undefined) {
      if (cloud) return rpc(ctx, 'academy_backups');
      return { backups: db.prepare('SELECT revision,created FROM archives WHERE account=? ORDER BY revision DESC').all(ctx.id) };
    }
    const n = Number(rev);
    if (!Number.isSafeInteger(n)) fail(400);
    const r = cloud ? await rpc(ctx, 'academy_backup', { p_revision: n }) :
      db.prepare('SELECT state,source FROM archives WHERE account=? AND revision=?').get(ctx.id, n);
    if (!r) fail(404);
    const decode = v => cloud ? v : JSON.parse(v);
    return { state: r.state === null ? null : validate(decode(r.state)), source: validate(decode(r.source)) };
  }
  return { read, write, user, backups };
}
module.exports = { install, createProfiles };
