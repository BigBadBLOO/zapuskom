{
const tread = (x, at) => `<g transform="translate(${x})"><g class="roll" style="--at:${at}s">${Array.from({ length: 16 }, (_, i) => `<path transform="translate(0 ${i * 40 - 40})" d="M0 24L34 4V26L0 46zM40 2H56V24H40zM62 4L96 24V46L62 26z"/>`).join('')}</g></g>`;
const shades = ['#7a2410', '#b84a1c', '#d9702f', '#9a3413', '#c95a24', '#eb9450'];
const strand = (i, curl) => {
  const offset = (i / 45) * 2 - 1;
  return `M${Array.from({ length: 49 }, (_, j) => {
    const t = j / 48;
    const turn = t * 8.2 * curl + 0.5;
    const width = 92 * (1 - 0.55 * t * t);
    const x = 260 + Math.sin(turn) * (96 - 26 * t) + offset * width * Math.cos(turn * 0.98 + offset * 0.35);
    const y = -50 + t * 600 + offset * width * 0.55 * Math.sin(turn);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('L')}`;
};
const lock = () => Array.from({ length: 46 }, (_, i) => `<path stroke="${shades[(i * 5) % 6]}" d="${strand(i, 1)}"/>`).join('');
const lines = (d, start, step) => d.split('M').filter(Boolean).map((part, i) =>
  `<path class="draw" pathLength="1" style="--at:${(start + i * step).toFixed(2)}s" d="M${part}"/>`).join('');
window.BUSINESSES = {
repair:{n:'Ремонт',l:'Ровно',h:'Ремонт с ценой до начала работ',t:'Пришлите план квартиры, посчитаем работы и материалы.',b:'Рассчитать ремонт',k:'Замер в субботу',crm:'Квартира 54 м², под ключ',a:'Садовая, 12. Каждый день с 9 до 20',
 art:`<svg viewBox="0 0 560 440" aria-hidden="true"><g fill="none" stroke="#fff"><g stroke-width="10">${lines('M70 60H510V390H330M250 390H70V60M250 60V170M250 235V290H70M250 290H290M355 290H510M355 290V235M355 170V60', 0, .07)}</g><g stroke-width="2">${lines('M250 390a80 80 0 0 1 80-80V390M250 170a65 65 0 0 0-65 65H250M355 170a65 65 0 0 0-65 65h65M290 290a65 65 0 0 1 65-65', .5, .06)}${lines('M84 74h96v120H84zM84 74h96v34H84zM92 80h36v22H92zM136 80h36v22h-36zM376 74h120v44H376zM376 74h40v44h-40zM400 140h72v48h-72zM84 340h100v38H84zM96 348h30v22H96zM464 236a18 22 0 1 0 1 0zM376 340h52v38h-52zM440 340h56v38h-56zM384 348h36v22h-36zM270 74h70v26h-70z', .55, .03)}${lines('M70 22H510M250 14v16M355 14v16M70 14v16M510 14v16M30 60V390M22 60h16M22 290h16M22 390h16', .9, .04)}</g></g><g class="fade" style="--at:1.25s" fill="#fff" font-size="15" font-family="Golos" text-anchor="middle"><text x="160" y="15">3 600</text><text x="302" y="15">2 100</text><text x="432" y="15">3 100</text><text transform="translate(18 175) rotate(-90)">4 600</text><text transform="translate(18 340) rotate(-90)">2 000</text><text x="118" y="262">16,5 м²</text><text x="432" y="225">14,2 м²</text><text x="302" y="140">9,6 м²</text></g></svg>`,
 i:[['Ванная','от 180 000 ₽'],['Кухня','от 220 000 ₽'],['Вся квартира','от 9 000 ₽/м²']]},
furniture:{n:'Мебель',
 motion:(art, progress) => {
  const scale = 0.45 + 0.55 * progress;
  art.style.setProperty('--scale', scale);
  art.querySelector('.size').textContent = (Math.round(scale * 180) * 10).toLocaleString('ru-RU', { useGrouping: 'always' });
 },
 l:'Дубрава',h:'Столы из дуба под ваш размер',t:'Приедем на замер, покажем образцы и назовём цену до начала работы.',b:'Рассчитать стол',k:'Замер в субботу',crm:'Стол 180 × 90, дуб',a:'Заводская, 4. Пн–сб с 10 до 19',
 art:`<svg viewBox="0 0 900 250" aria-hidden="true"><defs><filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006 .22" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 .36 0 0 0 0 .19 0 0 0 0 .07 0 2.6 0 0 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter><filter id="grain-leg" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".2 .008" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 .36 0 0 0 0 .19 0 0 0 0 .07 0 2.6 0 0 -1.05"/><feComposite in2="SourceGraphic" operator="in"/></filter></defs><path fill="#6f2413" d="M0 236h900v14H0z"/><g class="stretch"><path fill="#b97f43" d="M150 88h600v26H150z"/><path fill="#d9a566" d="M130 62h640l-8 28H138z"/><path filter="url(#grain)" d="M130 62h640l-8 28H138zM150 88h600v26H150z"/></g><g class="leg-left"><path fill="#c98f50" d="M160 90h46l-22 146h-22z"/><path filter="url(#grain-leg)" d="M160 90h46l-22 146h-22z"/></g><g class="leg-right"><path fill="#c98f50" d="M694 90h46l-2 146h-22z"/><path filter="url(#grain-leg)" d="M694 90h46l-2 146h-22z"/></g><path class="stretch" fill="#6f2413" opacity=".45" d="M206 114h488v6H206z"/><g stroke="#fff" fill="none" stroke-width="1.5"><path class="stretch" vector-effect="non-scaling-stroke" d="M130 34H770M130 26v16M770 26v16"/><path d="M826 62V236M818 62h16M818 236h16"/></g><g fill="#fff" font-family="Literata" font-size="17"><text class="size" x="450" y="26" text-anchor="middle">1 800</text><text x="838" y="154">750</text></g></svg>`,
 i:[['Обеденный','48 000 ₽'],['Рабочий','36 000 ₽'],['Журнальный','19 000 ₽']]},
coffee:{n:'Кофейня',l:'Полдень',h:'Закажите кофе по дороге',t:'Выберите напиток и время. Когда придёте, он будет готов.',b:'Открыть меню',k:'Столик на завтра',crm:'Столик на двоих, 12:30',a:'Речная, 8. Каждый день с 8 до 22',
 art:`<svg viewBox="0 0 560 560" aria-hidden="true"><defs><radialGradient id="crema"><stop offset=".55" stop-color="#8a4518"/><stop offset=".86" stop-color="#6b300f"/><stop offset="1" stop-color="#3a1410"/></radialGradient></defs><circle cx="280" cy="280" r="276" fill="#fff3d6"/><circle cx="280" cy="280" r="214" fill="#f0dcae"/><path fill="#fff" d="M430 398l74 62a28 28 0 0 1-40 40l-74-68z"/><circle cx="280" cy="280" r="190" fill="#fff"/><circle cx="280" cy="280" r="166" fill="url(#crema)"/><g fill="#f6dfb4"><path class="pour" d="M280 400C190 350 168 290 178 236c8-42 66-56 102-14 36-42 94-28 102 14 10 54-12 114-102 164z"/></g><g fill="none" stroke="#8a4518" stroke-width="9" stroke-linecap="round">${lines('M280 366C222 330 200 292 206 256M280 366c58-36 80-74 74-110M280 330c-34-24-48-48-46-74M280 330c34-24 48-48 46-74M280 292v-42', .75, .1)}</g></svg>`,
 i:[['Капучино','260 ₽'],['Круассан','190 ₽'],['Зерно, 250 г','890 ₽']]},
auto:{n:'Автосервис',l:'Колея',h:'Запишитесь на ремонт без звонка',t:'Укажите машину и проблему, выберите свободное время.',b:'Выбрать время',k:'Свободно завтра',crm:'Замена масла, 12:30',a:'Объездная, 31. Каждый день с 9 до 21',
 art:`<svg viewBox="0 0 520 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="rotate(24 260 220)" fill="#14161a">${tread(130, 0)}${tread(330, 0.18)}</g></svg>`,
 i:[['Замена масла','1 200 ₽'],['Шиномонтаж','2 800 ₽'],['Диагностика','1 500 ₽']]},
beauty:{n:'Салон красоты',
 motion:(art, progress) => art.querySelectorAll('path').forEach((path, i) => path.setAttribute('d', strand(i, 0.12 + 0.88 * progress))),
 l:'Локон',h:'Запишитесь к своему мастеру',t:'Выберите услугу, мастера и время. Накануне напомним о записи.',b:'Записаться',k:'Свободно в пятницу',crm:'Стрижка, пятница, 12:30',a:'Липовая, 5. Каждый день с 10 до 21',
 art:`<svg viewBox="0 0 520 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">${lock()}</g></svg>`,
 i:[['Стрижка','от 2 500 ₽'],['Укладка','от 1 800 ₽'],['Сертификат','3 000 ₽']]}};
}
