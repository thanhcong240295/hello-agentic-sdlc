'use strict';

const form = document.getElementById('login-form');
const email = document.getElementById('email');
const password = document.getElementById('password');
const statusMessage = document.getElementById('status');

function validate(field) {
  let message = '';
  if (field === email) {
    const address = email.value.trim();
    if (!address) {
      message = 'Enter your email address.';
    } else if (email.validity.typeMismatch || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(address)) {
      message = 'Enter a valid email address, such as name@example.com.';
    }
  } else if (!password.value) {
    message = 'Enter your password.';
  }

  document.getElementById(`${field.id}-error`).textContent = message;
  field.setAttribute('aria-invalid', String(Boolean(message)));
  return !message;
}

for (const field of [email, password]) {
  field.addEventListener('input', () => {
    statusMessage.textContent = '';
    if (field.getAttribute('aria-invalid') === 'true') {
      validate(field);
    }
  });
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  statusMessage.textContent = '';
  const emailValid = validate(email);
  const passwordValid = validate(password);

  if (!emailValid || !passwordValid) {
    (emailValid ? password : email).focus();
    return;
  }

  password.value = '';
  statusMessage.textContent = 'Demo successful. Your entries passed validation. You are not signed in.';
});
