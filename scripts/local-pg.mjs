import EmbeddedPostgres from 'embedded-postgres';
import { access, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export async function startLocalPg({ databaseDir = resolve('.pgdata'), port = 55432,
  user = 'study', password = 'study-local-only', persistent = true } = {}) {
  await mkdir(databaseDir, { recursive: true });
  let initialised = true;
  try { await access(join(databaseDir, 'PG_VERSION')); }
  catch { initialised = false; }
  const pg = new EmbeddedPostgres({ databaseDir, user, password, port, persistent,
    onLog: () => {}, initdbFlags: ['--no-sync'] });
  if (!initialised) await pg.initialise();
  await pg.start();
  return {
    pg,
    url: `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@127.0.0.1:${port}/postgres`,
    async stop() { await pg.stop(); }
  };
}
