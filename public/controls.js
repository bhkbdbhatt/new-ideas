import { el, button } from './dom.js';

function inputFor(spec, value, error) {
  const id = `field-${spec.key}`;
  let input;
  if (spec.type === 'bool') {
    input = el('input');
    input.type = 'checkbox';
    input.checked = value === true;
  } else if (spec.type === 'enum') {
    input = el('select');
    const blank = el('option', null, 'Choose…');
    blank.value = '';
    input.append(blank);
    for (const option of spec.values) {
      const node = el('option', null, option);
      node.value = option;
      if (value === option) node.selected = true;
      input.append(node);
    }
  } else if (spec.type === 'text' && (spec.max ?? 0) > 300) {
    input = el('textarea');
    input.rows = 3;
    input.value = value ?? '';
  } else {
    input = el('input');
    input.type = spec.type === 'date' ? 'date' : spec.type === 'int' ? 'number' : 'text';
    if (spec.type === 'int') { input.inputMode = 'numeric'; input.step = '1'; }
    input.value = value ?? '';
  }
  input.id = id;
  input.name = spec.key;
  if (spec.required) input.required = true;
  if (error) input.setAttribute('aria-invalid', 'true');
  const hints = [];
  if (spec.hint) {
    const hint = el('span', 'hint', spec.hint);
    hint.id = `${id}-hint`;
    hints.push(hint.id);
  }
  if (error) {
    const note = el('p', 'error-message', error);
    note.id = `${id}-error`;
    hints.push(note.id);
    input.setAttribute('aria-describedby', hints.join(' '));
    return { group: el('div', 'form-group form-group--error'), input, note };
  }
  if (hints.length) input.setAttribute('aria-describedby', hints.join(' '));
  return { group: el('div', 'form-group'), input };
}

export function buildForm(specs, initial = {}, submitLabel = 'Save', onSubmit = () => {}, errors = {}) {
  const form = el('form', 'record-form');
  form.noValidate = true;
  const grid = el('div', 'form-grid');
  for (const spec of specs) {
    const { group, input, note } = inputFor(spec, initial[spec.key], errors[spec.key]);
    const label = el('label', null, spec.label);
    label.htmlFor = input.id;
    if (spec.type !== 'bool') label.append(el('span', 'required-mark', spec.required ? ' (required)' : ''));
    group.prepend(label);
    if (spec.hint) group.append(el('span', 'hint', spec.hint));
    if (note) group.append(note);
    grid.append(group);
  }
  form.append(grid);
  const actions = el('div', 'button-group');
  const submit = el('button', 'button', submitLabel);
  submit.type = 'submit';
  actions.append(submit);
  form.append(actions);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    const values = {};
    for (const spec of specs) {
      const node = form.elements.namedItem(spec.key);
      if (spec.type === 'bool') values[spec.key] = node.checked;
      else if (spec.type === 'int') values[spec.key] = node.value === '' ? undefined : Number(node.value);
      else values[spec.key] = node.value === '' ? undefined : node.value;
    }
    try { await onSubmit(values); }
    finally { submit.disabled = false; }
  });
  return form;
}

export function buildTable(caption, columns, rows, rowActions = () => []) {
  const wrap = el('div', 'table-wrap');
  const table = el('table', 'data-table');
  table.append(el('caption', null, caption));
  const head = el('thead');
  const headRow = el('tr');
  for (const col of columns) {
    const th = el('th', null, col.label);
    th.scope = 'col';
    headRow.append(th);
  }
  if (rowActions) {
    const th = el('th', null, 'Actions');
    th.scope = 'col';
    headRow.append(th);
  }
  head.append(headRow);
  table.append(head);
  const body = el('tbody');
  for (const row of rows) {
    const tr = el('tr');
    for (const col of columns) tr.append(el('td', null, col.value(row)));
    if (rowActions) {
      const cell = el('td', 'actions-cell');
      const actions = rowActions(row);
      if (actions.length) {
        const group = el('div', 'inline-actions');
        for (const action of actions) group.append(
          button(action.label, action.onClick, action.secondary !== false));
        cell.append(group);
      }
      tr.append(cell);
    }
    body.append(tr);
  }
  table.append(body);
  wrap.append(table);
  return wrap;
}
