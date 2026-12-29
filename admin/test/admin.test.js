import assert from 'node:assert/strict';
import { mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import test from 'node:test';
import { channels, funnel, leadMoney, moveLead, totals } from '../public/metrics.js';
import { hashPassword } from '../auth.js';
import { createApp } from '../server.js';
import { openStore } from '../store.js';

const lead = (props) => ({ source: 'Авито', stage: 'new', reached: 0, price: 0, monthly: 0, hours: 0, payments: [], ...props });
const paid = lead({ stage: 'client', reached: 2, price: 45000, monthly: 5000, hours: 30, payments: [
  { date: '2027-01-10', amount: 22500, kind: 'project' },
  { date: '2027-02-10', amount: 5000, kind: 'support' },
] });

test('отказ не выпадает из пройденных стадий', () => {
  const lost = moveLead(moveLead(lead(), 'work'), 'lost');
  assert.deepEqual(funnel([lead(), lost, paid]).map(({ reached, conversion }) => [reached, conversion]), [[3, null], [2, 2 / 3], [1, 0.5]]);
});

test('оплата поддержки не уменьшает долг за проект', () => {
  assert.deepEqual(leadMoney(paid), { received: 27500, due: 22500, perHour: 750 });
});

test('итоги за месяц и всего', () => {
  assert.deepEqual(totals([paid], [{ amount: 7000 }], '2027-02'), { month: 5000, received: 27500, spent: 7000, due: 22500, monthly: 5000 });
});

test('цена заявки и клиента по источнику', () => {
  const [row] = channels([paid, lead()], [{ source: 'Авито', amount: 7000 }]);
  assert.deepEqual([row.leads, row.clients, row.perLead, row.perClient], [2, 1, 3500, 7000]);
  assert.equal(channels([], [{ source: 'Авито', amount: 100 }])[0].perLead, null);
});

const PASSWORD = 'длинный-пароль-1';
const run = async (t, publicUrl, prepare = () => {}) => {
  const dir = await mkdtemp(join(tmpdir(), 'crm-'));
  await prepare(dir);
  const store = openStore(dir);
  store.setUser('efim', await hashPassword(PASSWORD));
  store.close();
  const app = createApp(dir, publicUrl);
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const { port } = app.address();
  const send = (method, path, { body, ...headers } = {}) => new Promise((resolve, reject) => {
    const outgoing = request({ port, host: '127.0.0.1', method, path, headers }, async (response) => {
      const text = (await response.toArray()).join('');
      resolve({ status: response.statusCode, cookie: response.headers['set-cookie']?.[0], text, json: () => JSON.parse(text) });
    });
    outgoing.on('error', reject);
    outgoing.end(body && JSON.stringify(body));
  });
  const login = (password = PASSWORD, headers = {}) => send('POST', '/api/login', { body: { login: 'efim', password }, ...headers });
  return { dir, send, login };
};

const full = { id: 'a', name: 'Кофейня', contact: '', source: 'Авито', createdAt: '2027-01-01', need: "'; DROP TABLE leads; --", stage: 'client', lostReason: '', nextAction: '', nextDate: '', reached: 2, price: 45000, monthly: 5000, hours: 1.5, payments: paid.payments };
const spend = [{ id: 's', source: 'Авито', date: '2027-01-02', amount: 700 }];

test('без входа данных не видно, после выхода тоже', async (t) => {
  const { send, login } = await run(t);
  assert.equal((await send('GET', '/api/data')).status, 401);
  assert.equal((await send('PUT', '/api/data', { body: { version: 0, leads: [], spend: [] } })).status, 401);
  assert.equal((await send('GET', '/api/data', { cookie: 'session=fake' })).status, 401);
  assert.match((await send('GET', '/')).text, /login-form/);
  const { cookie } = await login();
  assert.match(cookie, /HttpOnly; SameSite=Strict/);
  assert.match((await send('GET', '/', { cookie })).text, /id="board"/);
  assert.equal((await send('GET', '/api/data', { cookie })).status, 200);
  await send('POST', '/api/logout', { cookie });
  assert.equal((await send('GET', '/api/data', { cookie })).status, 401);
});

test('подбор пароля останавливается, другой адрес не страдает', async (t) => {
  const { login } = await run(t, 'https://admin.example');
  const from = (address) => ({ host: 'admin.example', origin: 'https://admin.example', 'x-forwarded-for': `1.1.1.1, ${address}` });
  for (let index = 0; index < 5; index += 1) assert.equal((await login('неверный', from('2.2.2.2'))).status, 401);
  assert.equal((await login(PASSWORD, from('2.2.2.2'))).status, 429);
  const other = await login(PASSWORD, from('3.3.3.3'));
  assert.equal(other.status, 200);
  assert.match(other.cookie, /^__Host-session=.*; Secure$/);
});

test('база хранит всё без потерь и ловит конфликт', async (t) => {
  const { dir, send, login } = await run(t);
  const { cookie } = await login();
  const put = (body) => send('PUT', '/api/data', { cookie, body });
  assert.equal((await put({ version: 0, leads: [full], spend })).status, 200);
  assert.equal((await put({ version: 0, leads: [], spend: [] })).status, 409);
  assert.equal((await put({ version: 1, leads: [full, full], spend })).status, 500);
  assert.equal((await put({ version: 1, leads: [{}], spend })).status, 400);
  assert.deepEqual((await send('GET', '/api/data', { cookie })).json(), { version: 1, leads: [full], spend });
  assert.equal((await readdir(join(dir, 'backup'))).length, 1);
});

test('чужие сайты и файлы сервера закрыты', async (t) => {
  const { send } = await run(t);
  assert.equal((await send('GET', '/', { host: 'evil.example' })).status, 403);
  assert.equal((await send('POST', '/api/logout', { origin: 'https://evil.example' })).status, 403);
  assert.equal((await send('GET', '/..%2fserver.js')).status, 404);
  assert.equal((await send('GET', '/index.html')).status, 404);
  assert.equal((await send('POST', '/api/login', { body: { login: 'efim', password: 'x'.repeat(5000) } })).status, 413);
});

test('старые данные из crm.json переносятся в базу', async (t) => {
  const { send, login } = await run(t, undefined, (dir) => writeFile(join(dir, 'crm.json'), JSON.stringify({ version: 7, leads: [full], spend })));
  const { cookie } = await login();
  assert.deepEqual((await send('GET', '/api/data', { cookie })).json().leads, [full]);
});

test('возврат на прошлую стадию исправляет воронку', () => {
  assert.equal(moveLead(moveLead(lead(), 'client'), 'work').reached, 1);
});
