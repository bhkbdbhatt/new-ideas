import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Pool, types } = pg;
// Keep DATE columns as YYYY-MM-DD strings instead of timezone-shifted Date objects.
types.setTypeParser(1082, value => value);
types.setTypeParser(20, value => Number(value));

export function openPool(connectionString) {
  if (!connectionString) throw new Error('DATABASE_URL is required.');
  return new Pool({ connectionString, max: 8, idleTimeoutMillis: 30000 });
}

export async function migrate(pool) {
  const dir = fileURLToPath(new URL('./db/migrations/', import.meta.url));
  const files = (await readdir(dir)).filter(f => /^\d+-.*\.sql$/.test(f)).sort();
  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    for (const file of files) {
      const existing = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [file]);
      if (existing.rowCount) continue;
      const sql = await readFile(new URL(`./db/migrations/${file}`, import.meta.url), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }
  } finally {
    client.release();
  }
}

export async function transaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
