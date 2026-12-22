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
    if (p.cleared < end && (!p.refunded || p.refunded >= end)) paid.add(college);
  }
  assert(presented.size <= 5);
  return { presented, paid };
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
  const { presented, paid } = sales(data, end);
  let decision;
  if (!data.evidenceReady) decision = 'EVIDENCE_REQUIRED';
  else if (!closed) decision = data.approvedOffer ? 'IN_PROGRESS' : 'PREPARE_PILOT';
  else if (presented.size < 5) decision = 'INCOMPLETE_ACCESS';
  else if (paid.size === 0) decision = 'PARK';
  else decision = paid.size === 1 ? 'RETEST' : 'REVIEW_ANNUAL';

  return {
    decision, production: 'HOLD', startDate, deadlineExclusive: `${end}T00:00:00+05:30`,
    progress: { presentations: presented.size, paidPilots: paid.size,
      assessedClasses: 0, successfulClasses: 0, signedAnnualOrders: 0 }
  };
}
