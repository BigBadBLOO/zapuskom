// Собирает страницы /sayt/…, /uslugi/…, 404.html, sitemap.xml и блок на главной. Запуск: npm run seo
const fs = require('node:fs');
const path = require('node:path');
global.window = {};
require('../config.js');
require('../businesses.js');
const niches = require('./niches.cjs');
const services = require('./services.cjs');

const root = path.join(__dirname, '..');
const SITE = 'https://zapuskom.ru';
const V = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(/style\.css\?v=(\d+)/)[1];
const { contacts, legal, offer, sites, extras } = window.STUDIO;
const rub = (value) => `${String(value).replace(/\B(?=(\d{3})+$)/g, '\u00a0')}\u00a0₽`;
const hasOffer = offer.left > 0;
const landingPrice = hasOffer ? `${rub(offer.price)} для первых трёх, дальше ${rub(sites.landing.price)}.` : `${rub(sites.landing.price)}.`;
const vars = { landingPrice, company: `от ${rub(sites.company.price)}`, shop: `от ${rub(sites.shop.price)}`, texts: rub(extras.texts.price), crm: rub(extras.crm.price), booking: rub(extras.booking.price) };
const fill = (text) => text.replace(/\{(\w+)\}/g, (all, key) => { if (!vars[key]) throw new Error(`Нет значения ${all}`); return vars[key]; });
const siteName = { landing: 'Лендинг', company: 'Сайт компании', shop: 'Интернет-магазин' };
const sitePage = { landing: '/uslugi/lending/', company: '/uslugi/sayt-kompanii/', shop: '/uslugi/internet-magazin/' };
const priceOf = (id) => (id === 'landing' && hasOffer ? offer.price : sites[id].price);
const priceText = (id) => `${sites[id].from ? 'от ' : ''}${rub(priceOf(id))}`;
const json = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const list = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
const links = (items) => `<ul class="links">${items.map(([href, text]) => `<li><a href="${href}">${text}</a></li>`).join('')}</ul>`;
const studio = { '@type': 'Organization', '@id': `${SITE}/#studio`, name: 'Запуском', url: `${SITE}/` };

const page = ({ url, title, description, crumbs, body, data = [], index = true }) => {
  const trail = [['/', 'Главная'], ...crumbs];
  const breadcrumbs = { '@type': 'BreadcrumbList', itemListElement: trail.map(([href, name], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + href })) };
  const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  ${index ? `<link rel="canonical" href="${SITE}${url}">` : '<meta name="robots" content="noindex">'}
  <meta name="theme-color" content="#c3d5cb">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Запуском">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${SITE}${url}">
  <meta property="og:image" content="${SITE}/og.png">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/sofia-sans-condensed-cyrillic-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/style.css?v=${V}">
  ${index ? json({ '@context': 'https://schema.org', '@graph': [breadcrumbs, ...data] }) : ''}
</head>
<body class="seo">
  <header class="seo-top"><a href="/"><img class="logo" src="/logo.svg" alt="Запуском, на главную" width="196" height="48"></a><nav aria-label="Разделы"><a href="/uslugi/">Цены</a><a href="/sayt/">Для вашего бизнеса</a><a href="/#contacts">Контакты</a></nav></header>
  <main>
${body}
  </main>
  <footer class="seo-foot"><p>${legal}</p><p><a href="mailto:${contacts.email}">${contacts.email}</a> <a href="/privacy.html">Политика обработки персональных данных</a></p></footer>
  <script src="/metrika.js?v=${V}"></script>
