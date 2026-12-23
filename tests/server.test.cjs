'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { blank } = require('../src/engine.js');
const { openDatabase, createUser, rotateKey, createServer, snapshot } = require('../server.cjs');

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cyber-academy-'));
  t.after(() => {
    // Tests only create known files, never scan or recursively remove a directory.
    for (const file of ['page.html', 'source.sqlite', 'image.sqlite', 'new.sqlite']) {
      const full = path.join(dir, file);
      if (fs.existsSync(full)) fs.unlinkSync(full);
    }
    fs.rmdirSync(dir);
  });
  return dir;
}
async function setup(t, opts = {}) {
  const dir = workspace(t);
  const index = path.join(dir, 'page.html');
  fs.writeFileSync(index, '<meta name="academy-server" content="0">');
  const db = openDatabase(':memory:');
  let time = Date.now();
  const server = createServer(db, { index, clock: () => time, ...opts });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
    db.close();
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  async function call(method = 'GET', body, session = '', headers = {}, route = 'progress') {
    return fetch(base + '/api/' + route, {
      method,
      headers: { 'X-Academy': '1', 'Content-Type': 'application/json', origin: base,
        cookie: session, ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body)
    });
  }
  const loginResponse = (key, session) => call('POST', { key }, session, {}, 'login');
  const login = async (key, session) => {
    const res = await loginResponse(key, session);
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.doesNotMatch(cookie, /Domain=/);
    return { token: cookie.split(';')[0], profile: await res.json() };
  };
  return { db, base, call, login, loginResponse, advance: ms => { time += ms; } };
}

