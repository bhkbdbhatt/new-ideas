import { SPECS, COLLECTION_NAMES } from './schema-defs.mjs';
import { fields, patchFields, ValidationError, ForbiddenError } from './validate.mjs';
import { loadGoal, istToday } from './snapshot.mjs';
import { isFounder } from './auth.mjs';

const camel = key => key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
const snake = key => key.replace(/[A-Z]/g, c => `_${c.toLowerCase()}`);

function mapRow(row, def) {
  const out = {};
  for (const [prop, col] of Object.entries(def.columns)) {
    if (col in row) out[prop] = row[col];
  }
  return out;
}

export async function audit(client, actor, action, entityType, entityId) {
  await client.query(
    'INSERT INTO audit_log (actor_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4)',
    [actor.displayName ?? actor.username, action, entityType, String(entityId)]);
}

export async function listCollection(pool, name) {
  const def = SPECS[name];
  if (!def) throw new ValidationError('Unknown collection.');
  const { rows } = await pool.query(`SELECT * FROM ${def.table} ORDER BY 1`);
  return rows.map(row => mapRow(row, def));
}

async function studyRow(client) {
  return (await client.query('SELECT * FROM study WHERE id = 1')).rows[0];
}

async function checkBusiness(client, name, rec, current, actor) {
  const today = istToday();
  const study = await studyRow(client);
  const reviewed = study.reviewed;
  const requireReviewed = (date, label) => {
    if (reviewed && date > reviewed)
      throw new ValidationError(`${label} is after the evidence review date (${reviewed}). Ask the founder to update it first.`);
    if (date > today) throw new ValidationError(`${label} cannot be in the future.`);
  };
  const exists = async (table, value) =>
    (await client.query(`SELECT 1 FROM ${table} WHERE id = $1`, [value])).rowCount > 0;
  const paidCollege = async college =>
    (await client.query('SELECT 1 FROM payments WHERE college = $1', [college])).rowCount > 0;

  if (name === 'buyers' && rec.status === 'confirmed' && !rec.evidenceDate)
    throw new ValidationError('A confirmed buyer needs a dated qualification response.');
  if (name === 'sources' && rec.url && !/^https?:\/\/\S+$/.test(rec.url))
    throw new ValidationError('Source URL must start with http:// or https://.');
  if (name === 'interviews') {
    if (!await exists('buyers', rec.college)) throw new ValidationError('Unknown buyer.');
    requireReviewed(rec.interviewDate, 'Interview date');
  }
  if (name === 'offer-versions') {
    if (rec.approvedAt && !isFounder(actor))
      throw new ForbiddenError('Only the founder can approve an offer version.');
    if (rec.approvedAt && study.reviewed && rec.approvedAt > study.reviewed)
      throw new ValidationError('Approval date is after the evidence review date.');
  }
  if (name === 'offers') {
    if (!await exists('buyers', rec.college)) throw new ValidationError('Unknown buyer.');
    if (!await exists('offer_versions', rec.version)) throw new ValidationError('Unknown offer version.');
    const buyer = (await client.query('SELECT * FROM buyers WHERE id = $1', [rec.college])).rows[0];
    if (buyer.status !== 'confirmed') throw new ValidationError('Only confirmed qualified buyers can receive offers.');
    requireReviewed(rec.presented, 'Presentation date');
    if (rec.verified) {
      if (study.approved_offer !== rec.version)
        throw new ValidationError('Verified presentations must use the founder-approved offer version.');
      if (!rec.writtenTermsSent || !rec.meetingEvidenceRef)
        throw new ValidationError('Verified presentations need written terms and a dated meeting reference.');
      if (study.start_date && rec.presented < study.start_date)
        throw new ValidationError('Presentation date is before the study start date.');
      const dupe = await client.query(
        `SELECT 1 FROM offers WHERE verified AND college = $1 AND id <> $2`,
        [rec.college, current?.id ?? '']);
      if (dupe.rowCount) throw new ValidationError('This college already has a verified presentation.');
      const count = await client.query(
        `SELECT count(DISTINCT college) AS n FROM offers WHERE verified AND id <> $1`,
        [current?.id ?? '']);
      if (Number(count.rows[0].n) >= 5)
        throw new ValidationError('The study records at most five qualified presentations.');
    }
  }
  if (name === 'payments') {
    const offer = (await client.query('SELECT * FROM offers WHERE id = $1', [rec.offerId])).rows[0];
    if (!offer) throw new ValidationError('Unknown presentation.');
    if (offer.college !== rec.college || !offer.verified)
      throw new ValidationError('Payment must match a verified presentation for the same college.');
    if (rec.cleared < offer.presented)
      throw new ValidationError('Payment cannot clear before the presentation date.');
    requireReviewed(rec.cleared, 'Cleared date');
    if (rec.refunded) requireReviewed(rec.refunded, 'Refund date');
  }
  if (name === 'classes') {
    if (rec.correct + rec.incorrect + rec.assisted + rec.incomplete !== rec.attendance)
      throw new ValidationError('The four student outcomes must sum to attendance.');
    if (!await paidCollege(rec.college)) throw new ValidationError('Classes require a cleared paid pilot.');
    requireReviewed(rec.heldOn, 'Class date');
  }
  if (name === 'orders') {
    if (!await paidCollege(rec.college)) throw new ValidationError('Annual orders require a cleared paid pilot.');
    if (study.start_date && rec.signed < study.start_date)
      throw new ValidationError('Order date is before the study start date.');
    requireReviewed(rec.signed, 'Order date');
  }
  if (name === 'costs' && rec.college && !await exists('buyers', rec.college))
    throw new ValidationError('Unknown buyer on cost entry.');
}

