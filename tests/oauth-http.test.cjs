'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createHash, randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { blank, validate } = require('../src/engine.js');
const { openDatabase, createUser, createServer, rotateKey } = require('../server.cjs');
const { createCloud } = require('../cloud.cjs');

const callback = 'https://chatgpt.com/connector_platform_oauth_redirect';
const client = 'cyber-academy-chatgpt';
const nonce = () => randomBytes(32).toString('base64url');
const tools = ['get_progress', 'get_lesson_results', 'get_exam_results', 'get_mistakes',
  'get_skill_map', 'get_review_queue', 'get_next_lesson'];
const json = { 'Content-Type': 'application/json' };
const registration = { token_endpoint_auth_method: 'none', redirect_uris: [callback] };
const rejected = r => assert.ok(r.status >= 400 && r.status < 500, 'Expected rejection, got HTTP ' + r.status);

async function setup(t, cloud) {
  const db = openDatabase(':memory:');
  let time = Date.now(), sequence = 0;
  const server = createServer(db, { clock: () => time, cloud });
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
  const resource = base + '/mcp';
  // A callback is only parsed. Never follow a redirect out of this test server.
  const send = (path, options) => fetch(base + path, { ...options, redirect: 'manual' });
  const form = (path, data) => send(path, { method: 'POST', body: new URLSearchParams(data) });
  const register = body => send('/oauth/register', { method: 'POST', headers: json, body: JSON.stringify(body) });
  const api = (path, data, session, headers = {}, method = 'POST') => send('/api/' + path, {
    method, body: JSON.stringify(data),
    headers: { ...json, Origin: base, 'X-Academy': '1',
      ...(session ? { Cookie: session.cookie, 'X-Academy-Profile': session.id } : {}), ...headers }
  });
  async function login(user) {
    const response = await api('login', { key: user.key });
    assert.equal(response.status, 200);
    const profile = await response.json();
    assert.equal(profile.id, user.id);
    return { id: user.id, cookie: response.headers.get('set-cookie').split(';')[0] };
  }
  const read = session => api('progress', undefined, session, {}, 'GET');
  const write = (session, revision, state) => api('progress', { id: session.id, revision, state }, session, {}, 'PUT');

  function parameters(client_id = client) {
    const code_verifier = nonce();
    const code_challenge = createHash('sha256').update(code_verifier).digest('base64url');
    const query = { resource, client_id, redirect_uri: callback, response_type: 'code', state: nonce(),
      scope: 'academy.read', code_challenge, code_challenge_method: 'S256' };
    return { query, code_verifier };
  }
  const authorize = query => send('/oauth/authorize?' + new URLSearchParams(query));
  async function begin(client_id) {
    const { query, code_verifier } = parameters(client_id);
    const response = await authorize(query);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    const request = (await response.text()).match(/<meta name="request" content="([A-Za-z0-9_-]{43})"/)?.[1];
    assert.ok(request, 'Missing consent request');
    return { query, request, code_verifier };
  }
  const decide = (request, credentials, headers) => api('mcp/authorize',
    credentials ? { request, allow: true, ...credentials } : { request, allow: false }, null, headers);
  async function consent(flow, credentials) {
    const response = await decide(flow.request, credentials);
    assert.equal(response.status, 200);
    const url = new URL((await response.json()).redirect);
    assert.equal(url.origin + url.pathname, callback);
    assert.equal(url.searchParams.get('state'), flow.query.state);
    assert.equal(url.searchParams.get('iss'), base);
    assert.equal(url.hash, '');
    assert.equal(url.searchParams.has('access_token'), false);
    if (!credentials) {
      assert.equal(url.searchParams.get('error'), 'access_denied');
      assert.equal(url.searchParams.has('code'), false);
      return;
    }
    const code = url.searchParams.get('code');
    assert.ok(code);
    return { code, code_verifier: flow.code_verifier, client_id: flow.query.client_id,
      resource, redirect_uri: callback, grant_type: 'authorization_code' };
  }
  const grant = async (user, client_id) => consent(await begin(client_id), { key: user.key });
  const exchange = params => form('/oauth/token', params);
  const refresh = (tokens, client_id = client) => exchange({
    resource, client_id, grant_type: 'refresh_token', refresh_token: tokens.refresh_token
  });
  async function issue(user, client_id) {
    return checkToken(await exchange(await grant(user, client_id)));
  }
  function rpc(access, method, params, headers = {}) {
    return send('/mcp', {
      method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: ++sequence, method, params }),
      headers: { ...json, Accept: 'application/json, text/event-stream',
        ...(access ? { Authorization: 'Bearer ' + access } : {}), ...headers }
    });
  }
  const call = (access, name = 'get_progress', args = {}, headers) =>
    rpc(access, 'tools/call', { name, arguments: args }, headers);
  async function reports(tokens, revision) {
    const results = {};
    for (const name of tools) {
      const response = await call(tokens.access_token, name);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('cache-control'), /no-store/);
      const { result } = await response.json();
      assert.equal(result?.structuredContent?.revision, revision, name);
      assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
      assert.doesNotMatch(JSON.stringify(result), /PRIVATE|"input"|"work"|"free"|"draft"|"units"|"user_id"|"email"/);
      results[name] = result.structuredContent;
    }
    return results;
  }
  return { db, base, resource, send, api, form, register, login, read, write, parameters, authorize, begin, decide,
    consent, grant, exchange, refresh, issue, rpc, call, reports, advance: ms => { time += ms; } };
}

