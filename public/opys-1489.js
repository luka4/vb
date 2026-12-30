// Сторінка /opys-1489: імена з дев'яти списків за книгою Белая 1943 року. Це передрук, а не прочитання оригіналів
import { $, chip, count, el, external, figure, fold, hits, latin, lit, opysChips, opysRows, OPYSY, ranked, showTab, similar, toDoc, wireTabs, words } from './perepys-spilne.js';

const BOOK = 'https://adatbank.ro/html/alcim_pdf3409.pdf';
const opys = (y, text = `опис ${y} року`) => el('a', { href: `opys-${y}` }, text);
const census = (text) => el('a', { href: 'perepys-1715-1720' }, text);
/* t – роки, page – сторінка книги, src – джерело, як його позначив Белай, what – що це за документ */
const LISTS = {
  1489: { t: '1489', page: 127, src: 'L. o. lt. 28.', what: ['Акт 1489 року з архіву Лелеського монастиря.'] },
  1548: { t: '1548–1550', page: 128, src: 'Dl. 18.616, L. o. lt. Prot. XI. 22.', what: ['Справа про землі біля Чорної Тиси. Бичківці в ній свідчили, тож це, мабуть, імена свідків.'] },
  1571: { t: '1571', page: 128, src: 'Dec. B. 1018.', what: ['Реєстр десятини, яку збирали в селах Бичківського маєтку.'] },
  1572: { t: '1572–1575', page: 128, src: '1572. Dec. B. 1020., 1574. u. o., 1575. U. et C. 107:1.', fresh: true, what: ['Реєстри 1572, 1574 і 1575 років.'] },
  1605: { t: '1605', page: 128, src: 'A. 2684.', what: ['Реєстр державного податку. Чому тут лише семеро, книга не пояснює.'] },
  1678: { t: '1678', page: 128, src: 'U. et C. 148:31.', what: ['Опис Бичківського маєтку.'] },
  1672: { t: '1672–1696', page: 129, src: '1672. 149:19., 1680. 148:32., 1684. 148:37., 1696. 148:12.', fresh: true,
    what: ['Описи 1672, 1680, 1684 і 1696 років. Прочитання зі сканів є на сайті: ', opys(1672), ' і ', opys(1684), '.'] },
  1715: { t: '1715', page: 129, src: 'CR', what: ['Державний перепис. Прочитання зі скана є на сайті: ', census('перепис 1715 року'), '.'] },
  1720: { t: '1720', page: 129, src: 'CR', fresh: true, what: ['Державний перепис. Прочитання зі скана є на сайті: ', census('перепис 1720 року'), '.'] },
};
const ORDER = ['1489', '1548', '1571', '1572', '1605', '1678', '1672', '1715', '1720'];
const FRESH = 'Белай виписав лише імена, яких не було в попередньому списку.';

const [older, y1828, { houses }, ...opysy] = await Promise.all(['data/perepys-1715-1720.json', 'data/perepys-1828.json', 'data/perepys.json', ...OPYSY.map((y) => `data/opys-${y}.json`)].map((u) => fetch(u).then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}))).catch((e) => {
  $('status').textContent = 'Не вдалося завантажити імена. Оновіть сторінку.';
  throw e;
});
$('status').hidden = true;
const book = opysy.find((o) => o.year === 1489);
const all = [...book.people, ...book.later];

const nNames = (n) => count(n, 'ім’я', 'імені', 'імен');
const nHouses = (n) => count(n, 'будинок', 'будинки', 'будинків');
const GROUPS = { w: 'вдова або дружина', p: 'священник', r: 'втікач, живе в Трансильванії' };

all.forEach((p, i) => {
  p.id = `${p.y}-${i + 1}`;
  p.find = words(`${p.ua} ${p.orig} ${latin(p.ua)} ${p.fam} ${latin(p.fam)} ${p.also ?? ''} ${p.also ? latin(p.also) : ''} ${GROUPS[p.g] ?? ''}`);
});
const byId = new Map(all.map((p) => [p.id, p]));
const families = [...new Set(all.map((p) => p.fam).filter(Boolean))].map((fam) => {
  const here = all.filter((p) => p.fam === fam);
  const owned = houses.filter((h) => h.sur === fam).length;
  return {
    fam, here, maybe: here.every((p) => p.maybe), old: older.map((l) => l.people.filter((p) => p.fam === fam)),
    mid: y1828.flatMap((l) => l.people).filter((p) => p.fam === fam), owned,
  };
});
const familyOf = new Map(families.map((f) => [f.fam, f]));
const link = (page, key, fam, text) => el('a', { href: `${page}?${key}=${encodeURIComponent(fam)}` }, text);
// Лише власники будинків: серед мешканців Ференц чи Томаш – це здебільшого імена, а не прізвища
const link1921 = (f) => link('perepys', 'sur', f.fam, nHouses(f.owned));
const SORTS = { '': 'Як у книзі', abc: 'За прізвищем' };