</body>
</html>
`;
  const file = path.join(root, url.endsWith('/') ? `${url}index.html` : url);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
};
const crumbsHtml = (items) => `<p class="crumbs"><a href="/">Главная</a> / ${items.map(([href, name]) => (href ? `<a href="${href}">${name}</a>` : name)).join(' / ')}</p>`;
const faqHtml = (faq) => `<section class="seo-faq"><h2>Частые вопросы</h2>${faq.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('')}</section>`;
const faqData = (faq) => ({ '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const serviceData = (name, description, url, id) => ({ '@type': 'Service', name, description, url: SITE + url, provider: studio, areaServed: 'RU', offers: { '@type': 'Offer', priceCurrency: 'RUB', price: priceOf(id), url: SITE + url } });
const call = (href, text = 'Собрать такой сайт') => `<section class="seo-call"><h2>Соберите свой вариант и сразу увидите цену</h2><p>Разговор бесплатный. Если сайт вам не поможет, так и скажем.</p><a class="key" href="${href}">${text}</a></section>`;
const colors = ([bg, on, act, actText]) => `--c-bg:${bg};--c-on:${on};--c-act:${act};--c-act-on:${act === on && on !== '#fff' ? bg : (['#fff', '#ffe04a', '#ffd978', '#f3c9a5', '#fff06a', '#ff6b4a'].includes(act) ? actText : '#fff')}`;

const urls = ['/', '/sayt/', '/uslugi/', '/privacy.html'];

niches.forEach((niche, index) => {
  const url = `/sayt/${niche.slug}/`;
  urls.push(url);
  const paid = niche.extras.filter((id) => !(sites[niche.site].includes ?? []).includes(id));
  const total = priceOf(niche.site) + paid.reduce((sum, id) => sum + extras[id].price, 0);
  const from = sites[niche.site].from ? 'от ' : '';
  const href = niche.business ? `/?business=${niche.business}&amp;site=${niche.site}&amp;extras=${niche.extras.join(',')}#builder` : `/?site=${niche.site}&amp;extras=${niche.extras.join(',')}#builder`;
  const near = [1, 2, 3, 4].map((step) => niches[(index + step) % niches.length]);
  page({
    url, title: `${niche.title} — Запуском`, description: niche.description, crumbs: [['/sayt/', 'Для бизнеса'], [url, niche.name]],
    data: [serviceData(niche.title, niche.description, url, niche.site), faqData(niche.faq)],
    body: `    <div class="seo-hero ${niche.business ? `b-${niche.business}` : ''}"${niche.colors ? ` style="${colors(niche.colors)}"` : ''}>
      <div>${crumbsHtml([['/sayt/', 'Для бизнеса'], ['', niche.name]])}<h1>${niche.title}</h1><p class="lead">${niche.lead}</p><a class="action" href="${href}">Собрать и узнать цену</a></div>
      ${niche.business ? `<div class="seo-art">${window.BUSINESSES[niche.business].art}</div>` : ''}
    </div>
    <section><h2>Что должно быть на сайте</h2><div class="seo-must">${niche.must.map(([h, t]) => `<div><h3>${h}</h3><p>${t}</p></div>`).join('')}</div></section>
    <section class="seo-two"><div><h2>Какой сайт выбрать</h2><p>${niche.choice}</p><p>Подробнее: ${Object.keys(sitePage).map((id) => `<a href="${sitePage[id]}">${siteName[id].toLowerCase()}</a>`).join(', ')}.</p></div>
      <div class="seo-price"><h2>Сколько стоит</h2><table><tbody><tr><td>${siteName[niche.site]}</td><td>${priceText(niche.site)}</td></tr>${paid.map((id) => `<tr><td>${extras[id].name}</td><td>${rub(extras[id].price)}</td></tr>`).join('')}<tr><th scope="row">Итого</th><th>${from}${rub(total)}</th></tr></tbody></table><p>${niche.site === 'landing' && hasOffer ? `Лендинг за ${rub(offer.price)} — для первых трёх заказов, дальше ${rub(sites.landing.price)}. ` : ''}Домен и хостинг оплачиваются отдельно. Точную цену пишем в договоре.</p></div></section>
    <section><h2>Что обычно портит такой сайт</h2>${list(niche.mistakes)}</section>
    ${faqHtml(niche.faq)}
    ${call(href)}
    <section><h2>Сайты для другого бизнеса</h2>${links(near.map((item) => [`/sayt/${item.slug}/`, item.name]))}</section>`,
  });
});