async function checkToken(response) {
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const body = await response.json();
  assert.match(body.token_type, /^Bearer$/i);
  assert.equal(body.expires_in, 900);
  assert.ok(body.access_token && body.refresh_token && body.access_token !== body.refresh_token);
  if (body.scope !== undefined) assert.equal(body.scope, 'academy.read');
  return body;
}

function sample() {
  const source = readFileSync(join(__dirname, '../src/content.js'), 'utf8');
  const lessons = JSON.parse(source.slice(source.indexOf('['), source.lastIndexOf(']') + 1));
  const state = blank();
  state.diag = [0, 1, 2, 3, 1, 2];
  for (const unit of state.units) Object.assign(unit, {
    step: 4, lab: true, task: true, quiz: true, due: 9_000_000_000_000, attempts: [1, 1, 0]
  });
  Object.assign(state.units[0], { attempts: [2, 1, 1], extra: true, miss: 1, due: 10,
    input: 'PRIVATE', work: { notes: 'PRIVATE' } });
  state.free = { text: 'PRIVATE' };
  state.errors = [{ i: 0, key: 'task', t: 1 }];
  state.exams = [{ t: 2, a: lessons.map(x => x.exam.correct) }];
  return validate(state);
}

test('OAuth HTTP discovery, bearer challenge, read-only scope and callback allowlist', async t => {
  const app = await setup(t);
  const metadata = await (await app.send('/.well-known/oauth-authorization-server')).json();
  assert.equal(metadata.issuer, app.base);
  for (const [field, path] of Object.entries({
    authorization_endpoint: 'authorize', token_endpoint: 'token', registration_endpoint: 'register'
  })) assert.equal(metadata[field], app.base + '/oauth/' + path);
  assert.deepEqual(metadata.scopes_supported, ['academy.read']);
  assert.deepEqual(metadata.code_challenge_methods_supported, ['S256']);
  const path = '/.well-known/oauth-protected-resource/mcp';
  const resource = await (await app.send(path)).json();
  assert.equal(resource.resource, app.resource);
  assert.deepEqual(resource.authorization_servers, [app.base]);
  const challenge = await app.call();
  assert.equal(challenge.status, 401);
  assert.match(challenge.headers.get('www-authenticate'), /^Bearer /i);
  assert.ok(challenge.headers.get('www-authenticate').includes(app.base + path));

  const untrusted = 'https://example.invalid/callback';
  rejected(await app.register({ ...registration, redirect_uris: [untrusted] }));
  rejected(await app.authorize({ ...app.parameters().query, redirect_uri: untrusted }));
  for (const changes of [{ scope: 'academy.write' }, { resource: app.base + '/other' }, { code_challenge_method: 'plain' }]) {
    const res = await app.authorize({ ...app.parameters().query, ...changes });
    if (res.status >= 300 && res.status < 400) {
      const redirect = new URL(res.headers.get('location'));
      assert.equal(redirect.origin + redirect.pathname, callback);
      assert.ok(redirect.searchParams.has('error') && !redirect.searchParams.has('code'));
    } else rejected(res);
  }
});