/* ---------- Стан. Він увесь в адресі, тому працюють «Назад» і закладки ---------- */
const BLANK = { tab: 'search', q: '', y: '', sort: '', fam: '', dim: '' };
const TABS = ['search', 'charts', 'notes', 'about'];
const S = { ...BLANK };
function read() {
  const p = new URLSearchParams(location.search);
  for (const k in BLANK) S[k] = p.get(k) ?? BLANK[k];
  if (!TABS.includes(S.tab)) S.tab = 'search';
  if (!LISTS[S.y]) S.y = '';
  if (!(S.sort in SORTS)) S.sort = '';
  if (!byId.has(S.dim)) S.dim = '';
}
function go(change, push = true) {
  Object.assign(S, change);
  const p = new URLSearchParams();
  for (const k in BLANK) if (S[k] !== BLANK[k]) p.set(k, S[k]);
  history[push ? 'pushState' : 'replaceState'](null, '', p.size ? `?${p}` : location.pathname);
  render();
}
const show = (change) => { go({ ...BLANK, ...change }); toDoc(); };

/* ---------- Пошук ---------- */
const lastFirst = (p) => (p.fam || 'яяя') + p.ua;
function query() {
  const tokens = words(S.q).split(' ').filter(Boolean);
  const base = all.filter((p) => (!S.y || p.y === S.y) && (!S.fam || p.fam === S.fam));
  // Спершу початок слова, і лише якщо нічого немає – будь-яка частина слова
  let found = base.filter((p) => tokens.every((t) => p.find.includes(` ${t}`)));
  if (!found.length && tokens.length) found = base.filter((p) => tokens.every((t) => p.find.includes(t)));
  return { tokens, found: S.sort ? found.toSorted((a, b) => lastFirst(a).localeCompare(lastFirst(b), 'uk')) : found };
}
const personLink = (p) => {
  const b = el('button', { type: 'button', className: 'link' }, p.ua);
  b.onclick = () => { go({ tab: 'search', dim: p.id }); toDoc(); };
  return b;
};

function inside(p) {
  const row = (name, ...value) => el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, value.flat()));
  const list = LISTS[p.y], page = p.page ?? list.page;
  const rows = [row('У книзі', el('span', { lang: 'la' }, p.orig)), row('Список', list.t), row('Джерело за Белаєм', el('span', { lang: 'la' }, list.src))];
  if (p.g) rows.push(row('Хто це', GROUPS[p.g]));
  const f = familyOf.get(p.fam), sign = p.maybe ? '≈ ' : '';
  if (f) {
    for (const y of ORDER) {
      const kin = f.here.filter((x) => x !== p && x.y === y);
      if (kin.length) rows.push(row(`Те саме прізвище, ${LISTS[y].t}`, sign || kin.every((x) => x.maybe) ? '≈ ' : '', kin.flatMap((x, i) => [i ? ', ' : '', personLink(x)])));
    }
    // Нижче – те, що прочитано зі сканів самих документів
    rows.push(...opysRows(opysy, p, (name, ...v) => row(name.replace(',', ', опис'), ...v), 1489));
    older.forEach((l, i) => {
      if (f.old[i].length) rows.push(row(`Те саме прізвище, перепис ${l.year}`, sign, link('perepys-1715-1720', 'fam', p.fam, f.old[i].map((x) => x.ua).join(', '))));
    });
    if (f.mid.length) rows.push(row('Те саме прізвище, перепис 1828', sign, link('perepys-1828', 'fam', p.fam, f.mid.map((x) => x.ua).join(', '))));
    if (f.owned) rows.push(row('Те саме прізвище, перепис 1921', `${sign}${f.fam}: `, link1921(f)));
  }
  return el('div', { className: 'inside' }, el('table', { className: 'facts' }, el('tbody', {}, rows)),
    p.note ? el('p', { className: 'note' }, p.note) : null,
    el('div', { className: 'links' }, external(`${BOOK}#page=${page - 115}`, `Книга Белая, с. ${page}`)));
}