function insertSql(def, values) {
  const cols = Object.keys(values);
  return {
    text: `INSERT INTO ${def.table} (${cols.map(c => `"${def.columns[c]}"`).join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    values: cols.map(c => values[c] ?? null)
  };
}

function updateSql(def, key, values) {
  const cols = Object.keys(values);
  const idCol = def.idColumn ?? 'id';
  return {
    text: `UPDATE ${def.table} SET ${cols.map((c, i) => `"${def.columns[c]}" = $${i + 1}`).join(', ')} WHERE "${idCol}" = $${cols.length + 1}`,
    values: [...cols.map(c => values[c] ?? null), key]
  };
}

export async function createRecord(pool, name, input, actor) {
  const def = SPECS[name];
  if (!def) throw new ValidationError('Unknown collection.');
  const data = fields(input, def.fields);
  if (name === 'costs') data.recordedBy = actor.displayName;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await checkBusiness(client, name, data, null, actor);
    await client.query(insertSql(def, data).text, insertSql(def, data).values);
    await audit(client, actor, 'create', def.table, data[def.idColumn ?? 'id']);
    await client.query('COMMIT');
    return mapRow((await pool.query(
      `SELECT * FROM ${def.table} WHERE "${def.idColumn ?? 'id'}" = $1`,
      [data[def.idColumn ?? 'id']])).rows[0], def);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateRecord(pool, name, key, input, actor) {
  const def = SPECS[name];
  if (!def) throw new ValidationError('Unknown collection.');
  const idCol = def.idColumn ?? 'id';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const currentRow = (await client.query(
      `SELECT * FROM ${def.table} WHERE "${idCol}" = $1`, [key])).rows[0];
    if (!currentRow) throw new ValidationError('Record not found.');
    const merged = patchFields(input, def.fields, mapRow(currentRow, def));
    if (name === 'costs') merged.recordedBy = actor.displayName;
    await checkBusiness(client, name, merged, mapRow(currentRow, def), actor);
    await client.query(updateSql(def, key, merged).text, updateSql(def, key, merged).values);
    await audit(client, actor, 'update', def.table, key);
    await client.query('COMMIT');
    return mapRow((await pool.query(`SELECT * FROM ${def.table} WHERE "${idCol}" = $1`, [key])).rows[0], def);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

const DELETABLE = new Set(['sources', 'buyers', 'interviews', 'offers', 'costs']);

export async function deleteRecord(pool, name, key, actor) {
  const def = SPECS[name];
  if (!def || !DELETABLE.has(name)) throw new ValidationError('This record cannot be deleted.');
  const idCol = def.idColumn ?? 'id';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`DELETE FROM ${def.table} WHERE "${idCol}" = $1`, [key]);
    if (!result.rowCount) throw new ValidationError('Record not found.');
    await audit(client, actor, 'delete', def.table, key);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23503') throw new ValidationError('Remove linked evidence before deleting this record.');
    throw error;
  } finally {
    client.release();
  }
}

const STUDY_SPEC = {
  founderApprovedAt: { type: 'date' },
  startDate: { type: 'date' },
  reviewed: { type: 'date' },
  evidenceReady: { type: 'bool' },
  approvedOffer: { type: 'id' },
  reviewResolved: { type: 'bool' },
  reviewCredibleVolume: { type: 'bool' },
  reviewCostsRupees: { type: 'int', max: 100000000 }
};
const STUDY_COLS = {
  founderApprovedAt: 'founder_approved_at', startDate: 'start_date', reviewed: 'reviewed',
  evidenceReady: 'evidence_ready', approvedOffer: 'approved_offer',
  reviewResolved: 'review_resolved', reviewCredibleVolume: 'review_credible_volume',
  reviewCostsRupees: 'review_costs_rupees'
};

export async function updateStudy(pool, input, actor) {
  const data = fields(input, STUDY_SPEC);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = (await client.query('SELECT * FROM study WHERE id = 1')).rows[0];
    const next = { ...current, ...Object.fromEntries(Object.entries(data).map(([k, v]) => [snake(k), v])) };
    const cols = Object.keys(data);
    if (cols.length) {
      await client.query(
        `UPDATE study SET ${cols.map((k, i) => `"${STUDY_COLS[k]}" = $${i + 1}`).join(', ')}, updated_at = now() WHERE id = 1`,
        cols.map(k => data[k] ?? null));
    }
    if ((next.approved_offer || next.review_resolved !== null) && !next.evidence_ready)
      throw new ValidationError('Verified syllabus outcome and gap are required before approval or review.');
    if (next.approved_offer) {
      const version = await client.query('SELECT * FROM offer_versions WHERE version = $1', [next.approved_offer]);
      if (!version.rows[0]?.approved_at)
        throw new ValidationError('The selected offer version has not been approved.');
    }
    if (next.reviewed && next.reviewed > istToday())
      throw new ValidationError('Evidence review date cannot be in the future.');
    if (next.reviewed && next.start_date && next.reviewed < next.start_date)
      throw new ValidationError('Evidence review date cannot precede the start date.');
    await audit(client, actor, 'update', 'study', 1);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  return getState(pool);
}

export async function getState(pool, now = new Date()) {
  const [study, ...collections] = await Promise.all([
    pool.query('SELECT * FROM study WHERE id = 1'),
    ...COLLECTION_NAMES.map(name => listCollection(pool, name))
  ]);
  const row = study.rows[0];
  const studyView = {
    founderApprovedAt: row.founder_approved_at, startDate: row.start_date, reviewed: row.reviewed,
    evidenceReady: row.evidence_ready, approvedOffer: row.approved_offer,
    reviewResolved: row.review_resolved, reviewCredibleVolume: row.review_credible_volume,
    reviewCostsRupees: row.review_costs_rupees
  };
  let goal = null, goalError = null;
  try { goal = await loadGoal(pool, now); }
  catch (error) { goalError = error.message; }
  const costs = collections[COLLECTION_NAMES.indexOf('costs')];
  const variableTotal = costs
    .filter(c => c.category !== 'production')
    .reduce((sum, c) => sum + c.rupees, 0);
  return {
    study: studyView,
    collections: Object.fromEntries(COLLECTION_NAMES.map((name, i) => [name, collections[i]])),
    goal, goalError, variableCostTotal: variableTotal, today: istToday(now)
  };
}
