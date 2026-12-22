import { el, heading, paragraph, button, tag, content } from './dom.js';
import { renderGoal } from './render.js';
import { buildForm, buildTable } from './controls.js';

const yesNo = v => v === true ? 'Yes' : v === false ? 'No' : '—';
const dash = v => v === null || v === undefined || v === '' ? '—' : String(v);

export function renderOverview(state, me, actions) {
  content.replaceChildren();
  if (state.goal) renderGoal(state.goal, actions.refresh);
  else {
    content.append(heading(2, 'Study summary unavailable'));
    content.append(paragraph(state.goalError || 'The study has not been approved yet.'));
    const group = el('div', 'button-group');
    group.append(button('Refresh summary', actions.refresh, true));
    content.append(group);
  }
  content.append(heading(2, 'Founder controls'));
  const facts = el('div', 'summary-list');
  const add = (k, v) => {
    const row = el('div', 'summary-row');
    row.append(el('span', 'summary-key', k), el('span', null, v));
    facts.append(row);
  };
  add('Start date', dash(state.study.startDate));
  add('Evidence review date', dash(state.study.reviewed));
  add('Verified syllabus outcome and gap', yesNo(state.study.evidenceReady));
  add('Approved offer version', dash(state.study.approvedOffer));
  add('Variable cost log total', `₹${Number(state.variableCostTotal).toLocaleString('en-IN')}`);
  content.append(facts);
  if (me.role === 'founder') {
    content.append(buildForm([
      { key: 'founderApprovedAt', label: 'Founder approval date', type: 'date' },
      { key: 'startDate', label: 'Study start date', type: 'date' },
      { key: 'reviewed', label: 'Evidence review date', type: 'date' },
      { key: 'evidenceReady', label: 'Syllabus outcome and gap verified', type: 'bool' },
      { key: 'approvedOffer', label: 'Approved offer version', type: 'text', max: 64 },
      { key: 'reviewResolved', label: 'All paid sessions resolved', type: 'bool' },
      { key: 'reviewCredibleVolume', label: 'Break-even volume credible', type: 'bool' },
      { key: 'reviewCostsRupees', label: 'First-year variable costs (₹)', type: 'int' }
    ], state.study, 'Update study approval and review', actions.updateStudy, actions.studyErrors));
  }
}

export function renderCollection(section, rows, me, actions, formState) {
  content.replaceChildren();
  content.append(heading(2, section.label));
  content.append(paragraph(section.help, 'small'));
  if (me.role !== 'viewer') {
    const group = el('div', 'button-group');
    if (formState?.mode === 'create' || formState?.mode === 'edit')
      group.append(button('Close form', actions.cancelForm, true));
    else group.append(button(`Add ${section.label.toLowerCase()}`, () => actions.openForm('create')));
    content.append(group);
  }
  if (formState && me.role !== 'viewer') {
    const specs = section.fields.filter(f => !f.founderOnly || me.role === 'founder');
    const headingText = formState.mode === 'edit' ? `Edit ${formState.key}` : `Add ${section.label.toLowerCase()}`;
    content.append(heading(3, headingText));
    const onSubmit = formState.mode === 'edit'
      ? values => actions.updateRecord(section, formState.key, values)
      : values => actions.createRecord(section, values);
    content.append(buildForm(specs, formState.initial, 'Save record', onSubmit, formState.errors));
  }
  const idKey = section.idKey || 'id';
  const canEdit = me.role !== 'viewer' && me.via === 'cookie';
  const deletable = section.deletable !== false;
  content.append(buildTable(`${section.label} (${rows.length})`, section.columns, rows,
    canEdit ? row => {
      const list = [{ label: 'Edit', onClick: () => actions.openForm('edit', row[idKey], row) }];
      if (deletable) list.push({ label: 'Delete', onClick: () => actions.deleteRecord(section, row[idKey]) });
      return list;
    } : null));
}

export function renderUsers(users, actions, formState) {
  content.replaceChildren();
  content.append(heading(2, 'Local role access'));
  content.append(paragraph('Founder approves the study and economics, reviewer records evidence, viewer reads only. Roles use local passwords and httpOnly sessions.', 'small'));
  if (formState?.mode === 'create') {
    content.append(heading(3, 'Add local user'));
    content.append(buildForm([
      { key: 'username', label: 'Username', type: 'text', required: true, hint: '3-32 lowercase letters, digits, . _ or -' },
      { key: 'displayName', label: 'Display name', type: 'text', required: true, max: 80 },
      { key: 'role', label: 'Role', type: 'enum', required: true, values: ['viewer', 'reviewer', 'founder'] },
      { key: 'password', label: 'Password', type: 'text', required: true, hint: 'At least 12 characters' }
    ], {}, 'Create user', actions.createUser, formState.errors));
  } else {
    const group = el('div', 'button-group');
    group.append(button('Add user', () => actions.openForm('create')));
    content.append(group);
  }
  content.append(buildTable(`Users (${users.length})`, [
    { label: 'Username', value: u => dash(u.username) },
    { label: 'Display name', value: u => dash(u.displayName) },
    { label: 'Role', value: u => dash(u.role) },
    { label: 'Active', value: u => yesNo(u.active) }
  ], users, row => [
    { label: 'Edit', onClick: () => actions.openUserForm(row) }
  ]));
  if (formState?.mode === 'edit') {
    content.append(heading(3, `Edit ${formState.key}`));
    content.append(buildForm([
      { key: 'displayName', label: 'Display name', type: 'text', required: true, max: 80 },
      { key: 'role', label: 'Role', type: 'enum', required: true, values: ['viewer', 'reviewer', 'founder'] },
      { key: 'active', label: 'Active', type: 'bool' },
      { key: 'password', label: 'New password (optional)', type: 'text', max: 256, hint: 'Leave blank to keep the current password' }
    ], formState.initial, 'Save user', values => actions.updateUser(formState.key, values), formState.errors));
  }
}

export function renderAudit(entries) {
  content.replaceChildren();
  content.append(heading(2, 'Audit log'));
  content.append(paragraph('Latest 100 recorded changes. Private receipt references stay in the evidence tables.', 'small'));
  content.append(buildTable(`Changes (${entries.length})`, [
    { label: 'When', value: e => dash(e.occurredAt) },
    { label: 'Actor', value: e => dash(e.actor) },
    { label: 'Action', value: e => dash(e.action) },
    { label: 'Record', value: e => `${dash(e.entityType)} / ${dash(e.entityId)}` }
  ], entries, null));
}
