import { createServer as httpServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { summarize } from './study.mjs';
import { loadGoal } from './snapshot.mjs';
import { createApi, login } from './api.mjs';
import { LoginLimiter, sessionUser, revokeSession, cookieHeader, cookieValue,
  SESSION_TTL_SECONDS } from './auth.mjs';
import { ValidationError, ForbiddenError } from './validate.mjs';

const STATIC_FILE = /^[a-z0-9-]+\.(?:js|css)$/;
const CSP_JSON = "default-src 'none'; frame-ancestors 'none'";
const CSP_HTML = "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

function matches(value, expected) {
  return expected && value.length === expected.length &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export function createServer({ token, denied, path, pool }) {
  for (const key of denied === undefined ? [token] : [token, denied]) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9._~+/-]{32,256}$/.test(key))
      throw new Error('Configure a random GOAL_TOKEN of at least 32 characters.');
  }
  if (token === denied) throw new Error('Credentials must be distinct.');

  const sessions = new Map();
  const limiter = new LoginLimiter();
  const handleApi = createApi({ pool, token, denied, limiter });

  return httpServer(async (req, res) => {
    const route = req.url.split('?')[0];
    const staticPath = route === '/' ? 'public/index.html'
      : /^\/assets\/[a-z0-9-]+\.(?:js|css)$/.test(route)
        ? `public/${route.slice('/assets/'.length)}` : null;
    const isStatic = req.method === 'GET' && !req.url.includes('?') && staticPath !== null &&
      (route === '/' || STATIC_FILE.test(staticPath.split('/').pop()));
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', isStatic
      ? (staticPath.endsWith('.css') ? 'text/css; charset=utf-8' : staticPath.endsWith('.js')
        ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8')
      : 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', isStatic ? CSP_HTML : CSP_JSON);
    const fail = (status, code, message) =>
      res.writeHead(status).end(JSON.stringify({ error: { code, message } }));
    try {
      if (req.url.includes('?'))
        return fail(400, 'INVALID_REQUEST', 'No query string allowed.');
      if ((req.method === 'GET' || req.method === 'DELETE') &&
          (req.headers['transfer-encoding'] || Number(req.headers['content-length'] ?? 0) !== 0))
        return fail(400, 'INVALID_REQUEST', 'No body allowed.');

      if (isStatic) {
        try { return res.end(await readFile(new URL(`./${staticPath}`, import.meta.url))); }
        catch { return fail(503, 'EVIDENCE_UNAVAILABLE', 'The page could not be loaded.'); }
      }

      const credential = /^Bearer ([A-Za-z0-9._~+/-]+)$/i.exec(req.headers.authorization)?.[1] ?? '';
      const ip = req.socket.remoteAddress ?? 'unknown';

      if (route === '/login' && req.method === 'POST') {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 16384) return fail(400, 'INVALID_REQUEST', 'Request body too large.');
          chunks.push(chunk);
        }
        let input;
        try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
        catch { return fail(400, 'INVALID_REQUEST', 'Expected a JSON object.'); }
        if (!pool) return fail(503, 'EVIDENCE_UNAVAILABLE', 'Database unavailable.');
        const result = await login(pool, input, limiter, ip);
        if (result.status) {
          if (result.status === 401) res.setHeader('WWW-Authenticate', 'Bearer');
          return fail(result.status, result.code, result.message);
        }
        res.setHeader('Set-Cookie', result.cookie);
        return res.end(JSON.stringify({ user: result.user }));
      }

      if (route === '/session' && req.method === 'POST') {
        const state = limiter.failures.get(`bearer:${ip}`);
        if (state && state.resetAt > Date.now() && state.count >= 10)
          return fail(429, 'INVALID_REQUEST', 'Too many attempts. Try again later.');
        if (matches(credential, denied)) return fail(403, 'FORBIDDEN', 'Study access required.');
        if (!matches(credential, token)) {
          limiter.record(`bearer:${ip}`);
          res.setHeader('WWW-Authenticate', 'Bearer');
          return fail(401, 'UNAUTHENTICATED', 'Bearer token required.');
        }
        limiter.clear(`bearer:${ip}`);
        const session = randomBytes(32).toString('hex');
        sessions.set(session, Date.now() + SESSION_TTL_MS);
        res.setHeader('Set-Cookie', cookieHeader(session, SESSION_TTL_SECONDS));
        return res.end(JSON.stringify({ ok: true }));
      }
      if (route === '/session' && req.method === 'DELETE') {
        const raw = cookieValue(req.headers.cookie);
        sessions.delete(raw);
        if (pool) await revokeSession(pool, raw);
        res.setHeader('Set-Cookie', cookieHeader('0'.repeat(64), 0));
        return res.end(JSON.stringify({ ok: true }));
      }

      if (route === '/goal' && req.method === 'GET') {
        const raw = cookieValue(req.headers.cookie);
        const cookieOk = sessions.has(raw) && sessions.get(raw) > Date.now() ||
          Boolean(pool && await sessionUser(pool, raw));
        if (sessions.has(raw) && sessions.get(raw) <= Date.now()) sessions.delete(raw);
        if (matches(credential, denied)) return fail(403, 'FORBIDDEN', 'Study access required.');
        if (!matches(credential, token) && !cookieOk) {
          res.setHeader('WWW-Authenticate', 'Bearer');
          return fail(401, 'UNAUTHENTICATED', 'Bearer token required.');
        }
        try {
          const data = path === undefined ? null : JSON.parse(await readFile(path, 'utf8'));
          if (path !== undefined && !data) throw new Error();
          const goal = path === undefined && pool ? await loadGoal(pool) : summarize(data);
          return res.end(JSON.stringify(goal));
        } catch {
          return fail(503, 'EVIDENCE_UNAVAILABLE', 'The study summary could not be verified.');
        }
      }

      if (route.startsWith('/api/')) {
        if (!pool) return fail(503, 'EVIDENCE_UNAVAILABLE', 'Database unavailable.');
        const raw = cookieValue(req.headers.cookie);
        // Legacy Bearer-issued cookie grants founder read permission only.
        if (sessions.has(raw) && sessions.get(raw) > Date.now() && !req.headers.authorization)
          req.headers.authorization = `Bearer ${token}`;
        return await handleApi(req, res, fail);
      }
      return fail(404, 'INVALID_REQUEST', 'Unknown route.');
    } catch (error) {
      if (error instanceof ForbiddenError)
        return fail(403, 'FORBIDDEN', error.message);
      if (error instanceof ValidationError || ['23505', '23503', '23514', '22P02'].includes(error.code))
        return fail(400, 'INVALID_REQUEST', error.message);
      console.error('Request failed:', error.message);
      return fail(503, 'EVIDENCE_UNAVAILABLE', 'The study service could not complete this request.');
    }
  });
}

if (import.meta.main) {
  const { openPool, migrate } = await import('./db.mjs');
  const pool = openPool(process.env.DATABASE_URL);
  await migrate(pool);
  createServer({ token: process.env.GOAL_TOKEN, denied: process.env.GOAL_DENIED_TOKEN, pool })
    .listen(8787, '127.0.0.1');
}
