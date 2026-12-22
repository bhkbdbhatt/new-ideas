import { el, heading, paragraph, tag, button, content, announce } from './dom.js';

const DECISIONS = {
  AWAITING_APPROVAL: ['Awaiting approval', 'Agree the start date, day-30 deadline, thresholds and time budget before collecting evidence.'],
  EVIDENCE_REQUIRED: ['Evidence required', 'Verify the official syllabus and record a classroom gap. Hold lesson production.'],
  PREPARE_PILOT: ['Preparing the pilot', 'Finish the timed lesson, offline fallback and written offer before presenting.'],
  IN_PROGRESS: ['Sales in progress', 'Present the same terms to qualified buyers and record dated evidence.'],
  INCOMPLETE_ACCESS: ['Incomplete buyer access', 'Fewer than five qualified buyers saw the offer. Record the access problem; sales results do not support a verdict.'],
  PARK: ['Park this offer', 'Five presentations produced no paid pilot. Stop selling this offer.'],
  RETEST: ['Retest one assumption', 'One paid pilot. Revise one assumption and propose another test.'],
  REVIEW_ANNUAL: ['Review annual demand', 'Two or more paid pilots. Review classroom results and ask for written annual orders.']
};

const PRODUCTION = {
  HOLD: ['Production on hold', 'Do not record the full course or build a platform.'],
  FOUNDER_REVIEW: ['Founder review', 'Conditions met for review. The founder still decides whether to fund production.']
};

function taskItem(name, hint, status, variant) {
  const row = el('li', 'task-item');
  const label = el('div', 'task-name', name);
  label.append(el('span', 'task-hint', hint));
  const state = el('div', 'task-status');
  state.append(tag(status, variant));
  row.append(label, state);
  return row;
}

function summaryRow(key, value) {
  const row = el('div', 'summary-row');
  row.append(el('span', 'summary-key', key), el('span', null, value));
  return row;
}

function progressList(p) {
  const list = el('ul', 'task-list');
  list.append(taskItem('Qualified presentations', 'Five distinct buyers with dated meeting evidence',
    `${p.presentations} of 5`, p.presentations >= 5 ? 'green' : 'blue'));
  list.append(taskItem('Paid pilots', 'Cleared ₹2,500 institutional payments',
    p.paidPilots >= 2 ? `${p.paidPilots} paid` : 'Not yet started', p.paidPilots >= 2 ? 'green' : 'grey'));
  list.append(taskItem('Classes assessed', 'Paid sessions with reconciled attendance',
    p.assessedClasses > 0 ? `${p.assessedClasses} assessed` : 'Not yet started', p.assessedClasses > 0 ? 'blue' : 'grey'));
  list.append(taskItem('Classes meeting target', 'At least 80% independent correct passes',
    p.successfulClasses > 0 ? `${p.successfulClasses} met` : 'Not yet started', p.successfulClasses > 0 ? 'green' : 'grey'));
  list.append(taskItem('Signed annual orders', 'Written ₹25,000 commitments',
    p.signedAnnualOrders > 0 ? `${p.signedAnnualOrders} signed` : 'Not yet started', p.signedAnnualOrders > 0 ? 'green' : 'grey'));
  return list;
}

export function renderGoal(data, reload) {
  content.replaceChildren();
  const [label, action] = DECISIONS[data.decision] || ['Unknown decision', 'Check the API contract.'];
  const [prodLabel, prodAction] = PRODUCTION[data.production] || ['Unknown', 'Check the API contract.'];
  const reviewVariant = data.production === 'FOUNDER_REVIEW' ? 'green' : 'grey';

  content.append(heading(2, 'Decision'));
  const panel = el('div', 'panel');
  const decisionHeading = el('div', 'decision-heading');
  decisionHeading.append(heading(3, label), tag(data.decision, 'blue'));
  panel.append(decisionHeading, paragraph(action), el('p', 'small', `API decision: ${data.decision}`));
  content.append(panel);

  const group = el('div', 'button-group');
  group.append(button('Refresh summary', reload, true));
  content.append(group);

  content.append(heading(2, 'Progress'));
  const dates = el('div', 'summary-list');
  dates.append(summaryRow('Start date', data.startDate || 'Not set'));
  dates.append(summaryRow('Sales close (India time)', data.deadlineExclusive
    ? data.deadlineExclusive.replace('T', ' ').replace('+05:30', ' IST') : 'Not set'));
  content.append(dates);
  content.append(data.progress ? progressList(data.progress) : paragraph('No study evidence recorded yet.', 'small'));

  content.append(heading(2, 'Production'));
  const prodPanel = el('div', 'panel');
  const prodHeading = el('div', 'decision-heading');
  prodHeading.append(heading(3, prodLabel), tag(data.production, reviewVariant));
  prodPanel.append(prodHeading, paragraph(prodAction));
  content.append(prodPanel);

  content.append(heading(2, 'Evidence'));
  content.append(paragraph('Counts exclude pending, duplicate or refunded payments. College names, receipts and individual marks stay in private storage. A missing required input is never treated as zero.', 'small'));
  announce(`${label}. ${prodLabel}.`);
}

export function renderUnavailable(message, reload) {
  content.replaceChildren();
  const group = el('div', 'button-group');
  const retry = button('Try again', reload, true);
  retry.id = 'retry';
  group.append(retry);
  content.append(heading(2, 'Study summary unavailable'));
  content.append(paragraph('Required evidence is missing or inconsistent. Check the private snapshot, then try again.'));
  content.append(group);
  announce(message);
}