function card(p, tokens, open) {
  const d = el('details', { className: 'house' }, el('summary', {},
    el('span', {}, el('b', {}, lit(p.ua, tokens)), el('span', { className: 'sub', lang: 'la' }, lit(p.orig, tokens))),
    el('span', { className: 'ppl' }, LISTS[p.y].t, p.g ? el('span', { className: 'sub' }, { w: 'вдова', p: 'священник', r: 'втікач' }[p.g]) : null)));
  const fill = () => { if (d.children.length < 2) d.append(inside(p)); };
  if (open) { fill(); d.open = true; }
  d.addEventListener('toggle', () => d.open && fill());
  return d;
}

const vocabulary = [...new Set(all.flatMap((p) => [p.fam, ...p.ua.replace(/\s*\[\?\]|,/g, '').split(' ')]).filter((w) => w.length > 2))].map((w) => [w, fold(w)]);
const QUICK = ['Священник', 'Втікач', 'Кадар', 'Шанта', 'Боднар', 'Орос', 'Пап', 'Величко', 'Вдова'];
function hints() {
  const t = fold(S.q.trim());
  if (S.dim || S.fam) return [];
  if (!t) return [el('span', {}, 'Наприклад:'), ...QUICK.map((s) => chip(s, () => go({ q: s })))];
  if (t.length < 2) return [];
  const to = (path) => () => location.assign(`${path}?q=${encodeURIComponent(S.q.trim())}`);
  const early = older.map((l) => [l.year, hits(l.people, t)]).filter(([, n]) => n);
  const mid = hits(y1828.flatMap((l) => l.people), t);
  const later = houses.filter((h) => fold(h.sur).startsWith(t)).length;
  return [
    ...opysChips(opysy, t, S.q, 1489),
    early.length ? chip(`Є і в переписах ${early.map(([y, n]) => `${y} (${n})`).join(', ')} →`, to('perepys-1715-1720')) : null,
    mid ? chip(`Є і в переписі 1828 (${mid}) →`, to('perepys-1828')) : null,
    later ? chip(`Є і в переписі 1921 року (${nHouses(later)}) →`, to('perepys')) : null,
  ].filter(Boolean);
}
function renderSearch() {
  for (const k of ['q', 'y', 'sort']) if ($(k).value !== S[k]) $(k).value = S[k];
  $('hints').replaceChildren(...hints());
  $('filters').hidden = $('tune').hidden = !!S.dim;
  $('tune').textContent = S.y ? 'Список і порядок (1)' : 'Список і порядок';
  if (S.dim) {
    $('count').textContent = `Передрук 1943 року, список: ${LISTS[byId.get(S.dim).y].t}`;
    $('active').replaceChildren(chip(S.q || S.y || S.fam ? '← До результатів пошуку' : '← До всіх імен', () => go({ dim: '' })));
    $('list').replaceChildren(card(byId.get(S.dim), [], true));
    return;
  }
  const { found, tokens } = query();
  $('active').replaceChildren(...[
    S.fam && chip(`Прізвище: ${S.fam} ✕`, () => go({ fam: '' }), '', `Прибрати фільтр: прізвище ${S.fam}`),
    (S.q || S.y || S.fam) && chip('Скинути все', () => go(BLANK)),
  ].filter(Boolean));
  if (!found.length) {
    $('count').textContent = 'Нічого не знайдено.';
    const alike = tokens.length === 1 ? similar(S.q, vocabulary) : [];
    $('list').replaceChildren(el('div', { className: 'empty' },
      alike.length ? el('div', { className: 'chips' }, el('span', {}, 'Можливо, ви шукали:'), alike.map((w) => chip(w, () => go({ q: w }))))
        : el('p', {}, 'Спробуйте лише початок прізвища, написання латинкою або приберіть фільтри.')));
    return;
  }
  $('count').textContent = nNames(found.length);
  const cards = (l) => l.map((p) => card(p, tokens, found.length <= 2));
  $('list').replaceChildren(...(S.sort ? cards(found) : ORDER.flatMap((y) => {
    const l = found.filter((p) => p.y === y);
    return l.length ? [el('h2', { className: 'group' }, LISTS[y].t), el('p', { className: 'lead' }, LISTS[y].what.map((x) => x.cloneNode?.(true) ?? x), LISTS[y].fresh ? ` ${FRESH}` : ''), ...cards(l)] : [];
  })));
}