test('OAuth consent requires same-origin approval and single-use requests, codes and PKCE', async t => {
  const app = await setup(t);
  const user = createUser(app.db);
  const denial = await app.begin();
  await app.consent(denial);
  rejected(await app.decide(denial.request, { key: user.key }));
  for (const headers of [{ Origin: 'https://example.invalid' }, { 'X-Academy': '0' }]) {
    const flow = await app.begin();
    assert.equal((await app.decide(flow.request, { key: user.key }, headers)).status, 403);
  }
  const approved = await app.begin();
  const payload = await app.consent(approved, { key: user.key });
  rejected(await app.decide(approved.request, { key: user.key }));
  await checkToken(await app.exchange(payload));
  rejected(await app.exchange(payload));
  for (const changes of [{ code_verifier: nonce() }, { client_id: 'wrong' },
    { resource: app.base + '/other' }, { redirect_uri: 'https://example.invalid/callback' }]) {
    rejected(await app.exchange({ ...await app.grant(user), ...changes }));
  }
  const pending = await app.begin();
  const stale = await app.grant(user);
  app.advance(61_000);
  rejected(await app.exchange(stale));
  app.advance(240_000);
  rejected(await app.decide(pending.request, { key: user.key }));
});

test('DCR codes and refresh tokens are bound to the client that obtained approval', async t => {
  const app = await setup(t);
  const user = createUser(app.db);
  const first = await (await app.register(registration)).json();
  const second = await (await app.register(registration)).json();
  assert.ok(first.client_id && second.client_id);
  assert.equal(new Set([first.client_id, second.client_id, client]).size, 3);
  const payload = await app.grant(user, first.client_id);
  rejected(await app.exchange({ ...payload, client_id: second.client_id }));
  const tokens = await app.issue(user, first.client_id);
  rejected(await app.refresh(tokens, second.client_id));
  rejected(await app.refresh(tokens, client));
  const rotated = await checkToken(await app.refresh(tokens, first.client_id));
  assert.equal((await app.call(rotated.access_token)).status, 200);
});

