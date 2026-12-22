import { randomBytes, scryptSync, createHash, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'goal_session';
export const SESSION_TTL_SECONDS = 3600;
const FAILURE_LIMIT = 10;
const FAILURE_WINDOW_MS = 900000;

export function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const parts = /^scrypt\$([0-9a-f]{32})\$([0-9a-f]{128})$/.exec(stored ?? '');
  if (!parts) return false;
  const actual = scryptSync(password, Buffer.from(parts[1], 'hex'), 64);
  return timingSafeEqual(actual, Buffer.from(parts[2], 'hex'));
}

const digest = value => createHash('sha256').update(value).digest('hex');

export async function createSession(pool, userId) {
  const token = randomBytes(32).toString('hex');
  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + ($3 * interval '1 second'))`,
    [digest(token), userId, SESSION_TTL_SECONDS]);
  return token;
}

export async function sessionUser(pool, raw) {
  if (!/^[a-f0-9]{64}$/.test(raw ?? '')) return null;
  const { rows } = await pool.query(
    `SELECT u.id, u.username, u.display_name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`,
    [digest(raw)]);
  if (!rows[0]) return null;
  return {
    id: rows[0].id, username: rows[0].username,
    displayName: rows[0].display_name, role: rows[0].role, via: 'cookie'
  };
}

export async function revokeSession(pool, raw) {
  if (/^[a-f0-9]{64}$/.test(raw ?? '')) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [digest(raw)]);
  }
}

export async function cleanupSessions(pool) {
  await pool.query('DELETE FROM sessions WHERE expires_at <= now()');
}

export function cookieHeader(value, maxAge) {
  return `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

export function cookieValue(header) {
  return /(?:^|;\s*)goal_session=([a-f0-9]{64})(?=$|;)/.exec(header ?? '')?.[1] ?? '';
}

export class LoginLimiter {
  constructor(limit = FAILURE_LIMIT, windowMs = FAILURE_WINDOW_MS) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.failures = new Map();
  }

  allowed(key) {
    const state = this.failures.get(key);
    return !state || state.resetAt <= Date.now() || state.count < this.limit;
  }

  record(key) {
    const state = this.failures.get(key);
    const count = state && state.resetAt > Date.now() ? state.count + 1 : 1;
    this.failures.set(key, { count, resetAt: Date.now() + this.windowMs });
  }

  clear(key) {
    this.failures.delete(key);
  }
}

export const ROLE_RANK = { viewer: 0, reviewer: 1, founder: 2 };

export function canWrite(actor) {
  return actor?.via === 'cookie' && (ROLE_RANK[actor.role] ?? -1) >= ROLE_RANK.reviewer;
}

export function isFounder(actor) {
  return actor?.via === 'cookie' && actor.role === 'founder';
}

export function canApprove(actor) {
  return actor?.via === 'cookie' && (ROLE_RANK[actor.role] ?? -1) >= ROLE_RANK.founder;
}