/* ---------- Графіки ---------- */
const EARLY = ['1489', '1548', '1571', '1572', '1605'];
function familyTable() {
  const early = (f) => f.here.some((p) => EARLY.includes(p.y));
  const later = (f) => f.here.some((p) => !EARLY.includes(p.y)) || f.old.some((l) => l.length) || opysy.some((o) => o !== book && o.people.some((p) => p.fam === f.fam)) || f.owned;
  const rows = families.filter((f) => early(f) && later(f)).sort((a, b) => b.here.length - a.here.length || a.fam.localeCompare(b.fam, 'uk'));
  const head = el('thead', {}, el('tr', {}, ['Прізвище', ...ORDER.map((y) => LISTS[y].t), '1921'].map((t) => el('th', { scope: 'col' }, t))));
  return el('div', { className: 'scroll' }, el('table', {}, head, el('tbody', {}, rows.map((f) => {
    const b = el('button', { type: 'button', className: 'link' }, f.fam);
    b.onclick = () => show({ fam: f.fam });
    return el('tr', {}, el('td', {}, f.here.some((p) => p.maybe) ? '≈ ' : '', b), ORDER.map((y) => el('td', {}, String(f.here.filter((p) => p.y === y).length || ''))),
      el('td', {}, f.owned ? link1921(f) : null));
  }))));
}
let drawn = false;
function renderCharts() {
  if (drawn) return;
  drawn = true;
  const tile = (v, t) => el('div', {}, el('strong', {}, String(v)), el('span', {}, t));
  const early = all.filter((p) => EARLY.includes(p.y)).length;
  $('tiles').replaceChildren(tile(all.length, 'імен у дев’яти списках'), tile(early, 'імен, старших за 1672 рік'), tile(all.filter((p) => p.g === 'r').length, 'втікачів 1678 року'), tile(1489, 'найдавніший список'));
  const sizes = ORDER.map((y) => {
    const n = all.filter((p) => p.y === y).length;
    return [LISTS[y].t, n, `${nNames(n)}\n${LISTS[y].t}${LISTS[y].fresh ? ', лише нові' : ''}`];
  });
  const top = families.filter((f) => f.here.length > 5).sort((a, b) => b.here.length - a.here.length || a.fam.localeCompare(b.fam, 'uk'))
    .map((f) => [f.fam, f.here.length, `${nNames(f.here.length)}\n${ORDER.filter((y) => f.here.some((p) => p.y === y)).map((y) => LISTS[y].t).join(', ')}`]);
  $('grid').replaceChildren(
    figure('Скільки імен у кожному списку', 'Це не кількість жителів: у списках 1572–1575, 1672–1696 і 1720 років Белай лишив тільки нові імена.', ranked(sizes, { unit: nNames, open: (t) => show({ y: ORDER.find((y) => LISTS[y].t === t) }) })),
    figure('Найчастіші прізвища', 'Шість записів або більше в усіх списках разом. Ту саму людину могли записати кілька разів.', ranked(top, { unit: nNames, open: (fam) => show({ fam }) })),
    figure('Прізвища XVI століття, які трапляються й пізніше', 'Скільки разів прізвище є в кожному списку. В останньому стовпчику – скільки будинків мали власники з таким прізвищем 1921 року. Однакове прізвище ще не означає, що це та сама родина. Знак ≈ стоїть там, де написання різне і збіг лише ймовірний.', familyTable(), true),
  );
}

/* ---------- Події ---------- */
function render() {
  showTab(TABS, S.tab);
  if (S.tab === 'search') renderSearch();
  if (S.tab === 'charts') renderCharts();
}
const options = (id, rows) => $(id).append(...rows.map(([value, textContent]) => el('option', { value, textContent })));
options('y', [['', 'Усі'], ...ORDER.map((y) => [y, LISTS[y].t])]);
options('sort', Object.entries(SORTS));
wireTabs((tab) => go({ tab }));
let typing;
$('q').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => go({ q: $('q').value, dim: '', fam: '' }, false), 90);
};
for (const k of ['y', 'sort']) $(k).onchange = () => go({ [k]: $(k).value });
$('tune').onclick = () => $('tune').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
addEventListener('popstate', () => { read(); render(); });

read();
render();
