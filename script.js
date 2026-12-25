const { contacts, legal, sites, extras } = window.STUDIO;
const $ = (id) => document.getElementById(id);
const rub = (value) => `${value.toLocaleString('ru-RU')} ₽`;

const option = (type, name, item, note, price) => {
  const label = document.createElement('label');
  label.className = 'option';
  const input = Object.assign(document.createElement('input'), { type, name, value: item.id });
  const text = document.createElement('span');
  text.className = 'option-name';
  text.textContent = item.name;
  if (note) {
    const small = document.createElement('small');
    small.textContent = note;
    text.append(small);
  }
  const cost = document.createElement('span');
  cost.className = 'option-price';
  cost.textContent = price;
  label.append(input, text, cost);
  return label;
};

sites.forEach((site, index) => {
  const row = option('radio', 'site', site, site.note, `${site.from ? 'от ' : ''}${rub(site.price)}`);
  row.querySelector('input').checked = index === 0;
  $('sites').append(row);
});
extras.forEach((extra) => {
  $('extras').append(option('checkbox', 'extra', extra, '', ''));
});

const read = () => {
  const site = sites.find(({ id }) => id === document.querySelector('[name=site]:checked').value);
  const included = site.includes ?? [];
  const chosen = extras.filter(
    ({ id }) => !included.includes(id) && document.querySelector(`[name=extra][value=${id}]`).checked,
  );
  const sum = (list) => list.reduce((total, { price }) => total + price, 0);
  return {
    site,
    included,
    chosen,
    total: `${site.from ? 'от ' : ''}${rub(site.price + sum(chosen.filter((extra) => !extra.monthly)))}`,
    monthly: sum(chosen.filter((extra) => extra.monthly)),
  };
};

const render = () => {
  const { included, total, monthly } = read();
  extras.forEach((extra) => {
    const input = document.querySelector(`[name=extra][value=${extra.id}]`);
    const isIncluded = included.includes(extra.id);
    input.disabled = isIncluded;
    input.closest('label').querySelector('.option-price').textContent = isIncluded
      ? 'входит'
      : `${rub(extra.price)}${extra.monthly ? ' в месяц' : ''}`;
  });
  $('total').textContent = total;
  $('monthly').textContent = monthly ? `и ${rub(monthly)} в месяц` : '';
  $('status').textContent = '';
};

const summary = () => {
  const { site, chosen, total, monthly } = read();
  return [
    'Здравствуйте! Хочу обсудить сайт.',
    `Тип: ${site.name}`,
    chosen.length && `Дополнительно: ${chosen.map(({ name }) => name.toLowerCase().replace('crm', 'CRM')).join(', ')}`,
    `Смета: ${total}${monthly ? ` и ${rub(monthly)} в месяц` : ''}`,
  ].filter(Boolean).join('\n');
};

$('estimate').addEventListener('change', render);
$('estimate').addEventListener('submit', (event) => event.preventDefault());
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(summary());
    $('status').textContent = 'Смета скопирована. Вставьте её в сообщение.';
  } catch {
    $('status').textContent = 'Не удалось скопировать. Сделайте снимок экрана со сметой.';
  }
});

const links = [
  contacts.telegram && ['Telegram', `https://t.me/${contacts.telegram.replace('@', '')}`],
  contacts.phone && [contacts.phone, `tel:${contacts.phone.replace(/[^+\d]/g, '')}`],
  contacts.email && [contacts.email, `mailto:${contacts.email}`],
].filter(Boolean);

if (links.length) {
  $('contact-note').textContent = 'Скопируйте смету и отправьте её нам или просто опишите задачу своими словами.';
  links.forEach(([text, href]) => {
    const item = document.createElement('li');
    item.append(Object.assign(document.createElement('a'), { textContent: text, href }));
    $('contact-list').append(item);
  });
}
if (legal) $('legal').textContent = legal;

render();