test('one HTML route, server marker and security headers, no repository access', async t => {
  const { base } = await setup(t);
  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.equal(await home.text(), '<meta name="academy-server" content="1">');
  assert.equal(home.headers.get('cache-control'), 'no-store');
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal((await fetch(base, { method: 'HEAD' })).headers.get('x-academy-server'), '1');
  for (const target of ['/index.html', '/.git/config', '/private/academy.sqlite', '/src/content.js', '/api/progress?user=other'])
    assert.equal((await fetch(base + target)).status, 404);
});
test('same profile on two clients, resume after login and detect stale revisions', async t => {
  const { db, call, login } = await setup(t);
  const { key, id } = createUser(db);
  const a = await login(key), b = await login(key);
  assert.notEqual(a.token, b.token);
  assert.deepEqual(a.profile, { id, revision: 0, state: null });
  const state = blank();
  state.diag = [0, 1, 2, 3, 1, 2];
  Object.assign(state.units[0], { lab: true, step: 2, input: "Сеть 'α'" });
  const message = { id, state, revision: 0 };
  const saved = await call('PUT', message, a.token);
  assert.deepEqual(await saved.json(), { revision: 1 });
  assert.equal((await call('PUT', { ...message, state: blank() }, b.token)).status, 409);
  const value = { id, revision: 1, state };
  assert.deepEqual(await (await call('GET', undefined, b.token)).json(), value);
  const resumed = await login(key, b.token);
  assert.deepEqual(resumed.profile, value);
  assert.equal((await call('GET', undefined, b.token)).status, 401);
  assert.equal((await call('GET', undefined, a.token)).status, 200);
  const concurrent = await Promise.all([a, resumed].map(x => call('PUT', value, x.token)));
  assert.deepEqual(concurrent.map(r => r.status).sort(), [200, 409]);
});
test('profile isolation, tab after account switch, revoked keys, expiry and logout', async t => {
  const { db, call, login, loginResponse, advance } = await setup(t);
  const first = createUser(db), second = createUser(db);
  const old = await login(first.key), a = await login(first.key), b = await login(second.key, old.token);
  const payload = { id: first.id, revision: 0, state: { ...blank(), hours: 4 } };
  assert.equal((await call('PUT', payload, b.token)).status, 403);
  assert.equal((await call('GET', undefined, old.token)).status, 401);
  assert.equal((await call('PUT', payload, a.token)).status, 200);
  assert.deepEqual(await (await call('GET', undefined, b.token)).json(), { id: second.id, revision: 0, state: null });
  const fresh = rotateKey(db, first.id);
  assert.equal((await call('GET', undefined, a.token)).status, 401);
  assert.equal((await loginResponse(first.key)).status, 401);
  assert.equal((await login(fresh.key)).profile.revision, 1);
  const logout = await call('POST', {}, b.token, {}, 'logout');
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await call('GET', undefined, b.token)).status, 401);
  const c = await login(second.key);
  advance(12 * 3600 * 1000);
  assert.equal((await call('GET', undefined, c.token)).status, 401);
});
test('origin and CSRF checks, no unauthenticated read or write, input limits', async t => {
  const { db, call, login, base } = await setup(t);
  const { key, id } = createUser(db);
  const { token } = await login(key);
  const state = blank(), payload = { state, id, revision: 0 };
  assert.equal((await call()).status, 401);
  assert.equal((await call('PUT', payload)).status, 401);
  assert.equal((await call('GET', undefined, token, { origin: 'https://example.invalid' })).status, 403);
  for (const headers of [{ 'x-academy': '0' }, { origin: 'null' }, { 'sec-fetch-site': 'cross-site' }])
    assert.equal((await call('PUT', payload, token, headers)).status, 403);
  assert.equal((await fetch(base + '/api/progress', { headers: { cookie: token, 'x-academy': '1' } })).status, 200);
  assert.equal((await call('PUT', payload, token, { 'content-type': 'text/plain' })).status, 415);
  for (const body of ['{', '{"constructor":1}', '[]', 'null', { ...payload, revision: -1 }, { ...payload, state: { version: 2 } }])
    assert.equal((await call('PUT', body, token)).status, 400);
  assert.equal((await call('PUT', { ...payload, state: { version: 1, text: 'a'.repeat(1048576) } }, token)).status, 413);
  assert.equal((await call('PUT', payload, token)).status, 200);
});
test('ten failed logins incur a short global cooldown', async t => {
  const { db, loginResponse, advance } = await setup(t);
  for (let n = 0; n < 10; n++) assert.equal((await loginResponse('x'.repeat(43))).status, 401);
  const { key } = createUser(db);
  const blocked = await loginResponse(key);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '60');
  advance(60000);
  assert.equal((await loginResponse(key)).status, 200);
});
test('TLS proxy requires canonical origin and matching Host', async t => {
  const { db, call, base } = await setup(t, { origin: 'https://school.example' });
  const { key } = createUser(db);
  assert.equal((await call('POST', { key }, '', { origin: 'https://school.example' }, 'login')).status, 403);
  assert.throws(() => createServer(db, { origin: 'http://school.example' }));
  // Simulate a TLS terminator forwarding the original Host on its loopback hop.
  const origin = 'https://school.example';
  const response = await new Promise((resolve, reject) => {
    const req = http.request(base + '/api/login', {
      method: 'POST',
      headers: { Host: 'school.example', Origin: origin, 'X-Academy': '1', 'Content-Type': 'application/json' }
    }, res => { res.resume(); resolve(res); });
    req.on('error', reject);
    req.end(JSON.stringify({ key }));
  });
  assert.equal(response.statusCode, 200);
  assert.match(response.headers['set-cookie'][0], /^__Host-academy=.+; Secure$/);
});
test('disk snapshot restores account state and excludes session records and cleartext keys', async t => {
  const dir = workspace(t);
  const db = openDatabase(path.join(dir, 'source.sqlite'));
  const { key, id } = createUser(db);
  const archived = JSON.stringify({ ...blank(), diag: [4, 3], hours: 10 });
  db.prepare("UPDATE accounts SET revision=9, state=? WHERE id=?").run(archived, id);
  db.prepare("INSERT INTO sessions(hash,account,expires) VALUES (?,?,?)").run('fake', id, Date.now() + 60000);
  db.prepare('INSERT INTO upstream VALUES (?,?)').run('fake', 'fake-supabase-pair');
  db.prepare('INSERT INTO grants(id,account,audience,client,sealed,deadline) VALUES (?,?,?,?,?,?)')
    .run('grant', id, 'test', 'fixture', 'fake-mcp-pair', Date.now()+90000);
  db.prepare('INSERT INTO used_refresh VALUES (?,?)').run('spent', 'grant');
  db.prepare('INSERT INTO archives VALUES (?,?,?,?,?)').run(id, 0, Date.now(), null, archived);
  const image = path.join(dir, 'image.sqlite');
  await snapshot(db, image);
  await assert.rejects(() => snapshot(db, image), { code: 'EEXIST' });
  assert.equal(db.prepare('SELECT count(*) AS n FROM sessions').get().n, 1);
  db.close();
  const copy = new DatabaseSync(image, { readOnly: true });
  await snapshot(copy, path.join(dir, 'new.sqlite'));
  copy.close();
  const restored = openDatabase(path.join(dir, 'new.sqlite'));
  const row = restored.prepare('SELECT * FROM accounts').get();
  assert.equal(row.id, id);
  assert.equal(row.revision, 9);
  assert.equal(row.state, archived);
  assert.equal(restored.prepare('SELECT count(*) AS n FROM sessions').get().n, 0);
  for (const table of ['used_refresh','upstream','grants'])
    assert.equal(restored.prepare('SELECT count(*) AS n FROM ' + table).get().n, 0);
  assert.equal(restored.prepare('SELECT source FROM archives').get().source, archived);
  for (const secret of [key, 'fake-supabase-pair', 'fake-mcp-pair'])
    assert.equal(fs.readFileSync(image).includes(secret), false);
  restored.close();
});

test('SQLite: common validator rejects malformed snapshots and preserves last accepted state', async t => {
  const { db, call, login } = await setup(t);
  const { key, id } = createUser(db);
  const { token } = await login(key);
  const state = { ...blank(), diag: [0, 1, 4], days: ['2027-01-04'] };
  assert.equal((await call('PUT', { id, revision: 0, state }, token)).status, 200);
  const skipped = blank();
  skipped.units[11].step = 1;
  const bad = [skipped, { version: 1 }, { ...blank(), days: ['2027-02-29'] },
    { ...blank(), draft: [1] }, { ...blank(), hours: 7 }, { ...blank(), errors: [null] }];
  for (const invalid of bad)
    assert.equal((await call('PUT', { id, revision: 1, state: invalid }, token)).status, 400);
  const current = await call('GET', undefined, token);
  assert.deepEqual(await current.json(), { id, revision: 1, state });
});
