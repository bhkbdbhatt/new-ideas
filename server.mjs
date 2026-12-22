import { createServer as httpServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { summarize } from './study.mjs';

function matches(value, expected) {
  return expected && value.length === expected.length &&
    timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export function createServer({ token, denied, path }) {
  for (const key of denied === undefined ? [token] : [token, denied]) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9._~+/-]{32,256}$/.test(key))
      throw new Error('Configure a random GOAL_TOKEN of at least 32 characters.');
  }
  if (token === denied) throw new Error('Credentials must be distinct.');

  return httpServer(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    const fail = (status, code, message) =>
      res.writeHead(status).end(JSON.stringify({ error: { code, message } }));
    if (req.method !== 'GET' || req.url.split('?')[0] !== '/goal')
      return fail(404, 'INVALID_REQUEST', 'Unknown route.');
    const key = /^Bearer ([A-Za-z0-9._~+/-]+)$/i.exec(req.headers.authorization)?.[1] ?? '';
    if (matches(key, denied)) return fail(403, 'FORBIDDEN', 'Study access required.');
    if (!matches(key, token)) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      return fail(401, 'UNAUTHENTICATED', 'Bearer token required.');
    }
    if (req.url.includes('?') || req.headers['transfer-encoding'] ||
        Number(req.headers['content-length'] ?? 0) !== 0)
      return fail(400, 'INVALID_REQUEST', 'No query or body allowed.');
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
