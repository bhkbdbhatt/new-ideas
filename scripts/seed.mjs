import { randomBytes } from 'node:crypto';
import { openPool, migrate } from '../db.mjs';
import { hashPassword } from '../auth.mjs';

const pool = openPool(process.env.DATABASE_URL);
try {
  await migrate(pool);
  const accounts = [
    { id: 'usr_founder', username: 'founder', displayName: 'Founder', role: 'founder', env: 'FOUNDER_PASSWORD' },
    { id: 'usr_reviewer', username: 'reviewer', displayName: 'Evidence reviewer', role: 'reviewer', env: 'REVIEWER_PASSWORD' },
    { id: 'usr_viewer', username: 'viewer', displayName: 'Read-only viewer', role: 'viewer', env: 'VIEWER_PASSWORD' }
  ];
  for (const account of accounts) {
    const existing = await pool.query('SELECT 1 FROM users WHERE username = $1', [account.username]);
    if (existing.rowCount) continue;
    const password = process.env[account.env] || randomBytes(12).toString('base64url');
    await pool.query(
      `INSERT INTO users (id, username, display_name, role, password_hash)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (username) DO NOTHING`,
      [account.id, account.username, account.displayName, account.role, hashPassword(password)]);
    console.log(`${account.role} ${account.username}: ${password}${process.env[account.env] ? ' (from env)' : ' (generated once)'}`);
  }
} finally {
  await pool.end();
}
