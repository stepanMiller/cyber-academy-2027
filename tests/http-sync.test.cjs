'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { createServer, openDatabase, createUser } = require('../server.cjs');
const { blank } = require('../src/engine.js');

const profileHeader = id => ({ 'x-academy-profile': id });
const origin = 'https://school.example';
const first = '11111111-1111-4111-8111-111111111111';
const second = '22222222-2222-4222-8222-222222222222';
const credentials = { email: 'student@example.invalid', password: 'test-only-password-84' };
const otherCredentials = { ...credentials, email: 'other@example.invalid' };
function snapshot(hours, value) {
  const data = blank();
  data.hours = hours;
  data.units[0].input = 'PRIVATE-INPUT-' + value;
  return data;
}

// Use the actual createServer request handler and a real, in-memory SQLite DB.
// Feed the HTTP messages directly to Node without opening a port or contacting Supabase.
function setup(t, cloud) {
  const db = openDatabase(':memory:');
  const server = createServer(db, { origin, cloud });
  t.after(() => { server.closeAllConnections(); db.close(); });
  async function call(method, route, cookie = '', payload, extra = {}) {
    const bytes = payload === undefined ? Buffer.alloc(0) : Buffer.from(JSON.stringify(payload));
    const req = Object.assign(Readable.from(bytes.length ? [bytes] : []), {
      method, url: '/api/' + route,
      socket: { localPort: 45001, remoteAddress: '127.0.0.1' },
      headers: {
        host: 'school.example', origin, cookie, 'sec-fetch-site': 'same-origin',
        'content-type': 'application/json', 'content-length': String(bytes.length),
        'x-academy': '1', ...extra
      }
    });
    const headers = Object.create(null);
    const res = {
      statusCode: 200,
      setHeader(name, value) { headers[name.toLowerCase()] = value; },
      getHeader(name) { return headers[name.toLowerCase()]; },
      end(raw) { this.headersSent = true; this.raw = raw || ''; }
    };
    const handlers = server.listeners('request');
    assert.equal(handlers.length, 1);
    await handlers[0].call(server, req, res);
    assert.equal(res.headersSent, true, 'The server must complete the request');
    assert.equal(headers['cache-control'], 'no-store');
    return { status: res.statusCode, data: res.raw ? JSON.parse(res.raw) : null, headers };
  }
  async function login(payload) {
    const r = await call('POST', 'login', '', payload);
    assert.equal(r.status, 200);
    const cookie = r.headers['set-cookie'];
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.doesNotMatch(JSON.stringify(r), /test-only-password|sealed-fixture|@example\.invalid/);
    return { token: cookie.split(';')[0], ...r.data };
  }
  const read = user => call('GET', 'progress', user.token, undefined, profileHeader(user.id));
  const write = (user, revision, state, source) => call('PUT', 'progress', user.token,
    { id: user.id, revision, state, source }, profileHeader(user.id));
  const archive = (user, rev) => call('GET', rev === undefined ? 'backups' : 'backups/' + rev,
    user.token, undefined, profileHeader(user.id));
  return { db, call, login, read, write, archive };
}

// Same JSON shapes as public.academy_* in supabase/bootstrap.sql.
// This fixture models the RPC contract, not PostgreSQL row-level security.
function cloudFixture() {
  const users = new Map(), calls = [];
  const adapter = {
    url: 'https://abc.supabase.co',
    calls,
    async login(email, password) {
      if (password !== credentials.password) return null;
      const id = email === credentials.email ? first : email === otherCredentials.email ? second : null;
      if (!id) return null;
      if (!users.has(id)) users.set(id, { state: null, revision: 0, backups: new Map() });
      return { id, sealed: 'sealed-fixture-' + id };
    },
    async request(id, sealed, rpc, params = {}, save) {
      calls.push({ id, sealed, rpc, params });
      const user = users.get(id);
      if (adapter.fail === rpc) throw Error('PRIVATE-ERROR-do-not-forward');
      if (adapter.rotate) {
        adapter.rotate = false;
        await save('sealed-fixture-refreshed');
      }
      switch (rpc) {
        case 'academy_read':
          return { state: user.state, revision: user.revision };
        case 'academy_write': {
          const { p_revision, p_state, p_source } = params;
          if (user.revision !== p_revision) return { conflict: true };
          if (p_source != null) user.backups.set(p_revision, { state: user.state, source: p_source });
          user.state = p_state;
          return { revision: ++user.revision };
        }
        case 'academy_backups':
          return { backups: Array.from(user.backups.keys()).reverse().map(revision =>
            ({ revision, created: Date.UTC(2027, 0, 1) + revision })) };
        case 'academy_backup':
          return user.backups.get(params.p_revision) || null;
        default: throw Error('Unexpected RPC');
      }
    }
  };
  return adapter;
}

