import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { testDatabase, seedUsers, withHttp, resetDb, cleanupTestDatabase } from './test-db.mjs';

after(cleanupTestDatabase);
import { migrate } from './db.mjs';
import { istToday, addDays } from './snapshot.mjs';

async function seedStudy(pool, opts = {}) {
  const {
    presentations = 5, payments = 2, withClass = true, withOrder = true,
    review = { resolved: true, credibleVolume: true, costsRupees: 19000 }
  } = opts;
  const today = istToday();
  const start = addDays(today, -60);
  await pool.query(`INSERT INTO offer_versions (version, lesson_ready, offline_ready,
    rehearsal_minutes, pass_target_pct, terms, approved_at, approved_by)
    VALUES ('A', TRUE, TRUE, 20, 80, 'Terms', $1, 'Founder')`, [start]);
  await pool.query(`UPDATE study SET founder_approved_at=$1, start_date=$1, reviewed=$2,
    evidence_ready=TRUE, approved_offer='A', review_resolved=$3,
    review_credible_volume=$4, review_costs_rupees=$5 WHERE id=1`,
    [start, today, review.resolved, review.credibleVolume, review.costsRupees]);
  for (let i = 1; i <= 5; i++) {
    const college = `C${i}`;
    await pool.query(`INSERT INTO buyers (id, institution_ref, level1_teaching, gujarati_cohort,
      authority_25000, status, evidence_date) VALUES ($1, $1, TRUE, TRUE, TRUE, 'confirmed', $2)`,
      [college, start]);
    if (i <= presentations) {
      const offerId = `O${i}`;
      await pool.query(`INSERT INTO offers (id, college, version, presented, meeting_evidence_ref,
        written_terms_sent, verified) VALUES ($1, $2, 'A', $3, $1, TRUE, TRUE)`,
        [offerId, college, addDays(start, 5)]);
      if (i <= payments) {
        await pool.query(`INSERT INTO payments (id, college, offer_id, receipt, cleared, rupees)
          VALUES ($1, $2, $3, $4, $5, 2500)`,
          [`P${i}`, college, offerId, `R${i}`, addDays(start, 10)]);
      }
    }
  }
  if (withClass && payments > 0) {
    await pool.query(`INSERT INTO classes (id, college, held_on, attendance, correct, incorrect,
      assisted, incomplete, confirmed_with_lecturer) VALUES ('K1', 'C1', $1, 20, 16, 1, 2, 1, TRUE)`,
      [addDays(start, 20)]);
  }
  if (withOrder && payments > 0) {
    await pool.query(`INSERT INTO orders (id, college, signed, rupees, signatory_role)
      VALUES ('D1', 'C1', $1, 25000, 'Principal')`, [addDays(start, 25)]);
  }
}

test('migrations are idempotent and constraints protect evidence integrity', async t => {
  const pool = await testDatabase();
  await migrate(pool);
  await assert.rejects(() => pool.query(`INSERT INTO buyers (id, institution_ref, status)
    VALUES ('C1', 'C1', 'confirmed')`), /check constraint/);
  await assert.rejects(() => pool.query(`INSERT INTO offer_versions (version, approved_at)
    VALUES ('A', CURRENT_DATE)`), /check constraint/);
  await seedStudy(pool, { payments: 1 });
  await assert.rejects(() => pool.query(`INSERT INTO payments (id, college, offer_id, receipt, cleared, rupees)
    VALUES ('P9', 'C2', 'O2', 'R1', CURRENT_DATE, 2500)`), /unique constraint/);
  await assert.rejects(() => pool.query(`INSERT INTO classes (id, college, held_on, attendance,
    correct, incorrect, assisted, incomplete) VALUES ('K9', 'C1', CURRENT_DATE, 20, 10, 1, 1, 1)`),
    /check constraint/);
});

test('database-backed goal respects the annual order and economics gate', async t => {
  const pool = await testDatabase();
  await seedUsers(pool);
  await seedStudy(pool);
  const { call, token, login } = await withHttp(t, pool);
  const res = await call('/goal', { bearer: token });
  assert.equal(res.status, 200);
  assert.equal(res.json.decision, 'REVIEW_ANNUAL');
  assert.equal(res.json.production, 'FOUNDER_REVIEW');
  assert.deepEqual(res.json.progress, {
    presentations: 5, paidPilots: 2, assessedClasses: 1, successfulClasses: 1, signedAnnualOrders: 1
  });

  await pool.query('UPDATE study SET review_costs_rupees = 50000 WHERE id = 1');
  assert.equal((await call('/goal', { bearer: token })).json.production, 'HOLD');
  await pool.query('UPDATE study SET review_costs_rupees = 19000, review_resolved = FALSE WHERE id = 1');
  assert.equal((await call('/goal', { bearer: token })).json.production, 'HOLD');

  const founder = await login('founder');
  const state = await call('/api/state', { cookie: founder.cookie });
  assert.equal(state.status, 200);
  assert.equal(state.json.goal.decision, 'REVIEW_ANNUAL');
  assert.equal(state.json.collections.offers.length, 5);
  assert.equal(state.json.variableCostTotal, 0);
});

test('sales cutoff decisions follow the plan from database records', async t => {
  const pool = await testDatabase();
  const { call, token } = await withHttp(t, pool);

  await seedStudy(pool, { presentations: 4, payments: 2 });
  let res = await call('/goal', { bearer: token });
  assert.equal(res.json.decision, 'INCOMPLETE_ACCESS');
  assert.equal(res.json.production, 'HOLD');

  await resetDb(pool);
  await seedStudy(pool, { presentations: 5, payments: 0, withClass: false, withOrder: false });
  assert.equal((await call('/goal', { bearer: token })).json.decision, 'PARK');

  await resetDb(pool);
  await seedStudy(pool, { presentations: 5, payments: 1, withClass: false, withOrder: false });
  assert.equal((await call('/goal', { bearer: token })).json.decision, 'RETEST');

  await resetDb(pool);
  await seedStudy(pool, { withOrder: false });
  res = await call('/goal', { bearer: token });
  assert.equal(res.json.decision, 'REVIEW_ANNUAL');
  assert.equal(res.json.progress.signedAnnualOrders, 0);
  assert.equal(res.json.production, 'HOLD');
});

test('unreconciled close data returns 503 without exposing private records', async t => {
  const pool = await testDatabase();
  await seedStudy(pool);
  const today = istToday();
  await pool.query('UPDATE study SET reviewed = $1', [addDays(today, -31)]);
  const { call, token } = await withHttp(t, pool);
  const res = await call('/goal', { bearer: token });
  assert.equal(res.status, 503);
  assert.equal(res.json.error.code, 'EVIDENCE_UNAVAILABLE');
  assert.doesNotMatch(JSON.stringify(res.json), /C1|R1|2500/);
  await pool.query('UPDATE study SET reviewed = $1', [today]);
  assert.equal((await call('/goal', { bearer: token })).status, 200);
});
