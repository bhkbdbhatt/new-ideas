import { api } from './api.js';
import { el, heading, paragraph, button, tag, announcer, content, errorRoot,
  clear, showSkeleton, errorSummary, announce } from './dom.js';
import { SECTIONS, SECTION_BY_ID } from './sections.js';
import { renderOverview, renderCollection, renderUsers, renderAudit } from './views.js';

let me = null;
let data = null;
let sectionId = 'overview';
let formState = null;
let studyErrors = null;
let users = null;
let audit = null;

function showError(text) {
  errorSummary([[text, '#main-content']]);
  announce(text);
}

function fieldError(error) {
  const match = /^([A-Za-z][A-Za-z0-9]*)\s/.exec(error.message || '');
  return match ? { [match[1]]: error.message } : {};
}

function nav() {
  const list = el('ul', 'section-nav');
  const visible = SECTIONS.filter(s => s.id !== 'users' && s.id !== 'audit' || me.role === 'founder');
  for (const section of visible) {
    const item = el('li');
    const node = button(section.label, () => selectSection(section.id), section.id !== sectionId);
    if (section.id === sectionId) node.setAttribute('aria-current', 'page');
    item.append(node);
    list.append(item);
  }
  const navEl = el('nav', 'section-navigation');
  navEl.setAttribute('aria-label', 'Study sections');
  navEl.append(list);
  return navEl;
}

const accountBar = document.getElementById('account-bar');
const navRoot = document.getElementById('section-nav');

function render() {
  actions.studyErrors = studyErrors;
  clear();
  accountBar.replaceChildren();
  const account = el('div', 'account');
  account.append(tag(me.role.toUpperCase(), me.role === 'founder' ? 'green' : 'blue'));
  account.append(el('span', 'account-name', me.displayName));
  account.append(button('Sign out', logout, true));
  accountBar.append(account);
  navRoot.replaceChildren(nav());
  const section = SECTION_BY_ID[sectionId];
  if (sectionId === 'overview') renderOverview(data, me, actions);
  else if (sectionId === 'users') renderUsers(users ?? [], actions, formState);
  else if (sectionId === 'audit') renderAudit(audit ?? []);
  else renderCollection(section, data.collections[section.collection], me, actions, formState);
}

async function selectSection(id) {
  sectionId = id;
  formState = null;
  studyErrors = null;
  if (id === 'users' && users === null) {
    try { users = await api.users(); } catch (error) { return showError(error.message); }
  }
  if (id === 'audit' && audit === null) {
    try { audit = await api.audit(); } catch (error) { return showError(error.message); }
  }
  render();
  announce(`${SECTION_BY_ID[id].label} section.`);
}

function signIn(errorText) {
  clear();
  accountBar.replaceChildren();
  navRoot.replaceChildren();
  const panel = el('div', 'signin-panel');
  panel.append(heading(2, 'Sign in to the validation workbench'));
  panel.append(paragraph('Use a local role account. Sessions are stored in the database and kept in an httpOnly cookie.'));
  const form = el('form', 'record-form');
  form.noValidate = true;
  const usernameGroup = el('div', errorText ? 'form-group form-group--error' : 'form-group');
  const usernameLabel = el('label', null, 'Username');
  usernameLabel.htmlFor = 'login-username';
  const username = el('input');
  username.type = 'text'; username.id = 'login-username'; username.name = 'username';
  username.autocomplete = 'username';
  usernameGroup.append(usernameLabel, username);
  const passwordGroup = el('div', errorText ? 'form-group form-group--error' : 'form-group');
  const passwordLabel = el('label', null, 'Password');
  passwordLabel.htmlFor = 'login-password';
  const password = el('input');
  password.type = 'password'; password.id = 'login-password'; password.name = 'password';
  password.autocomplete = 'current-password';
  if (errorText) {
    const note = el('p', 'error-message', errorText);
    note.id = 'login-password-error';
    password.setAttribute('aria-describedby', 'login-password-error');
    passwordGroup.append(note);
  }
  passwordGroup.append(passwordLabel, password);
  form.append(usernameGroup, passwordGroup);
  const group = el('div', 'button-group');
  const submit = el('button', 'button', 'Sign in');
  submit.type = 'submit';
  group.append(submit);
  form.append(group);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    submit.disabled = true;
    try {
      const result = await api.login(username.value, password.value);
      me = result.user;
      password.value = '';
      data = null; users = null; audit = null; sectionId = 'overview';
      await load();
    } catch (error) {
      signIn(error.message);
      errorSummary([[error.message, '#login-password']], document.getElementById('login-password'));
    } finally { submit.disabled = false; }
  });
  panel.append(form);
  content.append(panel);
}

async function load() {
  showSkeleton();
  try {
    me = me ?? await api.me();
    data = await api.state();
    render();
    announce('Study summary loaded.');
  } catch (error) {
    if (error.status === 401 || error.status === 403) { me = null; return signIn(); }
    showError(error.message);
    render();
  }
}

async function logout() {
  await api.logout().catch(() => {});
  me = null; data = null; users = null; audit = null; sectionId = 'overview';
  signIn();
  announce('Signed out.');
}

const actions = {
  studyErrors: null,
  refresh: () => load(),
  cancelForm: () => { formState = null; render(); },
  openForm: (mode, key, initial) => {
    formState = { mode, key, initial: initial ?? {}, errors: {} };
    render();
    const first = content.querySelector('.record-form input, .record-form select, .record-form textarea');
    if (first) first.focus();
  },
  openUserForm: row => {
    formState = { mode: 'edit', key: row.id, initial: row, errors: {} };
    render();
  },
  updateStudy: async values => {
    try {
      data = await api.updateStudy(values);
      studyErrors = null;
      render();
      announce('Study approval and review updated.');
    } catch (error) {
      studyErrors = fieldError(error);
      render();
      showError(error.message);
    }
  },
  createRecord: async (section, values) => {
    try {
      await api.create(section.collection, values);
      formState = null;
      data = await api.state();
      render();
      announce(`${section.label} record saved.`);
    } catch (error) {
      formState.errors = fieldError(error);
      render();
      showError(error.message);
    }
  },
  updateRecord: async (section, key, values) => {
    try {
      await api.update(section.collection, key, values);
      formState = null;
      data = await api.state();
      render();
      announce(`${section.label} record updated.`);
    } catch (error) {
      formState.errors = fieldError(error);
      render();
      showError(error.message);
    }
  },
  deleteRecord: async (section, key) => {
    if (!confirm(`Delete ${section.label.toLowerCase()} record ${key}?`)) return;
    try {
      await api.remove(section.collection, key);
      data = await api.state();
      render();
      announce('Record deleted.');
    } catch (error) { showError(error.message); }
  },
  createUser: async values => {
    try {
      await api.createUser(values);
      users = await api.users();
      formState = null;
      render();
      announce('Local user created.');
    } catch (error) {
      formState.errors = fieldError(error);
      render();
      showError(error.message);
    }
  },
  updateUser: async (key, values) => {
    try {
      await api.updateUser(key, values);
      users = await api.users();
      formState = null;
      render();
      announce('User updated.');
    } catch (error) {
      formState.errors = fieldError(error);
      render();
      showError(error.message);
    }
  }
};

load();
