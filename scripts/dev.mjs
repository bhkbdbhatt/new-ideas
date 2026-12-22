import { randomBytes } from 'node:crypto';
import { startLocalPg } from './local-pg.mjs';
import { openPool, migrate } from '../db.mjs';
import { createServer } from '../server.mjs';

let local = null;
let url = process.env.DATABASE_URL;
if (!url) {
  local = await startLocalPg();
  url = local.url;
  console.log(`Local PostgreSQL started at ${url}`);
}
const pool = openPool(url);
await migrate(pool);
const token = process.env.GOAL_TOKEN || randomBytes(32).toString('hex');
const server = createServer({ token, denied: process.env.GOAL_DENIED_TOKEN, pool });
await new Promise(resolve => server.listen(8787, '127.0.0.1', resolve));
console.log(`Validation workbench: http://127.0.0.1:8787/`);
console.log(`Legacy GOAL_TOKEN (not shown again unless set in env): ${token}`);
console.log('Create role accounts with: DATABASE_URL=... npm run db:seed');

async function shutdown() {
  server.close();
  await pool.end();
  if (local) await local.stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
