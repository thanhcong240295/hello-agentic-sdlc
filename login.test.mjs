import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const html = read('login.html');
const css = read('login.css');
const script = read('login.js');

test('login page provides labeled, required controls and accessible feedback', () => {
  for (const id of ['email', 'password']) {
    assert.match(html, new RegExp(`<label for="${id}">[^<]+</label>`));
    const input = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0];
    assert.ok(input);
    assert.match(input, new RegExp(`type="${id}"`));
    assert.match(input, /\srequired(?:\s|>)/);
    assert.match(input, new RegExp(`aria-describedby="${id}-error"`));
    assert.match(html, new RegExp(`id="${id}-error" aria-live="polite"`));
    assert.doesNotMatch(input, /\sname=/);
  }
  assert.match(html, /<button type="submit">Sign in<\/button>/);
  assert.match(html, /id="status" role="status"/);
  assert.match(html, /<script src="login.js" defer>/);
  assert.match(html, /connect-src 'none'; form-action 'none'/);
});

function createPage() {
  const nodes = new Map();
  let focused;
  let requests = 0;
  for (const [, id] of html.matchAll(/\sid="([^"]+)"/g)) {
    const attributes = new Map();
    const listeners = new Map();
    nodes.set(id, {
      id, value: '', textContent: '', validity: { typeMismatch: false },
      setAttribute: (key, value) => attributes.set(key, value),
      getAttribute: (key) => attributes.get(key),
      addEventListener: (type, listener) => listeners.set(type, listener),
      dispatch: (type, event) => listeners.get(type)(event),
      focus: () => { focused = id; }
    });
  }
  const get = (id) => nodes.get(id);
  runInNewContext(script, {
    document: { getElementById: get },
    fetch: () => { requests++; }
  });
  return {
    get,
    focused: () => focused,
    requests: () => requests,
    submit() {
      let prevented = false;
      get('login-form').dispatch('submit', { preventDefault() { prevented = true; } });
      assert.equal(prevented, true);
    }
  };
}

test('empty submission shows both errors and focuses the first invalid field', () => {
  const page = createPage();
  page.submit();
  for (const id of ['email', 'password']) {
    assert.equal(page.get(id).getAttribute('aria-invalid'), 'true');
    assert.ok(page.get(`${id}-error`).textContent);
  }
  assert.equal(page.focused(), 'email');
  assert.equal(page.get('status').textContent, '');
  page.get('email').value = 'person@example.com';
  page.get('email').dispatch('input');
  assert.equal(page.get('email-error').textContent, '');
  page.submit();
  assert.equal(page.focused(), 'password');
  assert.equal(page.requests(), 0);
});

test('malformed email prevents simulated success', () => {
  const page = createPage();
  page.get('password').value = 'sample';
  for (const address of ['   ', 'invalid', 'user@', '@example.com', 'a@@example.com', 'a@bad..com', 'a b@example.com']) {
    page.get('email').value = address;
    page.submit();
    assert.ok(page.get('email-error').textContent, address);
    assert.equal(page.get('status').textContent, '');
  }
  page.get('email').value = 'name@-bad.example';
  page.get('email').validity.typeMismatch = true;
  page.submit();
  assert.ok(page.get('email-error').textContent);
  assert.equal(page.requests(), 0);
});

test('valid submission simulates success locally and clears the password', () => {
  const page = createPage();
  page.get('email').value = 'person+demo@example.com';
  page.get('password').value = 'sample';
  page.submit();
  assert.equal(page.get('email-error').textContent, '');
  assert.equal(page.get('password-error').textContent, '');
  assert.match(page.get('status').textContent, /Demo successful/);
  assert.match(page.get('status').textContent, /not signed in/);
  assert.equal(page.get('password').value, '');
  assert.equal(page.requests(), 0);
  page.get('password').dispatch('input');
  assert.equal(page.get('status').textContent, '');
});

test('responsive layout constrains card and controls and provides keyboard focus', () => {
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/);
  assert.match(html, /href="login.css"/);
  assert.match(css, /\*[^{}]*\{[^}]*box-sizing:\s*border-box/);
  assert.match(css, /body\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
  const card = css.match(/\.card\s*\{([^}]+)\}/)[1];
  assert.match(card, /width:\s*100%/);
  assert.match(card, /max-width:\s*26rem/);
  assert.match(card, /min-width:\s*0/);
  assert.match(card, /overflow-wrap:\s*anywhere/);
  assert.match(css, /input, button\s*\{[^}]*width:\s*100%[^}]*min-width:\s*0/);
  assert.match(css, /input:focus-visible, button:focus-visible\s*\{[^}]*outline:\s*3px solid/);
});
