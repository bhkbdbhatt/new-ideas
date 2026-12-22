export const errorRoot = document.getElementById('error-root');
export const content = document.getElementById('content');
export const announcer = document.getElementById('announcer');

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function heading(level, text) {
  return el(`h${level}`, null, text);
}

export function paragraph(text, className) {
  return el('p', className, text);
}

export function button(label, onClick, secondary = false) {
  const node = el('button', secondary ? 'button button-secondary' : 'button', label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
}

export function tag(text, variant) {
  return el('strong', `tag tag--${variant}`, text);
}

export function safeJson(response) {
  return response.json().catch(() => null);
}

export function announce(message) {
  announcer.textContent = '';
  setTimeout(() => { announcer.textContent = message; }, 30);
}

export function clear() {
  errorRoot.replaceChildren();
  content.replaceChildren();
}

export function errorSummary(messages, focusTarget) {
  const box = el('div', 'error-summary');
  const alert = el('div');
  alert.setAttribute('role', 'alert');
  alert.append(heading(2, 'There is a problem'));
  const list = el('ul');
  for (const [text, href] of messages) {
    const item = el('li');
    const link = el('a', null, text);
    link.href = href;
    item.append(link);
    list.append(item);
  }
  alert.append(list);
  box.append(alert);
  errorRoot.replaceChildren(box);
  if (focusTarget) {
    focusTarget.focus();
  } else {
    box.setAttribute('tabindex', '-1');
    box.focus();
  }
}

export function showSkeleton() {
  errorRoot.replaceChildren();
  content.replaceChildren();
  const box = el('div', 'skeleton');
  box.setAttribute('role', 'status');
  box.setAttribute('aria-busy', 'true');
  box.setAttribute('aria-label', 'Loading study summary');
  box.append(el('div', 'skeleton-line skeleton-title'));
  box.append(el('div', 'skeleton-line'));
  box.append(el('div', 'skeleton-line skeleton-short'));
  content.append(box);
}
