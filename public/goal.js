import { el, heading, paragraph, clear, errorSummary, safeJson, showSkeleton } from './dom.js';
import { renderGoal, renderUnavailable } from './render.js';

function signIn(message) {
  clear();
  content.append(heading(2, 'Sign in to the founder view'));
  content.append(paragraph('Enter the GOAL_TOKEN configured for this local service. It is sent once over loopback and kept in an httpOnly session cookie.'));
  const form = el('form');
  const group = el('div', message ? 'form-group form-group--error' : 'form-group');
  const label = el('label', null, 'Founder token');
  label.htmlFor = 'goal-token';
  group.append(label);
  group.append(el('span', 'hint', 'Do not paste credentials into shared notes or browsers you do not control.'));
  if (message) {
    const inline = el('p', 'error-message', message);
    inline.id = 'goal-token-error';
    group.append(inline);
  }
  const input = el('input', message ? 'input input--error' : 'input');
  input.type = 'password';
  input.id = 'goal-token';
  input.name = 'token';
  input.autocomplete = 'off';
  input.spellcheck = false;
  if (message) input.setAttribute('aria-describedby', 'goal-token-error');
  group.append(input);
  form.append(group);
  const submit = el('button', 'button', 'Sign in');
  submit.type = 'submit';
  form.append(submit);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    submit.disabled = true;
    try {
      const res = await fetch('/session', {
        method: 'POST', credentials: 'same-origin',
        headers: { Authorization: `Bearer ${value}` }
      });
      if (res.ok) {
        clear();
        await load();
        return;
      }
      const body = await safeJson(res);
      const text = res.status === 403
        ? 'This credential does not have study read permission.'
        : res.status === 401 ? 'Enter the correct founder token.'
          : body?.error?.message || 'Could not sign in.';
      signIn(text);
      errorSummary([[text, '#goal-token']], document.getElementById('goal-token'));
    } catch {
      signIn('Could not reach the local service.');
      errorSummary([['Could not reach the local service.', '#goal-token']], document.getElementById('goal-token'));
    }
  });
  content.append(form);
}

async function load() {
  showSkeleton();
  let response;
  try {
    response = await fetch('/goal', { credentials: 'same-origin', cache: 'no-store' });
  } catch {
    signIn('Could not reach the local service.');
    errorSummary([['Could not reach the local service.', '#goal-token']]);
    return;
  }
  if (response.status === 401 || response.status === 403) {
    signIn();
    return;
  }
  if (!response.ok) {
    const body = await safeJson(response);
    const text = body?.error?.message || 'The study summary could not be verified.';
    renderUnavailable(text, load);
    errorSummary([[text, '#retry']]);
    return;
  }
  renderGoal(await response.json(), load);
}

load();
