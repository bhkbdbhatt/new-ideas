import { createServer as httpServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { summarize } from './study.mjs';

const STATIC = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/assets/goal.css': ['public/goal.css', 'text/css; charset=utf-8'],
  '/assets/goal.js': ['public/goal.js', 'text/javascript; charset=utf-8'],
  '/assets/dom.js': ['public/dom.js', 'text/javascript; charset=utf-8'],
  '/assets/render.js': ['public/render.js', 'text/javascript; charset=utf-8']
};
const CSP_JSON = "default-src 'none'; frame-ancestors 'none'";
const CSP_HTML = "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";
const SESSION_TTL_MS = 3600000;
const ATTEMPT_LIMIT = 10;
const ATTEMPT_WINDOW_MS = 900000;

function matches(value, expected) {
  return expected && value.length === expected.length &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

function cookieSession(req, sessions) {
  const match = /(?:^|;\s*)goal_session=([A-Za-z0-9]{64})(?=$|;)/.exec(req.headers.cookie ?? '');
  if (!match) return false;
  const expires = sessions.get(match[1]);
  if (expires === undefined) return false;
  if (expires <= Date.now()) { sessions.delete(match[1]); return false; }
  return true;
}

function cookieHeader(value, maxAge) {
  return `goal_session=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

export function createServer({ token, denied, path }) {
  for (const key of denied === undefined ? [token] : [token, denied]) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9._~+/-]{32,256}$/.test(key))
      throw new Error('Configure a random GOAL_TOKEN of at least 32 characters.');
  }
  if (token === denied) throw new Error('Credentials must be distinct.');

  const sessions = new Map();
  const failures = new Map();

  return httpServer(async (req, res) => {
    const route = req.url.split('?')[0];
    const html = req.method === 'GET' && !req.url.includes('?') && Object.hasOwn(STATIC, route);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', html ? STATIC[route][1] : 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', html ? CSP_HTML : CSP_JSON);
    const fail = (status, code, message) =>
      res.writeHead(status).end(JSON.stringify({ error: { code, message } }));
    if (req.url.includes('?') || req.headers['transfer-encoding'] ||
        Number(req.headers['content-length'] ?? 0) !== 0)
      return fail(400, 'INVALID_REQUEST', 'No query or body allowed.');

    if (req.method === 'GET' && Object.hasOwn(STATIC, route)) {
      try {
        return res.end(await readFile(new URL(`./${STATIC[route][0]}`, import.meta.url)));
      } catch { return fail(503, 'EVIDENCE_UNAVAILABLE', 'The page could not be loaded.'); }
    }
    if (route !== '/goal' && route !== '/session')
      return fail(404, 'INVALID_REQUEST', 'Unknown route.');

    const credential = /^Bearer ([A-Za-z0-9._~+/-]+)$/i.exec(req.headers.authorization)?.[1] ?? '';
    if (matches(credential, denied)) return fail(403, 'FORBIDDEN', 'Study access required.');

    if (route === '/session' && req.method === 'POST') {
      const ip = req.socket.remoteAddress ?? 'unknown';
      const state = failures.get(ip);
      if (state && state.resetAt > Date.now() && state.count >= ATTEMPT_LIMIT)
        return fail(429, 'INVALID_REQUEST', 'Too many attempts. Try again later.');
      if (!matches(credential, token)) {
        const next = state && state.resetAt > Date.now() ? state.count + 1 : 1;
        failures.set(ip, { count: next, resetAt: Date.now() + ATTEMPT_WINDOW_MS });
        res.setHeader('WWW-Authenticate', 'Bearer');
        return fail(401, 'UNAUTHENTICATED', 'Bearer token required.');
      }
      failures.delete(ip);
      const session = randomBytes(32).toString('hex');
      sessions.set(session, Date.now() + SESSION_TTL_MS);
      res.setHeader('Set-Cookie', cookieHeader(session, SESSION_TTL_MS / 1000));
      return res.end(JSON.stringify({ ok: true }));
    }
    if (route === '/session' && req.method === 'DELETE') {
      const match = /(?:^|;\s*)goal_session=([A-Za-z0-9]{64})(?=$|;)/.exec(req.headers.cookie ?? '');
      if (match) sessions.delete(match[1]);
      res.setHeader('Set-Cookie', cookieHeader('0'.repeat(64), 0));
      return res.end(JSON.stringify({ ok: true }));
    }
    if (route !== '/goal' || req.method !== 'GET')
      return fail(404, 'INVALID_REQUEST', 'Unknown route.');

    if (!matches(credential, token) && !cookieSession(req, sessions)) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      return fail(401, 'UNAUTHENTICATED', 'Bearer token required.');
    }
    try {
      const data = path === undefined ? null : JSON.parse(await readFile(path, 'utf8'));
      if (path !== undefined && !data) throw new Error();
      res.end(JSON.stringify(summarize(data)));
    } catch {
      fail(503, 'EVIDENCE_UNAVAILABLE', 'The study summary could not be verified.');
    }
  });
}

if (import.meta.main) {
  createServer({ token: process.env.GOAL_TOKEN, denied: process.env.GOAL_DENIED_TOKEN,
    path: process.env.GOAL_SNAPSHOT })
    .listen(8787, '127.0.0.1');
}
