const form = document.querySelector('#login-form');
const button = form.querySelector('button');
const error = document.querySelector('#error');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  button.disabled = true;
  error.hidden = true;
  const response = await fetch('/api/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ login: form.elements.login.value, password: form.elements.password.value }),
  }).catch(() => null);
  if (response?.ok) return location.replace('/');
  error.textContent = response ? (await response.json()).error : 'Сервер не отвечает';
  error.hidden = false;
  button.disabled = false;
  return form.elements.password.select();
});