test('two academy sessions, dynamic ChatGPT client and seven MCP tools observe a fresh revision over HTTP', async t => {
  const app = await setup(t);
  const user = createUser(app.db);
  const first = await app.login(user), second = await app.login(user);
  assert.notEqual(first.cookie, second.cookie);
  const registered = await app.register(registration);
  assert.equal(registered.status, 201);
  const { client_id, client_secret } = await registered.json();
  assert.ok(typeof client_id === 'string' && client_id.length > 0);
  assert.notEqual(client_id, client);
  assert.equal(client_secret, undefined);
  const tokens = await app.issue(user, client_id);
  const initialize = await app.rpc(tokens.access_token, 'initialize', {
    protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' }
  });
  assert.equal((await initialize.json()).result.protocolVersion, '2025-11-25');
  const list = await (await app.rpc(tokens.access_token, 'tools/list', {})).json();
  assert.deepEqual(list.result.tools.map(x => x.name).sort(), [...tools].sort());
  assert.ok(list.result.tools.every(x => x.annotations.readOnlyHint));
  const empty = await (await app.call(tokens.access_token)).json();
  assert.deepEqual(empty.result.structuredContent, { revision: 0, hasProfile: false });

  assert.equal((await app.write(first, 0, blank())).status, 200);
  const before = await app.reports(tokens, 1);
  assert.equal(before.get_progress.completed, 0);
  assert.equal(before.get_lesson_results.lessons[0].mastered, false);
  assert.equal(before.get_exam_results.total, 0);
  assert.equal(before.get_mistakes.total, 0);
  assert.equal(before.get_skill_map.skills[0].stage, 'locked');
  assert.deepEqual(before.get_review_queue.reviews, []);
  assert.equal(before.get_next_lesson.action, 'diagnostic');

  const state = sample();
  assert.deepEqual(await (await app.read(second)).json(), { id: user.id, revision: 1, state: blank() });
  assert.deepEqual(await (await app.write(second, 1, state)).json(), { revision: 2 });
  const after = await app.reports(tokens, 2);
  assert.equal(after.get_progress.completed, 12);
  assert.equal(after.get_lesson_results.lessons[0].attempts.task, 2);
  assert.equal(after.get_exam_results.items[0].correct, 12);
  assert.equal(after.get_exam_results.items[0].passed, true);
  assert.equal(after.get_mistakes.items[0].stage, 'task');
  assert.equal(after.get_skill_map.skills[0].mode, 'После исправления');
  assert.equal(after.get_review_queue.reviews.filter(x => x.ready).length, 1);
  assert.equal(after.get_next_lesson.action, 'review');
  assert.equal(after.get_next_lesson.lesson_index, 0);
  assert.deepEqual(await (await app.read(first)).json(), { id: user.id, revision: 2, state });
});

test('MCP and browser sessions remain separate, profile-bound and read-only', async t => {
  const app = await setup(t);
  const alice = createUser(app.db), bob = createUser(app.db);
  const a = await app.login(alice), b = await app.login(bob);
  assert.equal((await app.write(a, 0, sample())).status, 200);
  const aliceToken = await app.issue(alice), bobToken = await app.issue(bob);
  const progress = await (await app.call(bobToken.access_token)).json();
  assert.deepEqual(progress.result.structuredContent, { revision: 0, hasProfile: false });
  assert.equal((await app.call(null, 'get_progress', {}, { Cookie: a.cookie })).status, 401);
  assert.equal((await app.call(aliceToken.refresh_token)).status, 401);
  assert.equal((await app.call(aliceToken.access_token, 'get_progress', {}, { Origin: 'https://example.invalid' })).status, 403);
  for (const [name, args] of [['get_progress', { user_id: alice.id }], ['set_progress', {}]]) {
    const reply = await app.call(bobToken.access_token, name, args);
    assert.equal((await reply.json()).error.code, -32602);
  }
  const bearer = { Authorization: 'Bearer ' + aliceToken.access_token };
  assert.equal((await app.api('progress', undefined, null, bearer, 'GET')).status, 401);
  assert.equal((await app.api('progress', { id: alice.id, revision: 1, state: blank() }, null, bearer, 'PUT')).status, 401);
  assert.equal((await app.api('mcp/revoke', {}, b, { 'X-Academy-Profile': a.id })).status, 403);
  assert.equal((await app.call(aliceToken.access_token)).status, 200);
  assert.ok((await app.api('mcp/revoke', {}, a)).ok);
  assert.equal((await app.call(aliceToken.access_token)).status, 401);
  rejected(await app.refresh(aliceToken));
  assert.equal((await app.call(bobToken.access_token)).status, 200);
  assert.equal((await (await app.read(a)).json()).revision, 1);
});

