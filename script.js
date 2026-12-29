const { contacts, legal, offer, sites, extras } = window.STUDIO;
const businesses = window.BUSINESSES;
const $ = (id) => document.getElementById(id);
const rub = (value) => `${value.toLocaleString('ru-RU')} ₽`;
const checked = (name) => document.querySelector(`[name=${name}]:checked`).value;
const extraInput = (id) => document.querySelector(`[name=extra][value=${id}]`);
const hasOffer = offer.left > 0;
let wantsCrm = false;

const radios = (name, items) => Object.entries(items).map(([id, title], index) =>
  `<label><input class="radio" type="radio" name="${name}" value="${id}" ${index ? '' : 'checked'}>${title}</label>`).join('');
const names = (items, key) => Object.fromEntries(Object.entries(items).map(([id, item]) => [id, item[key]]));

$('sites').innerHTML = radios('site', names(sites, 'name'));
$('businesses').insertAdjacentHTML('beforeend', radios('business', names(businesses, 'n')));
$('extras').insertAdjacentHTML('beforeend', Object.entries(extras).map(([id, extra]) =>
  `<label><input type="checkbox" name="extra" value="${id}">${extra.name}<span id="price-${id}"></span></label>`).join(''));

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const play = () => {
  delete $('window').dataset.wait;
  const { motion } = businesses[checked('business')];
  const art = $('window').querySelector('.site-hero svg');
  if (!motion || calm.matches) return;
  const started = performance.now();
  const frame = (now) => {
    if (!art.isConnected) return;
    const progress = Math.min(Math.max((now - started) / 1300, 0), 1);
    motion(art, 1 - (1 - progress) ** 3);
    if (progress < 1) requestAnimationFrame(frame);
  };
  frame(started);
};

const renderBusiness = () => {
  const business = businesses[checked('business')];
  $('window').innerHTML = `
    <div class="bar"><span>Пример, компания вымышленная</span><span class="copy">Копия сохранена</span></div>
    <div class="site">
      <div class="site-hero">
        <div class="site-nav"><b>${business.l}</b><span class="page">Услуги</span><span class="page">Цены</span><span class="page">О нас</span><span class="cart">Корзина: 2</span></div>
        <div class="pitch"><h3>${business.h}</h3><span class="text">${business.t}</span><span class="blank">Здесь будет ваш текст</span><span class="action">${business.b}</span></div>
        ${business.art}
      </div>
      <div class="rest">
        <div class="items">${business.i.map(([name, price]) => `<div>${name}<span class="price">${price}</span><span class="pick">В корзину</span></div>`).join('')}</div>
        <div class="slots"><b>${business.k}</b><u>10:00</u><u>12:30</u><u>16:00</u></div>
        <div class="lead-form"><span>Имя</span><span>Телефон</span><b>Отправить</b></div>
        <p class="address">${business.a}</p>
      </div>
    </div>
    <div class="crm"><b>Новая заявка в CRM</b>${business.crm}</div>`;
};

const estimate = () => {
  const id = checked('site');
  const site = sites[id];
  const included = site.includes ?? [];
  const chosen = Object.keys(extras).filter((extra) => extraInput(extra).checked);
  const added = chosen.filter((extra) => !included.includes(extra) && !extras[extra].monthly)
    .reduce((sum, extra) => sum + extras[extra].price, 0);
  const isOffer = hasOffer && id === 'landing';
  return {
    id, site, included, chosen, isOffer,
    total: `${site.from ? 'от ' : ''}${rub((isOffer ? offer.price : site.price) + added)}`,
    regular: rub(site.price + added),
  };
};

const message = () => {
  const { site, chosen, total } = estimate();
  return [
    'Здравствуйте! Хочу обсудить сайт.',
    `Бизнес: ${businesses[checked('business')].n}`,
    `Сайт: ${site.name}`,
    chosen.length && `Дополнительно: ${chosen.map((extra) => extras[extra].name).join(', ')}`,
    `Смета: ${total}${chosen.includes('support') ? ` и ${rub(extras.support.price)} в месяц` : ''}`,
  ].filter(Boolean).join('\n');
};

const telegram = contacts.telegram.replace('@', '');
const contactLink = (subject, text) => {
  if (contacts.email) return `mailto:${contacts.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  if (telegram) return `https://t.me/${telegram}?text=${encodeURIComponent(text)}`;
  if (contacts.phone) return `tel:${contacts.phone.replace(/[^+\d]/g, '')}`;
  return '#contacts';
};

const render = () => {
  const crm = extraInput('crm');
  const crmIncluded = (sites[checked('site')].includes ?? []).includes('crm');
  crm.disabled = crmIncluded;
  crm.checked = crmIncluded || wantsCrm;
  const { id, included, chosen, isOffer, total, regular } = estimate();
  Object.entries(extras).forEach(([extra, { price, monthly }]) => {
    $(`price-${extra}`).textContent = included.includes(extra) ? 'входит' : `${rub(price)}${monthly ? ' в месяц' : ''}`;
  });
  $('total').textContent = total;
  $('note').textContent = [
    chosen.includes('support') && `и ${rub(extras.support.price)} в месяц за поддержку`,
    isOffer && `Цена для первых трёх, дальше ${regular}`,
  ].filter(Boolean).join('\n');
  $('window').className = ['window', `b-${checked('business')}`, id, ...chosen.map((extra) => `with-${extra}`)].join(' ');
  $('discuss').href = contactLink('Сайт для моего бизнеса', message());
};

