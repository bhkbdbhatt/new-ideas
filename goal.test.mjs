import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from './server.mjs';

const token = randomBytes(32).toString('hex');
const denied = randomBytes(32).toString('hex');

async function start(t, path) {
  const server = createServer({ token, denied, path });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  return (suffix = '', credential = token, extra = {}) =>
    fetch(`http://127.0.0.1:${server.address().port}/goal${suffix}`, {
      headers: { ...(credential && { Authorization: `Bearer ${credential}` }), ...extra }
    });
}

test('private GET requires a configured reader and rejects request inputs', async t => {
  assert.throws(() => createServer({}));
  const get = await start(t);
  for (const [request, status, code] of [
    [() => get('', null), 401, 'UNAUTHENTICATED'],
    [() => get('', 'invalid'), 401, 'UNAUTHENTICATED'],
    [() => get('', denied), 403, 'FORBIDDEN'],
    [() => get('?id=1'), 400, 'INVALID_REQUEST']
  ]) {
    const res = await request();
    assert.equal(res.status, status);
    assert.equal(res.headers.get('cache-control'), 'private, no-store');
    if (status === 401) assert.equal(res.headers.get('www-authenticate'), 'Bearer');
    assert.equal((await res.json()).error.code, code);
  }
  const res = await get();
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await res.json(), {
    decision: 'AWAITING_APPROVAL', production: 'HOLD',
    startDate: null, deadlineExclusive: null, progress: null
  });
});
