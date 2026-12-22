import EmbeddedPostgres from 'embedded-postgres';
import { access, mkdir } from 'node:fs/promises';
import { createServer as netServer } from 'node:net';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { openPool, migrate } from './db.mjs';
import { hashPassword } from './auth.mjs';
import { createServer } from './server.mjs';

const DIR = 'D:/AppData/Temp/opencode/goal-test-pg';

async function freePort() {
  const probe = netServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return port;
}

let shared = null;

export async function testDatabase() {
  if (shared) {
    await resetDb(shared.pool);
    return shared.pool;
  }
  const port = await freePort();
  await mkdir(DIR, { recursive: true });
  let initialised = true;
  try { await access(`${DIR}/PG_VERSION`); } catch { initialised = false; }
  const pg = new EmbeddedPostgres({
    databaseDir: DIR, user: 'study', password: 'study', port,
    persistent: true, onLog: () => {},
    initdbFlags: ['--no-sync'], postgresFlags: ['-c', 'fsync=off']
  });
  if (!initialised) await pg.initialise();
  await pg.start();
  const pool = openPool(`postgres://study:study@127.0.0.1:${port}/postgres`);
  await migrate(pool);
  shared = { pg, pool };
  await resetDb(pool);
  return pool;
}

const withTimeout = (promise, ms) => Promise.race([promise,
  new Promise(resolve => setTimeout(resolve, ms))]);

export async function cleanupTestDatabase() {
  if (!shared) return;
  const { pg, pool } = shared;
  shared = null;
  await withTimeout(pool.end(), 3000);
  try { await withTimeout(pg.stop(), 3000); } catch {}
}

export async function resetDb(pool) {
  await pool.query(`TRUNCATE TABLE cost_entries, orders, classes, payments, offers,
    offer_versions, interviews, buyers, sources, audit_log, sessions, users
    RESTART IDENTITY CASCADE`);
  await pool.query(`INSERT INTO study (id) VALUES (1) ON CONFLICT (id) DO UPDATE SET
    founder_approved_at=NULL, start_date=NULL, reviewed=NULL, evidence_ready=FALSE,
    approved_offer=NULL, review_resolved=NULL, review_credible_volume=NULL,
    review_costs_rupees=NULL`);
}

export const PASSWORDS = {
  founder: 'Founder-Password-12345',
  reviewer: 'Reviewer-Password-12345',
  viewer: 'Viewer-Password-12345'
};

export async function seedUsers(pool) {
  for (const [role, password] of Object.entries(PASSWORDS)) {
    await pool.query(
      `INSERT INTO users (id, username, display_name, role, password_hash)
       VALUES ($1, $2, $3, $4, $5)`,
      [`usr_${role}`, role, role[0].toUpperCase() + role.slice(1), role, hashPassword(password)]);
  }
}

export async function withHttp(t, pool) {
  const token = randomBytes(32).toString('hex');
  const server = createServer({ token, pool });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections?.(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (path, { method = 'GET', cookie, body, origin = base, bearer } = {}) => {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (origin && method !== 'GET') headers.Origin = origin;
    const res = await fetch(base + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body)
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json, headers: res.headers };
  };
  const login = async (username, password = PASSWORDS[username]) => {
    const res = await call('/login', { method: 'POST', body: { username, password } });
    return { ...res, cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  return { base, call, login, token };
}
