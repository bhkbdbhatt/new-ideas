import { summarize } from './study.mjs';

export function istToday(now = new Date()) {
  return new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
}

export function addDays(isoDate, days) {
  return new Date(Date.parse(isoDate) + days * 86400000).toISOString().slice(0, 10);
}

export async function loadSnapshot(pool, now = new Date()) {
  const { rows } = await pool.query('SELECT * FROM study WHERE id = 1');
  const study = rows[0];
  if (!study.founder_approved_at || !study.start_date) return null;
  const today = istToday(now);
  const end = addDays(study.start_date, 30);
  const reviewed = study.reviewed ?? today;
  if (today >= end && reviewed < end)
    throw new Error('Set the evidence review date to day 30 or later before reading the final decision.');
  if (study.approved_offer && !study.evidence_ready)
    throw new Error('Approved offer requires verified syllabus outcome and documented gap.');

  const [offers, classes, orders] = await Promise.all([
    pool.query(`SELECT o.college, o.version, o.verified, o.presented,
                       p.receipt, p.cleared, p.rupees, p.refunded
                  FROM offers o LEFT JOIN payments p ON p.offer_id = o.id
                 WHERE o.verified ORDER BY o.presented, o.id`),
    pool.query('SELECT college, attendance, correct, incorrect, assisted, incomplete FROM classes ORDER BY id'),
    pool.query('SELECT college, signed, rupees FROM orders ORDER BY id')
  ]);
  const review = study.review_resolved === null ? undefined : {
    resolved: study.review_resolved,
    credibleVolume: study.review_credible_volume,
    costsRupees: study.review_costs_rupees
  };
  return {
    startDate: study.start_date, reviewed, evidenceReady: study.evidence_ready,
    approvedOffer: study.approved_offer,
    offers: offers.rows.map(r => ({
      college: r.college, version: r.version, verified: true, presented: r.presented,
      ...(r.receipt && {
        payment: {
          receipt: r.receipt, cleared: r.cleared, rupees: r.rupees,
          ...(r.refunded && { refunded: r.refunded })
        }
      })
    })),
    classes: classes.rows,
    orders: orders.rows,
    ...(review && { review })
  };
}

export async function loadGoal(pool, now = new Date()) {
  return summarize(await loadSnapshot(pool, now), now);
}