services.forEach((service) => {
  const url = `/uslugi/${service.slug}/`;
  urls.push(url);
  const faq = service.faq.map(([q, a]) => [q, fill(a)]);
  const href = `/?site=${service.site}#builder`;
  const suited = niches.filter(({ site }) => site === service.site);
  page({
    url, title: `${service.title} — цена и состав | Запуском`, description: service.description, crumbs: [['/uslugi/', 'Цены'], [url, service.name]],
    data: [serviceData(service.title, service.description, url, service.site), faqData(faq)],
    body: `    <div class="seo-hero" style="${colors(service.colors)}"><div>${crumbsHtml([['/uslugi/', 'Цены'], ['', service.name]])}<h1>${service.title}</h1><p class="lead">${service.lead}</p><p class="seo-sum">${priceText(service.site)}</p>${service.site === 'landing' && hasOffer ? `<p>Для первых трёх заказов, дальше ${rub(sites.landing.price)}</p>` : ''}<a class="action" href="${href}">Собрать и узнать цену</a></div></div>
    <section class="seo-blocks">${service.blocks.map(([h, items]) => `<div><h2>${h}</h2>${list(items)}</div>`).join('')}</section>
    ${faqHtml(faq)}
    ${call(href, 'Собрать сайт')}
    <section><h2>${suited.length > 1 ? 'Кому обычно подходит' : 'Пример бизнеса'}</h2>${links(suited.map((item) => [`/sayt/${item.slug}/`, item.name]))}</section>`,
  });
});

page({
  url: '/sayt/', title: 'Создание сайтов для разного бизнеса — Запуском', description: 'Что нужно на сайте автосервиса, салона, кофейни, стоматологии, мастерской и другого малого бизнеса. Состав, ошибки и цены.', crumbs: [['/sayt/', 'Для бизнеса']],
  body: `    <div class="seo-hero seo-plain"><div>${crumbsHtml([['', 'Для бизнеса']])}<h1>Сайты для разного бизнеса</h1><p class="lead">Клиенту автосервиса важна цена работы, а гостю кофейни — меню и часы. Поэтому и сайты нужны разные. Выберите своё дело: расскажем, что на сайте должно быть, чего избегать и сколько это стоит.</p></div></div>
    <section class="seo-list">${niches.map((item) => `<a href="/sayt/${item.slug}/"><h2>${item.name}</h2><p>${item.description}</p></a>`).join('')}</section>
    <section><h2>Нет вашего бизнеса?</h2><p>Напишите, чем занимаетесь и откуда приходят клиенты. Скажем, нужен ли сайт и какой.</p>${links([['/#contacts', 'Написать'], ['/uslugi/', 'Посмотреть цены']])}</section>`,
});

