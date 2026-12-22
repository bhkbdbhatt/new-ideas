import assert from 'node:assert/strict';

function date(value) {
  assert(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value));
  assert.equal(new Date(value).toISOString().slice(0, 10), value);
  return value;
}

function id(value) {
  assert(typeof value === 'string' && /^[\w-]{1,64}$/.test(value));
  return value;
}

function sales(data, end) {
  const presented = new Set(), paid = new Set(), receipts = new Map();
  const deliveredOrDue = new Set();
  assert(Array.isArray(data.offers));
  for (const offer of data.offers) {
    const college = id(offer.college);
    assert(offer.verified === true && id(offer.version) === data.approvedOffer);
    assert(date(offer.presented) >= data.startDate && offer.presented <= data.reviewed);
    if (offer.presented < end) presented.add(college);
    const p = offer.payment;
    if (p === undefined) continue;
    assert(p.rupees === 2500 && date(p.cleared) >= offer.presented && p.cleared <= data.reviewed);
    if (p.refunded !== undefined)
      assert(date(p.refunded) >= p.cleared && p.refunded <= data.reviewed);
    const record = [college, p.cleared, p.refunded];
    if (receipts.has(id(p.receipt))) assert.deepEqual(receipts.get(p.receipt), record);
    receipts.set(p.receipt, record);
    deliveredOrDue.add(college);
    if (p.cleared < end && (!p.refunded || p.refunded >= end)) paid.add(college);
  }
  assert(presented.size <= 5);
  return { presented, paid, deliveredOrDue };
}

function nonnegative(n) {
  return Number.isSafeInteger(n) && n >= 0;
}

function outcomes(data, deliveredOrDue) {
  assert(Array.isArray(data.classes) && Array.isArray(data.orders));
  const classes = new Set(), orders = new Set();
  let assessedClasses = 0, successfulClasses = 0;
  for (const row of data.classes) {
    const { college, attendance, correct, incorrect, assisted, incomplete } = row;
    assert(deliveredOrDue.has(college) && !classes.has(college));
    classes.add(college);
    assert([attendance, correct, incorrect, assisted, incomplete].every(nonnegative));
    assert.equal(correct + incorrect + assisted + incomplete, attendance);
    if (attendance === 0) continue;
    assessedClasses++;
    if (correct * 100 >= attendance * 80) successfulClasses++;
  }
  for (const order of data.orders) {
    assert(deliveredOrDue.has(order.college) && !orders.has(order.college));
    assert(date(order.signed) >= data.startDate && order.signed <= data.reviewed);
    assert.equal(order.rupees, 25000);
    orders.add(order.college);
  }
  return { assessedClasses, successfulClasses, signedAnnualOrders: orders.size };
}

function readyForReview(review, results) {
  if (review === undefined) return false;
  assert(typeof review.resolved === 'boolean' && typeof review.credibleVolume === 'boolean');
  assert(nonnegative(review.costsRupees));
  return review.resolved && review.credibleVolume && results.successfulClasses > 0 &&
    results.signedAnnualOrders * 25000 > review.costsRupees;
}

export function summarize(data, now = new Date()) {
  if (data === null) return {
    decision: 'AWAITING_APPROVAL', production: 'HOLD',
    startDate: null, deadlineExclusive: null, progress: null
  };
  const startDate = date(data.startDate);
  const today = new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
  const end = new Date(Date.parse(startDate) + 30 * 86400000).toISOString().slice(0, 10);
  const closed = today >= end;
  assert(date(data.reviewed) >= startDate && data.reviewed <= today);
  // A partial ledger cannot establish that nobody else paid by day 30.
  assert(!closed || data.reviewed >= end);
  assert(typeof data.evidenceReady === 'boolean');
  if (data.approvedOffer !== null) {
    assert(data.evidenceReady);
    id(data.approvedOffer);
  }
  const { presented, paid, deliveredOrDue } = sales(data, end);
  const results = outcomes(data, deliveredOrDue);
  const ready = readyForReview(data.review, results);
  let decision;
  if (!data.evidenceReady) decision = 'EVIDENCE_REQUIRED';
  else if (!closed) decision = data.approvedOffer ? 'IN_PROGRESS' : 'PREPARE_PILOT';
  else if (presented.size < 5) decision = 'INCOMPLETE_ACCESS';
  else if (paid.size === 0) decision = 'PARK';
  else decision = paid.size === 1 ? 'RETEST' : 'REVIEW_ANNUAL';

  return {
    decision, startDate, deadlineExclusive: `${end}T00:00:00+05:30`,
    production: decision === 'REVIEW_ANNUAL' && ready ? 'FOUNDER_REVIEW' : 'HOLD',
    progress: { presentations: presented.size, paidPilots: paid.size, ...results }
  };
}
