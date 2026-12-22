import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  SESSION_COOKIE, SESSION_TTL_SECONDS, LoginLimiter, canWrite, canApprove,
  isFounder, createSession, sessionUser, revokeSession, cookieHeader, cookieValue,
  hashPassword, verifyPassword
} from './auth.mjs';
import { SPECS } from './schema-defs.mjs';
import { ValidationError, fields } from './validate.mjs';
import {
  getState, updateStudy, createRecord, updateRecord, deleteRecord, audit
} from './repository.mjs';

const USER_SPEC = {
  username: { type: 'text', required: true, max: 32 },
  displayName: { type: 'text', required: true, max: 80 },
  role: { type: 'enum', required: true, values: ['founder', 'reviewer', 'viewer'] },
  password: { type: 'text', required: true, max: 256 },
  active: { type: 'bool' }
};

export function createApi({ pool, token, denied, limiter = new LoginLimiter() }) {
  const bearerUser = { id: 'bearer', username: 'founder-token', displayName: 'Founder token', role: 'founder', via: 'bearer' };

  async function authenticate(req) {
    const credential = /^Bearer ([A-Za-z0-9._~+/-]+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? '';
    if (matches(credential, denied))
      return { error: { status: 403, code: 'FORBIDDEN', message: 'Study access required.' } };
    const cookie = cookieValue(req.headers.cookie);
    if (cookie) {
      const user = await sessionUser(pool, cookie);
      if (user) return { actor: user, cookie };
    }
    if (matches(credential, token)) return { actor: bearerUser, cookie: '' };
    return { error: { status: 401, code: 'UNAUTHENTICATED', message: 'Sign in to view the study.' } };
  }

  async function body(req) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 16384) throw new ValidationError('Request body too large.');
      chunks.push(chunk);
    }
    if (!chunks.length) return {};
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw new ValidationError('Expected a JSON object.'); }
  }

  function csrfAllowed(req, actor) {
    if (actor.via !== 'cookie') return true;
    const origin = req.headers.origin;
    return typeof origin === 'string' && origin === `http://${req.headers.host}`;
  }

  return async function handle(req, res, fail) {
    const route = req.url.split('?')[0];
    const auth = await authenticate(req);
    if (auth.error) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      return fail(auth.error.status, auth.error.code, auth.error.message);
    }
    const { actor } = auth;

    if (route === '/api/me' && req.method === 'GET') {
      return res.end(JSON.stringify({ id: actor.id, username: actor.username,
        displayName: actor.displayName, role: actor.role, via: actor.via }));
    }
    if (route === '/api/state' && req.method === 'GET')
      return res.end(JSON.stringify(await getState(pool)));

    if (req.method !== 'GET' && !csrfAllowed(req, actor))
      return fail(403, 'FORBIDDEN', 'Same-origin request required.');

    if (route === '/api/study' && req.method === 'PATCH') {
      if (!isFounder(actor)) return fail(403, 'FORBIDDEN', 'Founder approval required.');
      return res.end(JSON.stringify(await updateStudy(pool, await body(req), actor)));
    }

    if (route === '/api/users') {
      if (!isFounder(actor)) return fail(403, 'FORBIDDEN', 'Founder access required.');
      if (req.method === 'GET') {
        const { rows } = await pool.query('SELECT id, username, display_name, role, active, created_at FROM users ORDER BY created_at, username');
        return res.end(JSON.stringify(rows.map(r => ({ id: r.id, username: r.username,
          displayName: r.display_name, role: r.role, active: r.active, createdAt: r.created_at }))));
      }
      if (req.method === 'POST') {
        const data = fields(await body(req), USER_SPEC);
        if (!/^[a-z0-9._-]{3,32}$/.test(data.username))
          throw new ValidationError('Username must be 3-32 lowercase letters, digits, . _ or -.');
        if (data.password.length < 12)
          throw new ValidationError('Password must be at least 12 characters.');
        const id = `usr_${randomBytes(6).toString('hex')}`;
        await pool.query(
          'INSERT INTO users (id, username, display_name, role, password_hash, active) VALUES ($1,$2,$3,$4,$5,$6)',
          [id, data.username, data.displayName, data.role, hashPassword(data.password), data.active ?? true]);
        await audit(pool, actor, 'create', 'users', id);
        const created = { id, username: data.username, displayName: data.displayName, role: data.role };
        res.writeHead(201);
        return res.end(JSON.stringify(created));
      }
    }

    const userMatch = /^\/api\/users\/([A-Za-z0-9_-]{1,64})$/.exec(route);
    if (userMatch && req.method === 'PATCH') {
      if (!isFounder(actor)) return fail(403, 'FORBIDDEN', 'Founder access required.');
      const id = userMatch[1];
      const { rows } = await pool.query('SELECT id, username, display_name, role, active FROM users WHERE id = $1', [id]);
      if (!rows[0]) return fail(404, 'INVALID_REQUEST', 'User not found.');
      const spec = { ...USER_SPEC, username: undefined };
      delete spec.username;
      const data = fields(await body(req), spec);
      if (data.password && data.password.length < 12)
        throw new ValidationError('Password must be at least 12 characters.');
      if (rows[0].role === 'founder' && (data.role && data.role !== 'founder' || data.active === false)) {
        const founders = await pool.query("SELECT 1 FROM users WHERE role='founder' AND active");
        if (founders.rowCount <= 1) throw new ValidationError('Cannot remove the last active founder.');
      }
      const sets = [], values = [];
      for (const [key, col] of Object.entries({ displayName: 'display_name', role: 'role', active: 'active' })) {
        if (key in data) { sets.push(`${col} = $${values.push(data[key])}`); }
      }
      if (data.password) sets.push(`password_hash = $${values.push(hashPassword(data.password))}`);
      if (sets.length) {
        values.push(id);
        await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${values.length}`, values);
        await audit(pool, actor, 'update', 'users', id);
      }
      return res.end(JSON.stringify({ ok: true }));
    }

    if (route === '/api/audit' && req.method === 'GET') {
      if (!isFounder(actor)) return fail(403, 'FORBIDDEN', 'Founder access required.');
      const { rows } = await pool.query('SELECT actor_id, action, entity_type, entity_id, occurred_at FROM audit_log ORDER BY id DESC LIMIT 100');
      return res.end(JSON.stringify(rows.map(r => ({ actor: r.actor_id, action: r.action,
        entityType: r.entity_type, entityId: r.entity_id, occurredAt: r.occurred_at }))));
    }

    const match = /^\/api\/([a-z-]+)(?:\/([A-Za-z0-9_-]{1,64}))?$/.exec(route);
    if (!match || !Object.hasOwn(SPECS, match[1]))
      return fail(404, 'INVALID_REQUEST', 'Unknown route.');
    const [, collection, key] = match;

    if (req.method === 'GET' && !key)
      return res.end(JSON.stringify(await getState(pool).then(s => s.collections[collection])));
    if (req.method === 'POST' && !key) {
      if (!canWrite(actor) || (collection === 'study' && !isFounder(actor)))
        return fail(403, 'FORBIDDEN', 'Evidence write permission required.');
      const created = await createRecord(pool, collection, await body(req), actor);
      res.writeHead(201);
      return res.end(JSON.stringify(created));
    }
    if (req.method === 'PATCH' && key) {
      if (!canWrite(actor)) return fail(403, 'FORBIDDEN', 'Evidence write permission required.');
      return res.end(JSON.stringify(await updateRecord(pool, collection, key, await body(req), actor)));
    }
    if (req.method === 'DELETE' && key) {
      if (!canWrite(actor)) return fail(403, 'FORBIDDEN', 'Evidence write permission required.');
      await deleteRecord(pool, collection, key, actor);
      return res.end(JSON.stringify({ ok: true }));
    }
    return fail(404, 'INVALID_REQUEST', 'Unknown route.');
  };
}

function matches(value, expected) {
  return expected && value.length === expected.length &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export async function login(pool, input, limiter, ip) {
  if (!limiter.allowed(ip)) return { status: 429, code: 'INVALID_REQUEST', message: 'Too many attempts. Try again later.' };
  const data = fields(input, { username: { type: 'text', required: true, max: 32 }, password: { type: 'text', required: true, max: 256 } });
  const { rows } = await pool.query('SELECT id, username, display_name, role, password_hash, active FROM users WHERE username = $1', [data.username.toLowerCase()]);
  const user = rows[0];
  if (!user || !user.active || !verifyPassword(data.password, user.password_hash)) {
    limiter.record(ip);
    return { status: 401, code: 'UNAUTHENTICATED', message: 'Incorrect username or password.' };
  }
  limiter.clear(ip);
  const session = await createSession(pool, user.id);
  return { session, cookie: cookieHeader(session, SESSION_TTL_SECONDS),
    user: { id: user.id, username: user.username, displayName: user.display_name, role: user.role } };
}
