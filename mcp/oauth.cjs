'use strict';
const { randomBytes, createHash } = require('node:crypto');
const consent = require('./consent.cjs');
const { dispatch, validateHeaders, httpStatus } = require('./tools.mjs');
const scope = 'academy.read';
const client = 'cyber-academy-chatgpt';
const callback = 'https://chatgpt.com/connector_platform_oauth_redirect';
const accessSeconds = 900;
const fresh = () => randomBytes(32).toString('base64url');
const hash = s => createHash('sha256').update(s).digest('base64url');
const digest = (kind, s) => hash(kind + ':' + s);
const opaque = s => typeof s === 'string' && /^[\w-]{43}$/.test(s);
const grants = ['authorization_code', 'refresh_token'];

function install(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS oauth_clients (id TEXT PRIMARY KEY) STRICT;
    CREATE TABLE IF NOT EXISTS grants (
      id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      audience TEXT NOT NULL, client TEXT NOT NULL, sealed TEXT, deadline INTEGER NOT NULL,
      code_hash TEXT UNIQUE, challenge TEXT, access_hash TEXT UNIQUE, access_until INTEGER,
      refresh_hash TEXT UNIQUE
    ) STRICT;
    CREATE INDEX IF NOT EXISTS by_owner ON grants(account);
    CREATE INDEX IF NOT EXISTS by_deadline ON grants(deadline);
    CREATE TABLE IF NOT EXISTS used_refresh (
      hash TEXT PRIMARY KEY, family TEXT NOT NULL REFERENCES grants(id) ON DELETE CASCADE
    ) STRICT;
    CREATE INDEX IF NOT EXISTS by_family ON used_refresh(family);
  `);
}
function validDcr(x) {
  const subset = (list, allowed) => list === undefined || (Array.isArray(list) && list.every(v=>allowed.includes(v)));
  return Array.isArray(x.redirect_uris) && x.redirect_uris.length === 1 && x.redirect_uris[0] === callback &&
    (!x.token_endpoint_auth_method || x.token_endpoint_auth_method === 'none') &&
    subset(x.grant_types, grants) && subset(x.response_types, ['code']) &&
    (x.scope === undefined || x.scope === scope);
}
function onceOnly(params) {
  const fields = Object.create(null);
  for (const [key, value] of params) {
    if (key in fields) return null;
    fields[key] = value;
  }
  return fields;
}

function createOAuth(db, { clock, authenticate, jsonBody, rawBody, fail, read, cloud, requireSite }) {
  const pending = new Map();
  const knownClient = id => id === client || (opaque(id) && !!db.prepare('SELECT 1 FROM oauth_clients WHERE id=?').get(id));
  const forget = db.prepare('DELETE FROM grants WHERE account=?');
  function gc() {
    const now = clock();
    for (const [k, p] of pending) if (p.expires <= now) pending.delete(k);
    db.prepare('DELETE FROM grants WHERE deadline<=?').run(now);
  }
  function callbackUrl(issuer, state, values) {
    const url = new URL(callback);
    url.search = new URLSearchParams({ ...values, iss: issuer, state });
    return url.href;
  }
  function issue(row, rotating, send) {
    const access = fresh(), refresh = fresh(), now = clock();
    const expiry = rotating ? row.deadline : now + 30 * 86400000;
    const until = Math.min(now + accessSeconds * 1000, expiry);
    db.exec('BEGIN IMMEDIATE');
    try {
      if (rotating) db.prepare('INSERT INTO used_refresh VALUES (?,?)').run(row.refresh_hash, row.id);
      db.prepare(`UPDATE grants SET code_hash=NULL,challenge=NULL,access_hash=?,access_until=?,
          refresh_hash=?,deadline=? WHERE id=?`)
        .run(digest('access', access), until, digest('refresh', refresh), expiry, row.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    send(200, { token_type:'Bearer', access_token:access, refresh_token:refresh, scope,
      expires_in:Math.floor((until - now) / 1000) });
  }

  async function route(req, res, origin, send) {
    const path = req.url.split('?')[0];
    const resource = origin + '/mcp';
    const metadata = origin + '/.well-known/oauth-protected-resource/mcp';
    const method = req.method;
    const error = (name, code=400) => send(code, { error:name });
    const bad = () => error('invalid_request');
    if (path === '/mcp') {
      if (req.headers.origin !== undefined && req.headers.origin !== origin) fail(403);
      if (method !== 'POST') { res.setHeader('Allow', 'POST'); fail(405); }
      if (req.url !== path) fail(400);
      const bearer = /^Bearer ([\w-]{43})$/i.exec(req.headers.authorization || '')?.[1];
      const access = bearer && digest('access', bearer);
      const active = () => access && db.prepare(`SELECT id AS grant,account AS id FROM grants
        WHERE audience=? AND access_hash=? AND access_until>? AND deadline>?`).get(resource, access, clock(), clock());
      function unauthorized() {
        req.resume();
        res.setHeader('WWW-Authenticate', `Bearer resource_metadata="${metadata}", scope="${scope}"`);
        return error('invalid_token', 401);
      }
      const grant = active();
      if (!grant) return unauthorized();
      let message;
      try { message = await jsonBody(req, 65536); }
      catch (e) {
        if (e.status !== 400) throw e;
        return send(400, { jsonrpc:'2.0', id:null, error:{ code:-32700, message:'Parse error' } });
      }
      const response = validateHeaders(message, new Headers(req.headers)) ??
        await dispatch(message, () => read({ ...grant, access }));
      if (!active()) return unauthorized();
      return send(httpStatus(message, response), response);
    }
    if (method === 'GET' && ['/.well-known/oauth-protected-resource/mcp','/.well-known/oauth-protected-resource'].includes(req.url))
      return send(200, { resource, authorization_servers:[origin], scopes_supported:[scope], bearer_methods_supported:['header'] });
    if (method === 'GET' && req.url === '/.well-known/oauth-authorization-server')
      return send(200, { issuer:origin, authorization_endpoint:origin+'/oauth/authorize', token_endpoint:origin+'/oauth/token',
        revocation_endpoint:origin+'/oauth/revoke', registration_endpoint:origin+'/oauth/register',
        authorization_response_iss_parameter_supported:true, code_challenge_methods_supported:['S256'],
        scopes_supported:[scope], response_types_supported:['code'], grant_types_supported:grants,
        token_endpoint_auth_methods_supported:['none'], revocation_endpoint_auth_methods_supported:['none'] });
    if (method === 'POST' && req.url === '/oauth/register') {
      // Registration cannot add callbacks, scopes, branding or executable client metadata.
      const body = await jsonBody(req, 16384);
      if (!validDcr(body)) return error('invalid_client_metadata');
      if (db.prepare('SELECT count(*) AS n FROM oauth_clients').get().n >= 2048) fail(429);
      const id = fresh();
      db.prepare('INSERT INTO oauth_clients VALUES (?)').run(id);
      return send(201, { client_id:id, client_name:'ChatGPT', redirect_uris:[callback],
        grant_types:grants, response_types:['code'], token_endpoint_auth_method:'none', scope });
    }
    if (method === 'GET' && path === '/oauth/authorize') {
      const q = onceOnly(new URL(req.url, origin).searchParams);
      if (!q || !knownClient(q.client_id) || q.redirect_uri !== callback || !q.state || q.state.length > 2048) return bad();
      if (q.response_type !== 'code' || q.code_challenge_method !== 'S256' || !opaque(q.code_challenge) ||
          q.resource !== resource || (q.scope !== undefined && q.scope !== scope)) {
        const reason = q.resource !== resource ? 'invalid_target' : q.scope && q.scope !== scope ? 'invalid_scope' : 'invalid_request';
        res.setHeader('Location', callbackUrl(origin, q.state, { error:reason }));
        res.statusCode=302;
        return res.end();
      }
      gc();
      if (pending.size >= 512) fail(429);
      const request = fresh(), nonce = fresh();
      pending.set(request, { state:q.state, client:q.client_id, challenge:q.code_challenge, origin, expires:clock()+300000 });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Security-Policy', `default-src 'none'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'`);
      return res.end(consent(request, nonce, cloud));
    }
    if (method === 'POST' && req.url === '/api/mcp/authorize') {
      requireSite(req, origin);
      const body = await jsonBody(req, 4096);
      const p = pending.get(body.request);
      if (!p || p.origin !== origin || p.expires <= clock() || typeof body.allow !== 'boolean') return bad();
      if (!body.allow) {
        pending.delete(body.request);
        return send(200,{ redirect:callbackUrl(origin,p.state,{error:'access_denied'}) });
      }
      const identity = await authenticate(body);
      if (p.expires <= clock() || !pending.delete(body.request)) return bad();
      const code=fresh();
      db.prepare(`INSERT INTO grants(id,account,audience,client,sealed,deadline,code_hash,challenge)
        VALUES (?,?,?,?,?,?,?,?)`).run(fresh(), identity.id, resource, p.client, identity.sealed ?? null,
          clock()+60000, digest('code', code), p.challenge);
      return send(200,{ redirect:callbackUrl(origin,p.state,{code}) });
    }
    if (method === 'POST' && ['/oauth/token','/oauth/revoke'].includes(req.url)) {
      if (!/^application\/x-www-form-urlencoded(?:\s*;\s*charset=utf-8)?$/i.test(req.headers['content-type']||'')) fail(415);
      const f = onceOnly(new URLSearchParams(await rawBody(req, 16384)));
      if (!f) return bad();
      if (!knownClient(f.client_id) || f.client_secret || req.headers.authorization) return error('invalid_client');
      gc();
      if (path === '/oauth/revoke') {
        if (!f.token) return bad();
        db.prepare('DELETE FROM grants WHERE audience=? AND client=? AND (access_hash=? OR refresh_hash=?)')
          .run(resource, f.client_id, digest('access',f.token), digest('refresh',f.token));
        return send(200,{});
      }
      if (f.resource !== resource) return error('invalid_target');
      if (f.scope !== undefined && f.scope !== scope) return error('invalid_scope');
      const invalidGrant = () => error('invalid_grant');
      if (f.grant_type === 'authorization_code') {
        if (f.redirect_uri !== callback || !opaque(f.code) || !/^[\w.~-]{43,128}$/.test(f.code_verifier || '')) return invalidGrant();
        const row = db.prepare('SELECT * FROM grants WHERE audience=? AND client=? AND code_hash=?')
          .get(resource, f.client_id, digest('code', f.code));
        if (!row || row.challenge !== hash(f.code_verifier)) return invalidGrant();
        return issue(row, false, send);
      }
      if (f.grant_type === 'refresh_token') {
        if (!opaque(f.refresh_token)) return invalidGrant();
        const key = digest('refresh', f.refresh_token);
        const row = db.prepare('SELECT * FROM grants WHERE audience=? AND client=? AND refresh_hash=?').get(resource, f.client_id, key);
        if (row) return issue(row, true, send);
        const old = db.prepare('SELECT family FROM used_refresh WHERE hash=?').get(key);
        if (old) db.prepare('DELETE FROM grants WHERE id=? AND client=? AND audience=?').run(old.family, f.client_id, resource);
        return invalidGrant();
      }
      return error('unsupported_grant_type');
    }
    fail(404);
  }
  return { route, revokeAll:id => forget.run(id), gc };
}
module.exports = { install, createOAuth };
