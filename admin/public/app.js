import { STAGES, channels, funnel, leadMoney, moveLead, stageIndex, totals } from './metrics.js';

const $ = (selector) => document.querySelector(selector);
const SOURCES = ['Знакомые', 'Партнёры', 'Яндекс Услуги', 'FL.ru', 'Kwork', 'Авито', 'Profi.ru', 'Сайт', 'Яндекс Директ'];
const today = () => new Date().toLocaleDateString('sv');
const rub = (value) => (value === null ? '—' : `${Math.round(value).toLocaleString('ru-RU')} ₽`);
const percent = (value) => (value === null ? '—' : `${Math.round(value * 100)}%`);
const day = (iso) => new Date(`${iso}T00:00`).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

const h = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((child) => child !== null && child !== ''));
  return node;
};

let state;
let editing;

const showError = (message) => {
  $('#error').textContent = message;
  $('#error').hidden = !message;
};

const commit = async (change) => {
  const response = await fetch('/api/data', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...state, ...change }),
  }).catch(() => null);
  if (response?.status === 401) {
    showError('Не сохранено: сессия закончилась. Войдите в новой вкладке и сохраните ещё раз.');
    return false;
  }
  if (!response?.ok) {
    const message = response ? (await response.json()).error : 'Сервер не отвечает.';
    showError(`Не сохранено. ${message}`);
    return false;
  }
  state = await response.json();
  showError('');
  render();
  return true;
};

const replaceLead = (lead) => state.leads.map((item) => (item.id === lead.id ? lead : item));

const card = (lead) => {
  const next = STAGES[stageIndex(lead.stage) + 1];
  const overdue = lead.nextDate && lead.nextDate < today();
  return h('article', { className: 'card' },
    h('button', { type: 'button', className: 'card-open', onclick: () => openLead(lead) }, lead.name),
    h('p', { className: 'meta' }, `${lead.source}, ${day(lead.createdAt)}`),
    lead.need ? h('p', { className: 'need' }, lead.need) : '',
    lead.price ? h('p', { className: 'price' }, rub(lead.price)) : '',
    lead.nextAction || lead.nextDate
      ? h('p', { className: overdue ? 'next overdue' : 'next' }, [overdue && 'Просрочено', lead.nextDate && day(lead.nextDate), lead.nextAction].filter(Boolean).join(': '))
      : '',
    next ? h('button', { type: 'button', className: 'quiet', onclick: () => commit({ leads: replaceLead(moveLead(lead, next.id)) }) }, `В «${next.name}»`) : '',
  );
};

const table = (heads, rows, emptyText) => {
  if (!rows.length) return h('p', { className: 'empty' }, emptyText);
  return h('table', {},
    h('thead', {}, h('tr', {}, ...heads.map((text) => h('th', { scope: 'col' }, text)))),
    h('tbody', {}, ...rows.map((cells) => h('tr', {}, ...cells.map((cell) => h('td', {}, cell))))),
  );
};

const render = () => {
  const { leads, spend } = state;
  const money = totals(leads, spend, today().slice(0, 7));
  $('#totals').replaceChildren(...[
    ['Получено в этом месяце', money.month],
    ['Получено всего', money.received],
    ['Осталось получить', money.due],
    ['Поддержка в месяц', money.monthly],
    ['Потрачено на рекламу', money.spent],
  ].map(([name, value]) => h('div', {}, h('dt', {}, name), h('dd', {}, rub(value)))));

  $('#board').replaceChildren(...funnel(leads).map((stage, index) => {
    const own = leads.filter((lead) => lead.stage === stage.id).sort((a, b) => (a.nextDate || '9').localeCompare(b.nextDate || '9'));
    return h('div', { className: `column ${stage.id}` },
      h('div', { className: 'column-head' },
        h('h2', {}, stage.name),
        h('strong', {}, String(stage.reached)),
        h('p', {}, index ? `${percent(stage.conversion)} от прошлой стадии, сейчас здесь ${own.length}` : `всего, сейчас здесь ${own.length}`),
      ),
      ...own.map(card),
      own.length ? '' : h('p', { className: 'empty' }, index ? 'Пока никого' : 'Добавьте первую заявку'),
    );
  }));

  const lost = leads.filter(({ stage }) => stage === 'lost');
  $('#lost').hidden = !lost.length;
  $('#lost summary').textContent = `Отказы: ${lost.length}`;
  $('#lost div').replaceChildren(...lost.map((lead) => h('p', {},
    h('button', { type: 'button', className: 'card-open', onclick: () => openLead(lead) }, lead.name),
    ` ${lead.source}${lead.lostReason ? `, ${lead.lostReason}` : ''}`)));

  $('#clients').replaceChildren(table(
    ['Клиент', 'Получено', 'Осталось', 'Поддержка в месяц', 'Часы', 'За час проекта'],
    leads.filter(({ reached }) => reached === 2)
      .map((lead) => ({ lead, money: leadMoney(lead) }))
      .sort((a, b) => b.money.received - a.money.received)
      .map(({ lead, money: own }) => [
        h('button', { type: 'button', className: 'card-open', onclick: () => openLead(lead) }, lead.name),
        rub(own.received), rub(own.due), rub(lead.stage === 'client' ? lead.monthly : 0), String(lead.hours || '—'), rub(own.perHour),
      ]),
    'Здесь появятся клиенты и их оплаты.',
  ));

  $('#channels').replaceChildren(table(
    ['Источник', 'Заявки', 'Клиенты', 'Доля клиентов', 'Потрачено', 'Цена заявки', 'Цена клиента', 'Получено'],
    channels(leads, spend).map((row) => [row.source, String(row.leads), String(row.clients), percent(row.conversion), rub(row.spent), rub(row.perLead), rub(row.perClient), rub(row.received)]),
    'Здесь появится сравнение источников.',
  ));

  $('#spend').hidden = !spend.length;
  $('#spend div').replaceChildren(table(['Источник', 'Дата', 'Сумма', ''],
    [...spend].sort((a, b) => b.date.localeCompare(a.date)).map((item) => [item.source, day(item.date), rub(item.amount),
      h('button', { type: 'button', className: 'quiet', ariaLabel: `Удалить расход ${item.source} ${rub(item.amount)}`, onclick: () => confirm('Удалить этот расход?') && commit({ spend: spend.filter(({ id }) => id !== item.id) }) }, 'Удалить')]), ''));

  $('#sources').replaceChildren(...[...new Set([...SOURCES, ...leads.map(({ source }) => source), ...spend.map(({ source }) => source)])].map((value) => h('option', { value })));
};

