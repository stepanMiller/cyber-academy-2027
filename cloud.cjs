'use strict';
const { createCipheriv, createDecipheriv, randomBytes } = require('node:crypto');

const routines = new Set(['academy_read', 'academy_write', 'academy_backups', 'academy_backup']);
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value);
const now = () => Math.floor(Date.now() / 1000);
const failure = status => Object.assign(new Error('Ошибка обращения к Supabase'), { status });

function createCloud({ url, publishableKey, encryptionKey, fetchImpl = fetch }) {
  if (typeof url !== 'string' || !/^https:\/\/[a-z0-9]{1,63}\.supabase\.co$/.test(url) ||
      typeof publishableKey !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) ||
      typeof encryptionKey !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(encryptionKey) ||
      Buffer.from(encryptionKey, 'base64url').toString('base64url') !== encryptionKey) {
    throw new Error('Проверьте адрес проекта Supabase, публичный ключ и отдельный 32-байтный ключ сессий.');
  }
  const key = Buffer.from(encryptionKey, 'base64url');
  const context = id => Buffer.from(JSON.stringify(['academy-supabase-v1', url, id]));

  // Store only the user token pair and its expiry. Bind each record to both
  // project and account so a copied ciphertext cannot select another profile.
  function seal(id, session) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    cipher.setAAD(context(id));
    const payload = Buffer.concat([cipher.update(JSON.stringify(session), 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), payload]).toString('base64url');
  }

  function open(id, sealed) {
    try {
      if (!uuid(id) || typeof sealed !== 'string') throw Error();
      const bytes = Buffer.from(sealed, 'base64url');
      if (bytes.length <= 28 || bytes.toString('base64url') !== sealed) throw Error();
      const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12), { authTagLength: 16 });
      decipher.setAAD(context(id));
      decipher.setAuthTag(bytes.subarray(12, 28));
      const raw = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
      return JSON.parse(raw.toString('utf8'));
    } catch {
      throw failure(401);
    }
  }

  // All routes are internal constants. Refuse redirects so passwords and
  // bearer credentials never follow an upstream redirect to a different URL.
  async function send(path, body, access) {
    const headers = { apikey: publishableKey, Accept: 'application/json' };
    if (access) headers.Authorization = 'Bearer ' + access;
    if (body) headers['Content-Type'] = 'application/json';
    let response;
    try {
      response = await fetchImpl(url + path, {
        method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined,
        redirect: 'error', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(15000)
      });
      if (response.ok) return await response.json();
      await response.body?.cancel?.();
    } catch {
      throw failure(502);
    }
    // Avoid relaying Auth, PostgREST or network diagnostics to callers.
    throw failure([400, 401, 403, 409, 422, 429].includes(response.status) ? response.status : 502);
  }

  async function authenticate(grant, body, expectedId) {
    try {
      const tokens = await send('/auth/v1/token?grant_type=' + grant, body);
      const id = tokens?.user?.id;
      if (!uuid(id) || (expectedId && id !== expectedId)) throw failure(401);
      const { access_token: access, refresh_token: refresh, expires_at, expires_in } = tokens;
      const expires = expires_at ?? (Number.isSafeInteger(expires_in) ? now() + expires_in : null);
      if (typeof access !== 'string' || !access || typeof refresh !== 'string' || !refresh ||
          !Number.isSafeInteger(expires) || expires <= 0) throw failure(401);
      const user = await send('/auth/v1/user', null, access);
      if (user?.id !== id) throw failure(401);
      return { id, session: { access, refresh, expires } };
    } catch (error) {
      if ([400, 401, 403, 422].includes(error.status)) throw failure(401);
      throw error;
    }
  }

  async function login(email, password) {
    if (typeof email !== 'string' || !email || typeof password !== 'string' || !password) return null;
    try {
      const { id, session } = await authenticate('password', { email, password });
      return { id, sealed: seal(id, session) };
    } catch (error) {
      if (error.status === 401) return null;
      throw error;
    }
  }

  // The caller serializes requests per session. A refreshed pair must be
  // persisted before proceeding, even when the subsequent RPC fails.
  async function request(id, sealed, rpc, params = {}, save) {
    if (!routines.has(rpc) || !params || typeof params !== 'object' || Array.isArray(params)) throw failure(400);
    let session = open(id, sealed);
    if (session.expires <= now() + 30) {
      if (typeof save !== 'function') throw failure(500);
      const fresh = await authenticate('refresh_token', { refresh_token: session.refresh }, id);
      session = fresh.session;
      save(seal(id, session));
    }
    return send('/rest/v1/rpc/' + rpc, params, session.access);
  }

  return { url, login, request };
}

module.exports = { createCloud };