const priceFaq = [
  ['Почему у одних сайт стоит 5 000 ₽, а у других 500 000 ₽?', 'Это разная работа. За небольшие деньги обычно ставят готовый шаблон и меняют в нём текст. В дорогом проекте есть исследование, индивидуальный дизайн, сложные функции и команда. Сравнивайте не цену, а список того, что вы получите.'],
  ['Какие платежи будут после запуска?', `Домен и хостинг вы оплачиваете напрямую их продавцам. Поддержка по желанию — ${rub(extras.support.price)} в месяц: резервные копии, контроль работы и час правок.`],
  ['Когда платить?', '50% перед стартом, после подписания договора. Остальные 50% — когда сайт готов и работает на вашем домене.'],
  ['Может ли цена вырасти?', 'Цена и список страниц записаны в договоре. Если захотите добавить новое, сначала согласуем цену и срок, и только потом начнём.'],
];
page({
  url: '/uslugi/', title: 'Сколько стоит создать сайт: цены на сайты под ключ — Запуском', description: 'Цены на лендинг, сайт компании и интернет-магазин. Что входит, что оплачивается отдельно и как не переплатить.', crumbs: [['/uslugi/', 'Цены']],
  data: [faqData(priceFaq)],
  body: `    <div class="seo-hero seo-plain"><div>${crumbsHtml([['', 'Цены']])}<h1>Сколько стоит создать сайт</h1><p class="lead">Цена зависит от трёх вещей: сколько разных страниц нужно, что на них должен делать посетитель и кто готовит тексты. Ниже наши цены без «по запросу».</p></div></div>
    <section class="seo-list">${services.map((item) => `<a href="/uslugi/${item.slug}/"><h2>${item.name}</h2><p class="seo-sum">${priceText(item.site)}</p><p>${item.lead}</p></a>`).join('')}</section>
    <section class="seo-two"><div><h2>Что оплачивается отдельно</h2><p>${hasOffer ? `Лендинг стоит ${rub(offer.price)} для первых трёх заказов, дальше ${rub(sites.landing.price)}. ` : ''}Связь с CRM уже входит в сайт компании и магазин.</p><p>Домен и хостинг оформляются на вас. Их цена зависит от продавца, смотрите сразу на стоимость продления, а не первого года.</p></div>
      <div class="seo-price"><h2>Дополнительно</h2><table><tbody>${Object.values(extras).map((item) => `<tr><td>${item.name}</td><td>${rub(item.price)}${item.monthly ? ' в месяц' : ''}</td></tr>`).join('')}</tbody></table></div></section>
    <section><h2>Как не переплатить</h2>${list(['Начните с задачи: что должен сделать посетитель. Половина функций после этого отпадает.', 'Сделайте сначала главные страницы. Остальные можно добавить, когда станет понятно, что ищут клиенты.', 'Проверьте, на кого оформлены домен и хостинг. Если на подрядчика, уйти от него будет трудно и дорого.', 'Попросите записать в договор список страниц, число кругов правок и что вам передадут в конце.'])}</section>
    ${faqHtml(priceFaq)}
    ${call('/#builder', 'Собрать сайт')}`,
});

page({ url: '/404.html', index: false, title: 'Страница не найдена — Запуском', description: 'Такой страницы нет.', crumbs: [], body: `    <div class="seo-hero seo-plain"><div><h1>Такой страницы нет</h1><p class="lead">Возможно, адрес изменился или в нём опечатка.</p>${links([['/', 'На главную'], ['/uslugi/', 'Цены'], ['/sayt/', 'Сайты для бизнеса']])}</div></div>` });

const block = `<!-- seo:start, собирает npm run seo -->
    <section class="home-seo">
      <h2>Создание сайтов для малого бизнеса</h2>
      <p>Делаем сайты под ключ: от одной страницы для мастера до магазина с оплатой. Работаем удалённо по всей России, цену и список страниц записываем в договор.</p>
      <div class="home-services">${services.map((item) => `<a href="/uslugi/${item.slug}/"><h3>${item.name}</h3><b>${priceText(item.site)}</b><p>${item.lead}</p></a>`).join('')}</div>
      <h3>Что нужно на сайте вашего бизнеса</h3>
      ${links([...niches.map((item) => [`/sayt/${item.slug}/`, item.name]), ['/uslugi/', 'Сколько стоит сайт']])}
    </section>
    <!-- seo:end -->`;
const home = path.join(root, 'index.html');
const html = fs.readFileSync(home, 'utf8');
if (!/<!-- seo:start[\s\S]*<!-- seo:end -->/.test(html)) throw new Error('В index.html нет меток seo');
fs.writeFileSync(home, html.replace(/<!-- seo:start[\s\S]*<!-- seo:end -->/, () => block));
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${SITE}${url}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Страниц в карте сайта: ${urls.length}`);