const paymentRow = (payment) => {
  const kind = h('select', { name: 'kind', ariaLabel: 'За что' }, h('option', { value: 'project' }, 'Проект'), h('option', { value: 'support' }, 'Поддержка'));
  kind.value = payment.kind;
  const row = h('div', { className: 'payment' },
    h('input', { type: 'date', name: 'date', value: payment.date, required: true, ariaLabel: 'Дата оплаты' }),
    h('input', { type: 'number', name: 'amount', value: payment.amount, min: 1, step: 1, required: true, placeholder: 'Сумма, ₽', ariaLabel: 'Сумма оплаты' }),
    kind,
    h('button', { type: 'button', className: 'quiet', onclick: () => row.remove() }, 'Убрать'));
  return row;
};

const syncReason = () => { $('#reason-field').hidden = $('#lead-form').elements.stage.value !== 'lost'; };

const openLead = (lead) => {
  editing = lead ?? { id: crypto.randomUUID(), createdAt: today(), stage: 'new', reached: 0, payments: [] };
  const form = $('#lead-form');
  form.reset();
  $('#lead-title').textContent = lead ? lead.name : 'Новая заявка';
  ['name', 'contact', 'source', 'createdAt', 'need', 'stage', 'lostReason', 'nextAction', 'nextDate'].forEach((key) => { form.elements[key].value = editing[key] ?? ''; });
  ['price', 'monthly', 'hours'].forEach((key) => { form.elements[key].value = editing[key] || ''; });
  $('#payments div').replaceChildren(...editing.payments.map(paymentRow));
  $('#delete-lead').hidden = !lead;
  syncReason();
  $('#lead-dialog').showModal();
};

$('#lead-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const { elements } = event.target;
  const text = (key) => elements[key].value.trim();
  const lead = moveLead({
    ...editing,
    ...Object.fromEntries(['name', 'contact', 'source', 'createdAt', 'need', 'lostReason', 'nextAction', 'nextDate'].map((key) => [key, text(key)])),
    ...Object.fromEntries(['price', 'monthly', 'hours'].map((key) => [key, Number(elements[key].value)])),
    payments: [...document.querySelectorAll('.payment')].map((row) => ({
      date: row.querySelector('[name=date]').value,
      amount: Number(row.querySelector('[name=amount]').value),
      kind: row.querySelector('[name=kind]').value,
    })),
  }, elements.stage.value);
  const exists = state.leads.some(({ id }) => id === lead.id);
  $('#lead-dialog').close();
  if (!(await commit({ leads: exists ? replaceLead(lead) : [...state.leads, lead] }))) $('#lead-dialog').showModal();
});

$('#spend-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const { source, date, amount } = event.target.elements;
  $('#spend-dialog').close();
  const item = { id: crypto.randomUUID(), source: source.value.trim(), date: date.value, amount: Number(amount.value) };
  if (!(await commit({ spend: [...state.spend, item] }))) $('#spend-dialog').showModal();
});

$('#add-lead').addEventListener('click', () => openLead());
$('#add-spend').addEventListener('click', () => {
  $('#spend-form').reset();
  $('#spend-form').elements.date.value = today();
  $('#spend-dialog').showModal();
});
$('#add-payment').addEventListener('click', () => $('#payments div').append(paymentRow({ date: today(), amount: '', kind: 'project' })));
$('#lead-form').elements.stage.addEventListener('change', syncReason);
$('#delete-lead').addEventListener('click', async () => {
  if (!confirm(`Удалить «${editing.name}» вместе с оплатами?`)) return;
  $('#lead-dialog').close();
  await commit({ leads: state.leads.filter(({ id }) => id !== editing.id) });
});
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));

$('#logout').addEventListener('click', async () => {
  const response = await fetch('/api/logout', { method: 'POST' }).catch(() => null);
  if (response?.ok) location.reload();
  else showError('Не удалось выйти. Сервер не отвечает.');
});

try {
  const response = await fetch('/api/data');
  if (!response.ok) throw new Error();
  state = await response.json();
  render();
} catch {
  $('#add-lead').disabled = true;
  $('#add-spend').disabled = true;
  showError('Не удалось загрузить данные. Проверьте сервер и обновите страницу.');
}
