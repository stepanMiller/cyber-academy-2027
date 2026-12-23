'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { createCloud } = require('../cloud.cjs');

const config = {
  url: 'https://sampleproject.supabase.co', publishableKey: 'sb_publishable_fixture',
  encryptionKey: randomBytes(32).toString('base64url')
};
const id = '12345678-1234-4567-890a-123456789012';
const other = '12345678-1234-4567-890a-123456789013';
const credentials = ['test@example.invalid', 'test-only-PASSWORD'];
const tokens = {
  access_token: 'ACCESS-fixture', refresh_token: 'REFRESH-fixture',
  expires_in: 3600, user: { id }
};

function mock(...replies) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, ...init, headers: new Headers(init.headers), data: init.body && JSON.parse(init.body) });
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    if (reply instanceof Response) return reply;
    return Response.json(reply);
  };
  return { cloud: createCloud({ ...config, fetchImpl }), calls, fetchImpl };
}

function checkRoute(call, path, data, access) {
  assert.equal(call.url, config.url + path);
  assert.equal(call.redirect, 'error');
  assert.equal(call.credentials, 'omit');
  assert.equal(call.cache, 'no-store');
  assert.ok(call.signal instanceof AbortSignal);
  assert.equal(call.headers.get('apikey'), config.publishableKey);
  assert.equal(call.headers.get('authorization'), access ? 'Bearer ' + access : null);
  assert.equal(call.method, data ? 'POST' : 'GET');
  assert.deepEqual(call.data, data);
  if (data) assert.equal(call.headers.get('content-type'), 'application/json');
}

test('Cloud accepts only project origins, publishable keys and canonical 32-byte session secrets', () => {
  assert.equal(createCloud(config).url, config.url);
  for (const url of [
    'http://sample.supabase.co', 'https://sample.supabase.co/', 'https://sample.supabase.co:443',
    'https://sample.supabase.co?test', 'https://sample.supabase.co.example.invalid',
    'https://sample.supabase.co@external.supabase.co', 'https://a.b.supabase.co', ''
  ]) assert.throws(() => createCloud({ ...config, url }));
  for (const publishableKey of ['sb_secret_fixture', 'legacy', 'sb_publishable_', 'sb_publishable_test\nx']) {
    assert.throws(() => createCloud({ ...config, publishableKey }));
  }
  for (const encryptionKey of ['', 'x'.repeat(43), config.encryptionKey + '=', randomBytes(31).toString('base64url')]) {
    assert.throws(() => createCloud({ ...config, encryptionKey }));
  }
});

test('Cloud checks the Auth user, seals only the session and calls four named RPCs with the user bearer', async () => {
  const replies = [
    ['academy_read', {}, { revision: 1, state: null }],
    ['academy_write', { p_revision: 1, p_state: { version: 1 } }, { conflict: true }],
    ['academy_backups', {}, { backups: [{ revision: 0 }] }],
    ['academy_backup', { p_revision: 0 }, null]
  ];
  const { cloud, calls } = mock(tokens, { id }, tokens, { id }, ...replies.map(r => r[2]));
  const first = await cloud.login(...credentials);
  const second = await cloud.login(...credentials);
  assert.deepEqual(Object.keys(first).sort(), ['id', 'sealed']);
  assert.equal(first.id, id);
  assert.notEqual(first.sealed, second.sealed);
  assert.doesNotMatch(first.sealed, /ACCESS|REFRESH|PASSWORD/);
  checkRoute(calls[0], '/auth/v1/token?grant_type=password', { email: credentials[0], password: credentials[1] });
  checkRoute(calls[1], '/auth/v1/user', undefined, tokens.access_token);
  for (const [routine, params, expected] of replies) {
    const data = await cloud.request(id, first.sealed, routine, params, () => assert.fail('Unexpected refresh'));
    assert.deepEqual(data, expected);
    checkRoute(calls.at(-1), '/rest/v1/rpc/' + routine, params, tokens.access_token);
  }
  assert.equal(calls.length, 8);
});

