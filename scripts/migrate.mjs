import { openPool, migrate } from '../db.mjs';

const pool = openPool(process.env.DATABASE_URL);
try {
  await migrate(pool);
  console.log('Migrations applied.');
} finally {
  await pool.end();
}