$('builder').addEventListener('change', ({ target }) => {
  if (target.value === 'crm') wantsCrm = target.checked;
  if (target.name === 'business') renderBusiness();
  render();
  if (target.name === 'business') {
    $('window').style.removeProperty('--start');
    play();
  }
});
$('builder').addEventListener('submit', (event) => event.preventDefault());

if (hasOffer) {
  $('offer').hidden = false;
  $('offer-title').textContent = `Первые три лендинга по ${rub(offer.price)}`;
  $('offer-left').textContent = `Свободно ${offer.left} из ${offer.total}.`;
  $('lamps').innerHTML = Array.from({ length: offer.total }, (_, index) => `<i class="${index < offer.left ? 'on' : ''}"></i>`).join('');
  $('take-offer').addEventListener('click', () => {
    document.querySelector('[name=site][value=landing]').checked = true;
    render();
    $('builder').scrollIntoView();
  });
}

const mails = {
  'Mail.ru': (to, subject, body) => `https://e.mail.ru/compose/?to=${to}&subject=${subject}&body=${body}`,
  'Яндекс': (to, subject, body) => `https://mail.yandex.ru/compose?to=${to}&subject=${subject}&body=${body}`,
  'Gmail': (to, subject, body) => `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${subject}&body=${body}`,
  'Почтовая программа': (to, subject, body) => `mailto:${to}?subject=${subject}&body=${body}`,
};
const openLetter = (subject, text, code) => {
  const update = () => {
    $('copied').textContent = '';
    const parts = [contacts.email, subject, $('letter-text').value].map(encodeURIComponent);
    [...$('mails').children].forEach((link) => { link.href = mails[link.textContent](...parts); });
  };
  $('by-telegram').hidden = !telegram;
  $('to-telegram').href = `https://t.me/${telegram}${code ? `?start=${code}` : ''}`;
  $('letter-email').textContent = contacts.email;
  $('letter-text').value = text;
  $('mails').replaceChildren(...Object.keys(mails).map((name) => Object.assign(document.createElement('a'),
    { textContent: name, ...(name === 'Почтовая программа' ? {} : { target: '_blank', rel: 'noopener' }) })));
  $('letter-text').oninput = update;
  update();
  $('letter').showModal();
  goal('letter_open');
};
const writeOnClick = (link, subject, text, code) => link.addEventListener('click', (event) => {
  if (!contacts.email) return;
  event.preventDefault();
  openLetter(subject, text(), code?.());
});
$('mails').addEventListener('click', ({ target }) => target.closest('a') && goal('mail_click'));
$('copy').addEventListener('click', async () => {
  goal('letter_copy');
  try {
    await navigator.clipboard.writeText(`${contacts.email}\n\n${$('letter-text').value}`);
    $('copied').textContent = 'Скопировано. Вставьте в письмо.';
  } catch {
    $('letter-text').select();
    $('copied').textContent = 'Не получилось скопировать. Текст выделен, скопируйте его вручную.';
  }
});
$('letter').addEventListener('click', ({ target }) => target === $('letter') && $('letter').close());
// Выбор для бота, см. order в bot/worker.js
const orderCode = () => {
  const { id, chosen, total } = estimate();
  return [checked('business'), id, chosen.join('_'), total.replace(/\D/g, '')].join('-');
};
writeOnClick($('discuss'), 'Сайт для моего бизнеса', message, orderCode);

const question = 'Здравствуйте! Чем занимаюсь: \nОткуда сейчас приходят клиенты: ';
const links = [
  contacts.email && [contacts.email, `mailto:${contacts.email}`],
  telegram && ['Telegram', `https://t.me/${telegram}`],
  contacts.phone && [contacts.phone, `tel:${contacts.phone.replace(/[^+\d]/g, '')}`],
].filter(Boolean);
if (links.length) {
  $('soon').hidden = true;
  $('ask').hidden = false;
  $('ask').href = contactLink('Вопрос о сайте', question);
  writeOnClick($('ask'), 'Вопрос о сайте', () => question);
  links.forEach(([text, href]) => {
    const item = document.createElement('li');
    const link = Object.assign(document.createElement('a'), { textContent: text, href });
    if (href.startsWith('mailto:')) writeOnClick(link, 'Вопрос о сайте', () => question);
    item.append(link);
    $('contact-list').append(item);
  });
}
if (legal) $('legal').textContent = legal;

// Ссылки со страниц ниш: /?business=auto&site=landing&extras=texts,booking
const query = new URLSearchParams(location.search);
['business', 'site'].forEach((name) => {
  const input = [...document.querySelectorAll(`[name=${name}]`)].find(({ value }) => value === query.get(name));
  if (input) input.checked = true;
});
(query.get('extras') ?? '').split(',').forEach((id) => { if (extras[id]) extraInput(id).checked = true; });
wantsCrm = extraInput('crm').checked;

renderBusiness();
render();
$('window').dataset.wait = '';
$('window').style.setProperty('--start', '.6s');
new IntersectionObserver((entries, observer) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  observer.disconnect();
  if ('wait' in $('window').dataset) play();
}, { threshold: 0.35 }).observe($('window'));
