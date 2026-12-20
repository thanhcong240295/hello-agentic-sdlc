'use strict';

const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const statusMessage = document.getElementById('status');

function showError(input, message) {
  document.getElementById(`${input.id}-error`).textContent = message;
  input.setAttribute('aria-invalid', String(Boolean(message)));
}

function validateEmail() {
  if (!email.value.trim()) return 'Enter your email address.';
  if (email.validity.typeMismatch) return 'Enter a valid email address.';
  return '';
}

function validatePassword() {
  return password.value.length === 0 ? 'Enter your password.' : '';
}

for (const input of [email, password]) {
  input.addEventListener('input', () => {
    statusMessage.textContent = '';
    if (input.getAttribute('aria-invalid') === 'true') {
      showError(input, input === email ? validateEmail() : validatePassword());
    }
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  statusMessage.textContent = '';

  const emailError = validateEmail();
  const passwordError = validatePassword();
  showError(email, emailError);
  showError(password, passwordError);

  if (emailError || passwordError) {
    (emailError ? email : password).focus();
    return;
  }

  form.reset();
  statusMessage.textContent = 'Demo successful. Your input passed validation. You are not signed in.';
});
