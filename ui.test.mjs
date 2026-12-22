import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from './server.mjs';

const token = randomBytes(32).toString('hex');
const denied = randomBytes(32).toString('hex');

async function withServer(t, run) {
  const server = createServer({ token, denied });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  await run(async (path, options) => fetch(base + path, options));
}

test('static assets use a strict same-origin CSP and no inline code', async t => {
  const html = await readFile('public/index.html', 'utf8');
  const css = await readFile('public/goal.css', 'utf8');
  const js = (await Promise.all(['public/goal.js', 'public/dom.js', 'public/render.js']
    .map(f => readFile(f, 'utf8')))).join('\n');
  assert.match(html, /<script type="module" src="\/assets\/goal\.js"><\/script>/);
  assert.match(html, /<link rel="stylesheet" href="\/assets\/goal\.css">/);
  assert.doesNotMatch(html, /\son\w+=|<style|<script(?![^>]*\bsrc=)[^>]*>|https?:\/\//);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /<a class="skip-link" href="#main-content">/);
  assert.match(html, /<noscript>/);
  assert.match(html, /main class="container main-content" id="main-content" tabindex="-1"/);
  assert.doesNotMatch(js, /innerHTML|localStorage|sessionStorage|eval\(|document\.write|https?:\/\//);
  assert.match(js, /setAttribute\('role', 'alert'\)/);
  assert.match(js, /aria-describedby/);
  assert.match(css, /@media \(min-width: 40rem\)/);
  assert.doesNotMatch(css, /linear-gradient|radial-gradient|purple|indigo/);
  await withServer(t, async get => {
    for (const [path, type] of [['/', 'text/html'], ['/assets/goal.css', 'text/css'],
      ['/assets/goal.js', 'text/javascript'], ['/assets/dom.js', 'text/javascript'],
      ['/assets/render.js', 'text/javascript']]) {
      const res = await get(path);
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type'), new RegExp(type));
      assert.equal(res.headers.get('cache-control'), 'private, no-store');
      assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
      assert.match(res.headers.get('content-security-policy'), /form-action 'self'/);
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
    }
    for (const path of ['/?unexpected=1', '/assets/goal.css?v=1']) {
      const res = await get(path);
      assert.equal(res.status, 400);
      assert.equal(res.headers.get('content-type'), 'application/json');
      assert.deepEqual(await res.json(), { error: { code: 'INVALID_REQUEST', message: 'No query or body allowed.' } });
    }
  });
});

test('browser sessions are httpOnly, scoped and revocable', async t => {
  await withServer(t, async get => {
    assert.equal((await get('/goal')).status, 401);
    const deniedRes = await get('/session', { method: 'POST', headers: { Authorization: `Bearer ${denied}` } });
    assert.equal(deniedRes.status, 403);
    const bad = await get('/session', { method: 'POST', headers: { Authorization: 'Bearer wrong' } });
    assert.equal(bad.status, 401);
    const signIn = await get('/session', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    assert.equal(signIn.status, 200);
    const cookie = signIn.headers.get('set-cookie');
    assert.match(cookie, /^goal_session=[A-Za-z0-9]{64}; HttpOnly; SameSite=Strict; Path=\/; Max-Age=3600$/);
    const session = cookie.split(';')[0];
    const ok = await get('/goal', { headers: { Cookie: session } });
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).decision, 'AWAITING_APPROVAL');
    assert.equal((await get('/goal', { headers: { Cookie: session }, method: 'POST' })).status, 404);
    const signOut = await get('/session', { method: 'DELETE', headers: { Cookie: session } });
    assert.equal(signOut.status, 200);
    assert.match(signOut.headers.get('set-cookie'), /Max-Age=0/);
    assert.equal((await get('/goal', { headers: { Cookie: session } })).status, 401);
  });
});

function luminance(hex) {
  const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('semantic colour pairs meet WCAG AA text contrast', async () => {
  const css = await readFile('public/goal.css', 'utf8');
  const token = name => css.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))[1];
  const pairs = [
    ['ink', 'surface'], ['muted', 'surface'], ['link', 'surface'],
    ['error', 'surface'], ['success', 'surface'],
    ['surface', 'success'], ['focus', 'ink'],
    ['tag-blue-ink', 'tag-blue'], ['tag-grey-ink', 'tag-grey'],
    ['tag-green-ink', 'tag-green'], ['tag-red-ink', 'tag-red']
  ];
  for (const [fg, bg] of pairs) {
    assert.ok(contrast(token(fg), token(bg)) >= 4.5, `${fg} on ${bg} below 4.5:1`);
  }
});