for (const mode of ['SQLite', 'Supabase adapter']) {
  test(mode + ' stores both snapshots once, including a null previous profile', async t => {
    const cloud = mode === 'SQLite' ? undefined : cloudFixture();
    const { db, login, write, archive, read } = setup(t, cloud);
    const user = await login(cloud ? credentials : { key: createUser(db).key });
    const source = snapshot(4, 'import'), prior = snapshot(6, 'prior'), merged = snapshot(10, 'merged');
    assert.deepEqual((await archive(user)).data, { backups: [] });
    assert.equal((await write(user, 0, source, source)).status, 200);
    assert.deepEqual((await archive(user, 0)).data, { state: null, source });
    assert.equal((await write(user, 1, prior)).status, 200);
    assert.equal((await archive(user, 1)).status, 404);
    assert.equal((await write(user, 2, merged, { ...source, version: 2 })).status, 400);
    assert.deepEqual((await read(user)).data, { id: user.id, revision: 2, state: prior });
    assert.equal((await archive(user, 2)).status, 404);
    const saved = await write(user, 2, merged, source);
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.data, { revision: 3 });
    assert.deepEqual((await archive(user, 2)).data, { state: prior, source });
    const index = (await archive(user)).data.backups;
    assert.deepEqual(index.map(row => row.revision), [2, 0]);
    for (const row of index) assert.ok(Number.isSafeInteger(row.created) && row.created > 0);
    assert.doesNotMatch(JSON.stringify(index), /PRIVATE-INPUT/);
    assert.deepEqual((await read(user)).data, { id: user.id, revision: 3, state: merged });
    if (cloud) {
      // Session metadata may be local. Progress, archived originals and the password must not be.
      const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table'").all();
      for (const { name } of tables) {
        const quoted = '"' + name.replaceAll('"', '""') + '"';
        const rows = db.prepare('SELECT * FROM ' + quoted).all();
        assert.doesNotMatch(JSON.stringify(rows), /PRIVATE-INPUT|test-only-password|@example\.invalid/);
      }
      assert.equal(db.prepare('SELECT count(*) AS n FROM accounts WHERE state IS NOT NULL').get().n, 0);
      assert.deepEqual(cloud.calls.filter(c => c.rpc === 'academy_write').map(c => c.params.p_revision), [0, 1, 2]);
    }
  });

  test(mode + ' checks owner and session for the archive and rejects stale browser tabs', async t => {
    const cloud = mode === 'SQLite' ? undefined : cloudFixture();
    const { db, login, write, archive, read, call } = setup(t, cloud);
    const a = await login(cloud ? credentials : { key: createUser(db).key });
    const b = await login(cloud ? otherCredentials : { key: createUser(db).key });
    const source = snapshot(4, 'first');
    assert.equal((await write(a, 0, source, source)).status, 200);
    for (const route of ['backups', 'backups/0']) {
      assert.equal((await call('GET', route, '', undefined, profileHeader(a.id))).status, 401);
      assert.equal((await call('GET', route, a.token)).status, 403);
      const mismatch = await call('GET', route, b.token, undefined, profileHeader(a.id));
      assert.equal(mismatch.status, 403);
      assert.doesNotMatch(JSON.stringify(mismatch.data), /PRIVATE-INPUT/);
    }
    assert.deepEqual((await archive(b)).data, { backups: [] });
    assert.equal((await archive(b, 0)).status, 404);
    assert.equal((await call('PUT', 'progress', b.token, { id: a.id, state: source, revision: 0, source })).status, 403);
    assert.equal((await call('POST', 'logout', b.token, {}, profileHeader(a.id))).status, 403);
    if (cloud) assert.equal((await call('POST', 'mcp/revoke', b.token, {}, profileHeader(a.id))).status, 403);
    assert.deepEqual((await read(b)).data, { id: b.id, revision: 0, state: null });
    assert.equal((await call('POST', 'logout', a.token, {}, profileHeader(a.id))).status, 200);
    assert.equal((await archive(a)).status, 401);
  });

  test(mode + ' concurrent imports commit only the winning source at the old revision', async t => {
    const cloud = mode === 'SQLite' ? undefined : cloudFixture();
    const { db, login, write, archive, read } = setup(t, cloud);
    const payload = cloud ? credentials : { key: createUser(db).key };
    const a = await login(payload), b = await login(payload);
    const previous = snapshot(6, 'base');
    assert.equal((await write(a, 0, previous)).status, 200);
    const proposals = [snapshot(4, 'A'), snapshot(10, 'B')];
    const responses = await Promise.all([a, b].map((u, i) => write(u, 1, proposals[i], proposals[i])));
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
    const winner = proposals[responses.findIndex(r => r.status === 200)];
    assert.deepEqual((await read(b)).data, { id: a.id, revision: 2, state: winner });
    assert.deepEqual((await archive(a, 1)).data, { state: previous, source: winner });
    assert.equal((await archive(a)).data.backups.length, 1);
  });
}

test('Supabase login failure, rotated session and RPC read failure never return local progress', async t => {
  const cloud = cloudFixture();
  const { db, login, read, call, archive } = setup(t, cloud);
  const local = createUser(db);
  assert.equal((await call('POST', 'login', '', { ...credentials, password: 'wrong-password' })).status, 401);
  assert.ok([400, 401].includes((await call('POST', 'login', '', { key: local.key })).status));
  const a = await login(credentials);
  assert.deepEqual(a, { id: first, token: a.token, revision: 0, state: null });
  cloud.rotate = true;
  assert.equal((await read(a)).status, 200);
  assert.equal((await read(a)).status, 200);
  assert.equal(cloud.calls.at(-1).sealed, 'sealed-fixture-refreshed');
  for (const rpc of ['academy_read', 'academy_backups', 'academy_backup']) {
    cloud.fail = rpc;
    const r = rpc === 'academy_read' ? await read(a) : await archive(a, rpc === 'academy_backup' ? 0 : undefined);
    assert.ok(r.status >= 500 && r.status < 600);
    assert.doesNotMatch(JSON.stringify(r.data), /PRIVATE-ERROR|sealed-fixture|test-only-password|PRIVATE-INPUT/);
  }
  cloud.fail = undefined;
  assert.deepEqual((await read(a)).data, { id: first, revision: 0, state: null });
});