test('OAuth expiry, rotation, replay of a spent refresh token and explicit revocation', async t => {
  const app = await setup(t);
  const user = createUser(app.db);
  const original = await app.issue(user);
  app.advance(901_000);
  assert.equal((await app.call(original.access_token)).status, 401);
  const rotated = await checkToken(await app.refresh(original));
  assert.notEqual(rotated.refresh_token, original.refresh_token);
  assert.notEqual(rotated.access_token, original.access_token);
  assert.equal((await app.call(rotated.access_token)).status, 200);
  rejected(await app.refresh(original));
  assert.equal((await app.call(rotated.access_token)).status, 401);
  rejected(await app.refresh(rotated));

  const fresh = await app.issue(user);
  const revoke = () => app.form('/oauth/revoke', { token: fresh.refresh_token, client_id: client });
  assert.ok((await revoke()).ok);
  assert.equal((await app.call(fresh.access_token)).status, 401);
  rejected(await app.refresh(fresh));
  assert.ok((await revoke()).ok);
});

test('OAuth HTTP with the cloud adapter refreshes its Supabase session and uses only academy_read (mock upstream)', async t => {
  const id = '11111111-1111-4111-8111-111111111111';
  const credentials = { email: 'test@example.invalid', password: 'PRIVATE-password' };
  const url = 'https://academyfixture.supabase.co';
  const calls = [];
  let expired = false;
  const cloud = createCloud({
    url, publishableKey: 'sb_publishable_fixture', encryptionKey: nonce(),
    async fetchImpl(target, options) {
      const path = target.slice(url.length);
      const request = { path, body: options.body && JSON.parse(options.body),
        bearer: new Headers(options.headers).get('authorization') };
      calls.push(request);
      if (path === '/auth/v1/token?grant_type=password') return Response.json({
        user: { id }, expires_in: 1, access_token: 'PRIVATE-first', refresh_token: 'PRIVATE-refresh'
      });
      if (path === '/auth/v1/token?grant_type=refresh_token') return Response.json({
        user: { id }, expires_in: 3600, access_token: 'PRIVATE-renewed', refresh_token: 'PRIVATE-replacement'
      });
      if (path === '/auth/v1/user') return Response.json({ id });
      if (path === '/rest/v1/rpc/academy_read' && !expired) return Response.json({ revision: 8, state: sample() });
      return Response.json({ error: 'PRIVATE' }, { status: 401 });
    }
  });
  const app = await setup(t, cloud);
  const payload = await app.consent(await app.begin(), credentials);
  const tokens = await checkToken(await app.exchange(payload));
  assert.doesNotMatch(JSON.stringify(tokens), /PRIVATE|example\.invalid/);
  const results = await app.reports(tokens, 8);
  assert.equal(results.get_progress.completed, 12);
  assert.equal(results.get_exam_results.items[0].passed, true);
  assert.deepEqual(calls.slice(0, 4).map(call => call.path), [
    '/auth/v1/token?grant_type=password', '/auth/v1/user', '/auth/v1/token?grant_type=refresh_token', '/auth/v1/user'
  ]);
  assert.deepEqual(calls[0].body, credentials);
  assert.deepEqual(calls[2].body, { refresh_token: 'PRIVATE-refresh' });
  assert.equal(calls.length, 4 + tools.length);
  for (const call of calls.slice(4)) {
    assert.deepEqual(call, { path: '/rest/v1/rpc/academy_read', bearer: 'Bearer PRIVATE-renewed', body: {} });
  }
  expired = true;
  const lost = await app.call(tokens.access_token);
  assert.equal(lost.status, 401);
  assert.doesNotMatch(await lost.text(), /PRIVATE/);
  rejected(await app.refresh(tokens));
  assert.equal((await app.call(tokens.access_token)).status, 401);
  assert.equal(calls.length, 5 + tools.length);
});

test('rotating a login key withdraws existing browser, consent code and MCP access together', async t => {
  const app = await setup(t);
  const user = createUser(app.db);
  const session = await app.login(user);
  const tokens = await app.issue(user);
  const unused = await app.grant(user);
  const updated = rotateKey(app.db, user.id);
  assert.equal((await app.read(session)).status, 401);
  assert.equal((await app.call(tokens.access_token)).status, 401);
  rejected(await app.exchange(unused));
  rejected(await app.refresh(tokens));
  assert.equal((await app.read(await app.login(updated))).status, 200);
});