test('Cloud rejects invalid credentials, malformed responses and mismatched identities', async () => {
  for (const replies of [
    [Response.json({ message: 'PRIVATE' }, { status: 400 })], [{ ...tokens, access_token: '' }],
    [{ ...tokens, refresh_token: '' }], [{ ...tokens, user: { id: 'invalid' } }], [tokens, { id: other }],
    [tokens, Response.json({}, { status: 401 })]
  ]) assert.equal(await mock(...replies).cloud.login(...credentials), null);
  const { cloud, calls } = mock();
  assert.equal(await cloud.login(null, ''), null);
  assert.equal(calls.length, 0);
});

test('Cloud rejects substituted, modified or wrongly scoped sessions before any RPC', async () => {
  const { cloud, calls, fetchImpl } = mock(tokens, { id });
  const { sealed } = await cloud.login(...credentials);
  const bytes = Buffer.from(sealed, 'base64url');
  bytes[30] ^= 1;
  for (const invalid of [bytes.toString('base64url'), sealed + '=', null, '']) {
    await assert.rejects(cloud.request(id, invalid, 'academy_read'), { status: 401 });
  }
  await assert.rejects(cloud.request(other, sealed, 'academy_read'), { status: 401 });
  for (const options of [{ url: 'https://other.supabase.co' }, { encryptionKey: randomBytes(32).toString('base64url') }]) {
    const alt = createCloud({ ...config, ...options, fetchImpl });
    await assert.rejects(alt.request(id, sealed, 'academy_read'), { status: 401 });
  }
  for (const name of ['academy_delete', '../other', 'constructor', 'academy_read?query']) {
    await assert.rejects(cloud.request(id, sealed, name), { status: 400 });
  }
  assert.equal(calls.length, 2);
});

test('Cloud rotates an expiring session, verifies the refreshed user and persists before the RPC', async () => {
  const fresh = { ...tokens, access_token: 'NEW-ACCESS', refresh_token: 'NEW-REFRESH' };
  const { cloud, calls } = mock({ ...tokens, expires_at: 1 }, { id }, fresh, { id },
    Response.json({}, { status: 429 }), { revision: 2 });
  const { sealed } = await cloud.login(...credentials);
  let saved;
  await assert.rejects(cloud.request(id, sealed, 'academy_read', {}, value => {
    assert.equal(calls.length, 4);
    saved = value;
  }), { status: 429 });
  assert.equal(typeof saved, 'string');
  assert.notEqual(saved, sealed);
  checkRoute(calls[2], '/auth/v1/token?grant_type=refresh_token', { refresh_token: tokens.refresh_token });
  checkRoute(calls[3], '/auth/v1/user', undefined, fresh.access_token);
  checkRoute(calls[4], '/rest/v1/rpc/academy_read', {}, fresh.access_token);
  assert.deepEqual(await cloud.request(id, saved, 'academy_read'), { revision: 2 });
  assert.equal(calls.length, 6);
});

test('Cloud stops on expired refresh, identity change or a rejected RPC without replaying writes', async () => {
  for (const replies of [
    [Response.json({}, { status: 400 })], [{ ...tokens, user: { id: other } }], [tokens, { id: other }]
  ]) {
    const { cloud, calls } = mock({ ...tokens, expires_in: 1 }, { id }, ...replies);
    const { sealed } = await cloud.login(...credentials);
    await assert.rejects(cloud.request(id, sealed, 'academy_write', {}, () => assert.fail()), { status: 401 });
    assert.ok(calls.every(x => !x.url.includes('/rpc/')));
  }
  const { cloud, calls } = mock(tokens, { id }, Response.json({}, { status: 401 }));
  const { sealed } = await cloud.login(...credentials);
  await assert.rejects(cloud.request(id, sealed, 'academy_write'), { status: 401 });
  assert.equal(calls.length, 3);
});

test('Cloud sanitizes upstream errors without disclosing response bodies, tokens or credentials', async () => {
  for (const reply of [Error('PRIVATE'), new Response('PRIVATE'), new Response('PRIVATE', { status: 503 })]) {
    const { cloud } = mock(reply);
    await assert.rejects(cloud.login(...credentials), error => {
      assert.equal(error.status, 502);
      assert.doesNotMatch(error.stack + JSON.stringify(error), /PRIVATE|ACCESS|REFRESH|PASSWORD/);
      return true;
    });
  }
});
