// Меню всього сайту. Новий документ – новий рядок у docs, новий розділ – новий об'єкт у ROZDILY.
// Світлини меню (img) стоять лише в меню: жодна не повторюється на сторінках. Автори – внизу головної.
// Звідси ж береться список документів на головній (елемент із data-dokumenty).
const ROZDILY = [
  { name: 'Мапи', img: 'semafory', pos: '50% 30%', docs: [['mapy', '1766–1955', '16 мап поверх сучасної']] },
  { name: 'Описи', img: 'nepomuk', pos: '50% 8%', docs: [
    ['opys-1489', '1489', 'Найдавніші імена, передрук'],
    ['opys-1672', '1672', 'Опис, 119 селян'],
    ['opys-1684', '1684', 'Опис, родини і їхній вік'],
    ['opys-1702', '1702', 'Опис, спустілий двір'],
    ['opys-1711', '1711', 'Опис, село меншає'],
    ['opys-1751', '1751', 'Церкви й монастир'],
    ['opys-1773', '1773', 'Хто жив над Тисою'],
    ['opys-1864', '1864', 'Місцеві назви'],
  ] },
  { name: 'Переписи', img: 'avtostantsiia', docs: [
    ['perepys-1715-1720', '1715', 'Переписи 1715 і 1720'],
    ['perepys-1828', '1828', 'Працівники маєтку'],
    ['perepys', '1921', 'Хати й родини'],
  ] },
  { name: 'Події', img: 'skeli-dovbusha', docs: [['napad-1750', '1750', 'Напад опришків']] },
  { name: 'Побут', img: 'bokorashi', docs: [
    ['budivli-1774', '1774', 'Казенні будинки'],
    ['pobut', '1796–1943', 'Як жили в Бичкові'],
  ] },
];

const page = location.pathname.split('/').pop().replace(/\.html$/, '');
const here = (href) => (href === page ? ' aria-current="page"' : '');
const row = ([href, year, name]) => `<li><a href="${href}"${here(href)}><b>${year}</b><span>${name}</span></a></li>`;

const bar = document.querySelector('.bar');
const open = bar.querySelector('[data-menu]');
const nav = document.createElement('nav');
nav.setAttribute('aria-label', 'Розділи');
nav.innerHTML = ROZDILY.map((r, i) => {
  const now = r.docs.some(([h]) => h === page);
  return r.docs.length === 1 ? `<a href="${r.docs[0][0]}"${now ? ' aria-current="page"' : ''}>${r.name}</a>`
    : `<button type="button" data-r="${i}" aria-haspopup="dialog"${now ? ' class="now"' : ''}>${r.name}</button>`;
}).join('');
open.before(nav);

const menu = document.createElement('dialog');
menu.className = 'menu';
menu.setAttribute('aria-label', 'Меню');
menu.innerHTML = `<div class="menu-top"><a class="brand" href="./">Великий Бичків</a><button type="button" class="button" data-close>Закрити</button></div>
  <div class="menu-grid">${ROZDILY.map((r) => `<section><img data-src="img/${r.img}.webp" alt=""${r.pos ? ` style="object-position:${r.pos}"` : ''}><h2>${r.name}</h2><ul>${r.docs.map(row).join('')}</ul></section>`).join('')}</div>`;
document.body.append(menu);

const show = (i) => {
  menu.querySelectorAll('img[data-src]').forEach((m) => { m.src = m.dataset.src; m.removeAttribute('data-src'); });
  menu.showModal();
  menu.querySelectorAll('section').forEach((s, k) => s.classList.toggle('on', k === i));
  if (i != null) menu.querySelectorAll('section')[i].querySelector('a').focus();
};
open.onclick = (e) => { e.preventDefault(); show(); };
nav.onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) show(+b.dataset.r); };
menu.addEventListener('click', (e) => { if (e.target.closest('[data-close], a')) menu.close(); });

const list = document.querySelector('[data-dokumenty]');
if (list) list.innerHTML = ROZDILY.flatMap((r) => r.docs).sort((a, b) => parseInt(a[1], 10) - parseInt(b[1], 10)).map(row).join('');
