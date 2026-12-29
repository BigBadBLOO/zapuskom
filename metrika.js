// Яндекс Метрика включается только на рабочем домене и только после согласия.
// trackLinks выключен намеренно: в ссылках на почту лежит текст заявки.
(() => {
  const ID = 116286077;
  const KEY = 'metrika';
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const write = (value) => { try { localStorage.setItem(KEY, value); } catch { /* выбор действует до закрытия страницы */ } };
  const live = location.hostname === 'zapuskom.ru';
  let started = false;

  const start = () => {
    if (started || !live) return;
    started = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    document.head.append(Object.assign(document.createElement('script'), { async: true, src: `https://mc.yandex.ru/metrika/tag.js?id=${ID}` }));
    window.ym(ID, 'init', { clickmap: true, accurateTrackBounce: true, trackLinks: false, webvisor: false });
  };
  window.goal = (name) => { if (started) window.ym(ID, 'reachGoal', name); };

  const ask = () => {
    if (document.querySelector('.consent')) return;
    const box = document.createElement('section');
    box.className = 'consent';
    box.setAttribute('aria-label', 'Согласие на Яндекс Метрику');
    box.innerHTML = `<p>Можно считать посещения через Яндекс Метрику? Она использует cookie. <a href="/privacy.html#metrika">Подробнее</a></p>
      <div><button type="button" value="yes">Разрешить</button><button type="button" value="no">Отказаться</button></div>`;
    box.addEventListener('click', ({ target }) => {
      if (target.tagName !== 'BUTTON') return;
      write(target.value);
      box.remove();
      if (target.value === 'yes') start();
      else if (started) location.reload();
    });
    document.body.append(box);
  };

  document.getElementById('metrika-choice')?.addEventListener('click', () => {
    try { localStorage.removeItem(KEY); } catch { /* нечего удалять */ }
    document.cookie.split('; ').map((pair) => pair.split('=')[0]).filter((name) => name.startsWith('_ym')).forEach((name) => {
      ['', '; domain=.zapuskom.ru', '; domain=zapuskom.ru'].forEach((domain) => { document.cookie = `${name}=; path=/; max-age=0${domain}`; });
    });
    ask();
  });

  const choice = read();
  if (choice === 'yes') start();
  else if (choice !== 'no') ask();
})();
