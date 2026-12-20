import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const html = read('login.html');
const css = read('login.css');
const script = read('login.js');

test('the standalone page has labeled required inputs and accessible feedback', () => {
  assert.match(html, /<link rel="stylesheet" href="login\.css">/);
  assert.match(html, /<script src="login\.js" defer><\/script>/);
  assert.match(html, /<form[^>]*\bnovalidate\b/);
  for (const id of ['email', 'password']) {
    assert.match(html, new RegExp(`<label for="${id}">[^<]+</label>`));
    const input = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))?.[0];
    assert.ok(input);
    assert.match(input, new RegExp(`type="${id}"`));
    assert.match(input, /\brequired\b/);
    assert.match(input, new RegExp(`aria-describedby="${id}-error"`));
    assert.match(html, new RegExp(`id="${id}-error"[^>]*aria-live="polite"`));
    assert.doesNotMatch(input, /\bname=/);
  }
  assert.match(html, /<button type="submit">Sign in<\/button>/);
  assert.match(html, /id="status"[^>]*role="status"/);
  assert.match(html, /Demo only/);
});

function createPage() {
  let focused;
  const elements = {};
  for (const id of ['login-form', 'email', 'password', 'email-error', 'password-error', 'status']) {
    const attributes = new Map();
    elements[id] = {
      id,
      value: '',
      textContent: '',
      validity: { typeMismatch: false },
      listeners: {},
      setAttribute(name, value) { attributes.set(name, value); },
      getAttribute(name) { return attributes.get(name); },
      addEventListener(type, callback) { this.listeners[type] = callback; },
      focus() { focused = id; }
    };
  }
  const form = elements['login-form'];
  form.reset = () => {
    elements.email.value = '';
    elements.password.value = '';
  };
  const forbidden = () => assert.fail('Credentials must stay local and ephemeral');
  runInNewContext(script, {
    document: { getElementById: (id) => elements[id] },
    fetch: forbidden,
    XMLHttpRequest: forbidden,
    navigator: { sendBeacon: forbidden },
    localStorage: { setItem: forbidden },
    sessionStorage: { setItem: forbidden }
  });
  return {
    elements,
    get focused() { return focused; },
    submit() {
      let prevented = false;
      form.listeners.submit({ preventDefault() { prevented = true; } });
      assert.equal(prevented, true, 'native submission must be prevented');
    }
  };
}

test('empty fields show separate errors and focus the first invalid field', () => {
  const page = createPage();
  const fields = page.elements;
  page.submit();
  assert.equal(fields['email-error'].textContent, 'Enter your email address.');
  assert.equal(fields['password-error'].textContent, 'Enter your password.');
  assert.equal(fields.email.getAttribute('aria-invalid'), 'true');
  assert.equal(fields.password.getAttribute('aria-invalid'), 'true');
  assert.equal(page.focused, 'email');
  assert.equal(fields.status.textContent, '');

  fields.email.value = 'sample@example.com';
  fields.email.listeners.input();
  assert.equal(fields['email-error'].textContent, '');
  page.submit();
  assert.equal(page.focused, 'password');
  assert.equal(fields.status.textContent, '');
});

test('a browser-reported malformed email produces an email-specific error', () => {
  const page = createPage();
  const fields = page.elements;
  fields.email.value = 'invalid-email';
  fields.email.validity.typeMismatch = true;
  fields.password.value = 'sample-password';
  page.submit();
  assert.equal(fields['email-error'].textContent, 'Enter a valid email address.');
  assert.equal(fields['password-error'].textContent, '');
  assert.equal(fields.status.textContent, '');
  assert.equal(page.focused, 'email');
});

test('valid submission clears credentials and reports simulated success locally', () => {
  const page = createPage();
  const fields = page.elements;
  fields.email.value = 'sample@example.com';
  fields.password.value = 'sample-password';
  page.submit();
  assert.match(fields.status.textContent, /Demo successful/);
  assert.match(fields.status.textContent, /not signed in/);
  assert.equal(fields.email.value, '');
  assert.equal(fields.password.value, '');
  assert.equal(fields['email-error'].textContent, '');
  assert.equal(fields['password-error'].textContent, '');
  fields.email.listeners.input();
  assert.equal(fields.status.textContent, '');
  assert.match(html, /connect-src 'none'/);
  assert.match(html, /form-action 'none'/);
  assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|cookie)\b/);
});

test('layout has responsive constraints and visible keyboard focus', () => {
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/);
  assert.match(css, /box-sizing:\s*border-box/);
  assert.match(css, /main\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)[^}]*padding:\s*clamp\(/s);
  assert.match(css, /\.card\s*\{[^}]*width:\s*100%[^}]*max-width:\s*27rem[^}]*min-width:\s*0[^}]*padding:\s*clamp\(/s);
  assert.match(css, /input, button\s*\{[^}]*width:\s*100%[^}]*min-width:\s*0/s);
  assert.match(css, /input:focus-visible, button:focus-visible\s*\{[^}]*outline:\s*3px solid[^}]*outline-offset:\s*3px/s);
  assert.match(css, /@media\s*\(max-width:\s*24rem\)/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
});
