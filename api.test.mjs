import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { testDatabase, seedUsers, withHttp, PASSWORDS, cleanupTestDatabase } from './test-db.mjs';
import { istToday } from './snapshot.mjs';

after(cleanupTestDatabase);

test('role sessions protect writes, CSRF and session revocation', async t => {
  const pool = await testDatabase();
  await seedUsers(pool);
  const { call, login, token } = await withHttp(t, pool);
  const bad = await call('/login', { method: 'POST', body: { username: 'founder', password: 'wrong' } });
  assert.equal(bad.status, 401);
  const founder = await login('founder');
  assert.match(founder.headers.get('set-cookie'),
    /^goal_session=[a-f0-9]{64}; HttpOnly; SameSite=Strict; Path=\/; Max-Age=3600$/);
  assert.equal((await call('/api/me', { cookie: founder.cookie })).json.role, 'founder');
  const viewer = await login('viewer');
  const reviewer = await login('reviewer');

  assert.equal((await call('/api/state', { cookie: viewer.cookie })).status, 200);
  const source = { id: 'S1', issuingBody: 'Board', issuedOn: istToday() };
  assert.equal((await call('/api/sources', { method: 'POST', cookie: viewer.cookie, body: source })).status, 403);
  assert.equal((await call('/api/study', { method: 'PATCH', cookie: reviewer.cookie, body: { evidenceReady: true } })).status, 403);
  assert.equal((await call('/api/sources', { method: 'POST', cookie: reviewer.cookie, body: source, origin: null })).status, 403);
  assert.equal((await call('/api/sources', { method: 'POST', cookie: reviewer.cookie, body: source })).status, 201);
  assert.equal((await call('/api/sources', { method: 'POST', bearer: token, body: { ...source, id: 'S2' } })).status, 403);
  assert.equal((await call('/api/state', { bearer: token })).status, 200);
  assert.equal((await call('/api/study', { method: 'PATCH', cookie: founder.cookie,
    body: { founderApprovedAt: istToday(), startDate: istToday(), reviewed: istToday() } })).status, 200);

  assert.equal((await call('/session', { method: 'DELETE', cookie: reviewer.cookie })).status, 200);
  assert.equal((await call('/api/state', { cookie: reviewer.cookie })).status, 401);
  assert.equal((await call('/api/me', { cookie: viewer.cookie })).status, 200);
});

test('evidence writes enforce plan invariants and record an audit trail', async t => {
  const pool = await testDatabase();
  await seedUsers(pool);
  const { call, login } = await withHttp(t, pool);
  const founder = await login('founder');
  const reviewer = await login('reviewer');
  const today = istToday();
  const post = (collection, body) => call(`/api/${collection}`, { method: 'POST', cookie: reviewer.cookie, body });

  await call('/api/study', { method: 'PATCH', cookie: founder.cookie,
    body: { founderApprovedAt: today, startDate: today, reviewed: today, evidenceReady: true } });
  assert.equal((await post('offer-versions', { version: 'B', lessonReady: true, offlineReady: true,
    rehearsalMinutes: 20, passTargetPct: 80, terms: 'Draft terms' })).status, 201);
  assert.equal((await post('offer-versions', { version: 'A', lessonReady: true, offlineReady: true,
    rehearsalMinutes: 20, passTargetPct: 80, terms: 'Approved terms', approvedAt: today })).status, 403);
  assert.equal((await call('/api/offer-versions/A', { method: 'PATCH', cookie: founder.cookie,
    body: { approvedAt: today, approvedBy: 'Founder' } })).status, 200);
  await call('/api/study', { method: 'PATCH', cookie: founder.cookie, body: { approvedOffer: 'A' } });

  await post('buyers', { id: 'C1', institutionRef: 'College 1', status: 'confirmed',
    level1Teaching: true, gujaratiCohort: true, authority25000: true, evidenceDate: today });
  assert.equal((await post('offers', { id: 'O1', college: 'C1', version: 'B', presented: today,
    writtenTermsSent: true, meetingEvidenceRef: 'M1', verified: true })).status, 400);
  assert.equal((await post('offers', { id: 'O1', college: 'C1', version: 'A', presented: today,
    writtenTermsSent: true, meetingEvidenceRef: 'M1', verified: true })).status, 201);
  assert.equal((await post('payments', { id: 'P1', college: 'C1', offerId: 'O1', receipt: 'R1',
    cleared: today, rupees: 2500 })).status, 201);
  assert.equal((await post('payments', { id: 'P2', college: 'C1', offerId: 'O1', receipt: 'R1',
    cleared: today, rupees: 2500 })).status, 400);
  assert.equal((await post('classes', { id: 'K1', college: 'C1', heldOn: today, attendance: 20,
    correct: 10, incorrect: 1, assisted: 1, incomplete: 1, confirmedWithLecturer: true })).status, 400);
  assert.equal((await post('classes', { id: 'K1', college: 'C1', heldOn: today, attendance: 20,
    correct: 16, incorrect: 1, assisted: 2, incomplete: 1, confirmedWithLecturer: true })).status, 201);
  assert.equal((await call('/api/buyers/C1', { method: 'DELETE', cookie: reviewer.cookie })).status, 400);

  const audit = await call('/api/audit', { cookie: founder.cookie });
  assert.equal(audit.status, 200);
  assert.ok(audit.json.some(e => e.entityType === 'payments' && e.action === 'create'));
  assert.equal((await call('/api/audit', { cookie: reviewer.cookie })).status, 403);
});

test('repeated failed logins are rate limited', async t => {
  const pool = await testDatabase();
  await seedUsers(pool);
  const { call } = await withHttp(t, pool);
  for (let i = 0; i < 10; i++) {
    assert.equal((await call('/login', { method: 'POST',
      body: { username: 'founder', password: 'wrong' } })).status, 401);
  }
  assert.equal((await call('/login', { method: 'POST',
    body: { username: 'founder', password: PASSWORDS.founder } })).status, 429);
});

test('founder manages local role accounts and protects the last founder', async t => {
  const pool = await testDatabase();
  await seedUsers(pool);
  const { call, login } = await withHttp(t, pool);
  const founder = await login('founder');
  const users = await call('/api/users', { cookie: founder.cookie });
  assert.equal(users.status, 200);
  assert.equal(users.json.length, 3);
  const created = await call('/api/users', { method: 'POST', cookie: founder.cookie,
    body: { username: 'auditor', displayName: 'Auditor', role: 'viewer', password: 'Auditor-Password-12345' } });
  assert.equal(created.status, 201);
  assert.equal((await login('auditor', 'Auditor-Password-12345')).status, 200);
  assert.equal((await call(`/api/users/${created.json.id}`, { method: 'PATCH', cookie: founder.cookie,
    body: { password: 'Changed-Password-12345' } })).status, 200);
  assert.equal((await login('auditor', 'Auditor-Password-12345')).status, 401);
  assert.equal((await login('auditor', 'Changed-Password-12345')).status, 200);
  assert.equal((await call('/api/users/usr_founder', { method: 'PATCH', cookie: founder.cookie,
    body: { active: false } })).status, 400);
});
