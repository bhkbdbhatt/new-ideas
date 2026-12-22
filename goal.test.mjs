import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from './server.mjs';
import { summarize } from './study.mjs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const token = randomBytes(32).toString('hex');
const denied = randomBytes(32).toString('hex');

async function study(t) {
  const dir = await mkdtemp(join(tmpdir(), 'study-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'snapshot.json');
  const get = await start(t, path);
  return async data => {
    if (data) await writeFile(path, JSON.stringify(data));
    const response = await get();
    return [response.status, await response.json()];
  };
}

function snapshot(n, paid) {
  const offers = Array.from({ length: n }, (_, i) => ({
    college: `private${i}`, verified: true, version: 'A', presented: '2025-01-15',
    ...(i < paid && { payment: { receipt: `r${i}`, cleared: '2025-01-20', rupees: 2500 } })
  }));
  return { startDate: '2025-01-01', reviewed: '2025-02-01', evidenceReady: true,
    approvedOffer: 'A', offers, classes: [], orders: [] };
}

test('approval stages, day 30 and stale close data', () => {
  const data = { ...snapshot(0,0), reviewed: '2025-01-30' };
  const now = new Date('2025-01-30T18:29:59Z');
  assert.equal(summarize(data, now).decision, 'IN_PROGRESS');
  data.approvedOffer = null;
  assert.equal(summarize(data, now).decision, 'PREPARE_PILOT');
  data.evidenceReady = false;
  assert.equal(summarize(data, now).decision, 'EVIDENCE_REQUIRED');
  assert.throws(() => summarize(data, new Date('2025-01-30T18:30:00Z')));
});

test('class totals, signed orders and economics gate founder review', async t => {
  const read = await study(t);
  const data = snapshot(5,2);
  const lesson = {college:'private0', attendance:20, correct:16, incorrect:1, assisted:2, incomplete:1};
  data.classes = [lesson, {...lesson, college:'private1', correct:15, incorrect:2}];
  data.orders = [{ college:'private0', signed:'2025-02-01', rupees:25000 }];
  data.review = { resolved:true, credibleVolume:true, costsRupees:24999 };
  const [status, body] = await read(data);
  assert.equal(status, 200);
  assert.equal(body.progress.successfulClasses, 1);
  assert.equal(body.production, 'FOUNDER_REVIEW');
  data.review.costsRupees++;
  assert.equal((await read(data))[1].production, 'HOLD');
  lesson.attendance++;
  assert.equal((await read(data))[0], 503);
});

test('sales at close distinguish access, rejection, retest and annual review', async t => {
  const read = await study(t);
  assert.equal((await read())[0], 503);
  for (const [n, paid, decision] of [[4,2,'INCOMPLETE_ACCESS'], [5,0,'PARK'],
    [5,1,'RETEST'], [5,2,'REVIEW_ANNUAL']]) {
    const data = snapshot(n, paid);
    data.offers.push(data.offers[0]);
    const [status, result] = await read(data);
    assert.equal(status, 200);
    assert.equal(result.decision, decision);
    assert.equal(result.deadlineExclusive, '2025-01-31T00:00:00+05:30');
    assert.equal(result.progress.paidPilots, paid);
    assert.equal(result.production, 'HOLD');
    assert.ok(!JSON.stringify(result).includes('private'));
  }
  const data = snapshot(5,2);
  data.offers[1].payment.cleared = '2025-01-31';
  assert.equal((await read(data))[1].decision, 'RETEST');
  data.offers[1].payment.receipt = 'r0';
  assert.equal((await read(data))[0], 503);
});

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
