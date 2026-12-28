import { $, chip, columns, count, el, external, figure, fold, key, latin, lit, opysChips, opysRows, OPYSY, plural, ranked, showTab, similar, table, tally, wireTabs, words } from './perepys-spilne.js';

const [lists, { houses }, ...opysy] = await Promise.all(['data/perepys-1715-1720.json', 'data/perepys.json', ...OPYSY.map((y) => `data/opys-${y}.json`)].map((u) => fetch(u).then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}))).catch((e) => {
  $('status').textContent = 'Не вдалося завантажити переписи. Оновіть сторінку.';
  throw e;
});
$('status').hidden = true;

const nNames = (n) => count(n, 'господарство', 'господарства', 'господарств');
const nHouses = (n) => count(n, 'будинок', 'будинки', 'будинків');
/** 13.5 → «13½» */
const half = (n) => `${Math.floor(n) || (n % 1 ? '' : 0)}${n % 1 ? '½' : ''}`;
const units = (n, ...f) => `${half(n)} ${n % 1 ? f[1] : plural(n, ...f)}`;
const cubes = (n) => units(n, 'кубул', 'кубули', 'кубулів');
const mowers = (n) => units(n, 'косар', 'косарі', 'косарів');
const carts = (n) => (n % 1 ? `${half(n)} воза` : units(n, 'віз', 'вози', 'возів'));

const owners = new Map(tally(houses, (h) => h.sur));
const KINDS = { c: 'Селянин із наділом', i: 'Желяр', x: 'Покинута садиба' };
const all = lists.flatMap((l) => l.people.map((p, i) => {
  p.l = l;
  p.no = i + 1;
  p.id = `${l.year}-${p.no}`;
  p.kind = p.left ? 'x' : p.st;
  // 1715 року записано площу кожного з двох клинів, вони однакові
  p.land = p.ar == null ? null : l.year === '1715' ? p.ar * 2 : p.ar;
  p.meadow = p.mc == null ? null : p.mc + p.me;
  [p.first, p.last] = p.ua.includes(' ') ? [p.ua.split(' ')[0], p.ua.split(' ').slice(1).join(' ')] : ['', p.ua];
  p.find = words(`${p.ua} ${p.orig} ${p.db ?? ''} ${latin(p.ua)} ${p.fam ?? ''} ${latin(p.fam ?? '')}`);
  return p;
}));
const byId = new Map(all.map((p) => [p.id, p]));
const [L15, L20] = lists;
const lived = L15.people.filter((p) => !p.left);
const relatives = (fam, l) => l.people.filter((p) => p.fam === fam);
const families = [...new Set(all.map((p) => p.fam).filter(Boolean))]
  .map((fam) => ({ fam, by: lists.map((l) => relatives(fam, l)), now: owners.get(fam) ?? 0 }));

const LANDS = { '1-10': '1–10 кубулів', '11-20': '11–20', '21-30': '21–30', '31-40': '31–40', '41-99': 'понад 40' };
const landFits = {
  yes: (p) => p.land > 0, 0: (p) => p.land === 0,
  ...Object.fromEntries(Object.keys(LANDS).map((k) => { const [a, b] = k.split('-').map(Number); return [k, (p) => p.land >= a && p.land <= b]; })),
};
const SORTS = {
  '': ['Як у переписі', () => 0],
  land: ['Спершу найбільше ріллі', (a, b) => (b.land ?? -1) - (a.land ?? -1)],
  grass: ['Спершу найбільше сіна', (a, b) => (b.meadow ?? b.hay ?? -1) - (a.meadow ?? a.hay ?? -1)],
  abc: ['За прізвищем', (a, b) => a.last.localeCompare(b.last, 'uk')],
};

/* ---------- Стан. Він увесь в адресі, тому працюють «Назад» і закладки ---------- */
const BLANK = { tab: 'search', y: '', q: '', st: '', sess: '', land: '', sort: '', fam: '', name: '', dim: '' };
const FILTERS = ['q', 'st', 'sess', 'land', 'fam', 'name'];
const TABS = ['search', 'charts', 'notes', 'about'];
const S = { ...BLANK };
function read() {
  const p = new URLSearchParams(location.search);
  for (const k in BLANK) S[k] = p.get(k) ?? BLANK[k];
  if (!TABS.includes(S.tab)) S.tab = 'search';
  if (!lists.some((l) => l.year === S.y)) S.y = '';
  if (!SORTS[S.sort]) S.sort = '';
  if (!landFits[S.land]) S.land = '';
  if (!KINDS[S.st]) S.st = '';
  if (!byId.has(S.dim)) S.dim = '';
}
function go(change, push = true) {
  Object.assign(S, change);
  const p = new URLSearchParams();
  for (const k in BLANK) if (S[k] !== BLANK[k]) p.set(k, S[k]);
  history[push ? 'pushState' : 'replaceState'](null, '', p.size ? `?${p}` : location.pathname);
  render();
}
const show = (change) => { go({ ...BLANK, ...change }); scrollTo(0, 0); };

/* ---------- Пошук ---------- */
function query() {
  const tokens = words(S.q).split(' ').filter(Boolean);
  const base = all.filter((p) => (!S.y || p.l.year === S.y) && (!S.st || p.kind === S.st) && (!S.sess || (p.sess === S.sess && !p.left))
    && (!S.land || landFits[S.land](p)) && (!S.fam || p.fam === S.fam) && (!S.name || p.first === S.name));
  // Спершу початок слова, і лише якщо нічого немає – будь-яка частина слова
  let found = base.filter((p) => tokens.every((t) => p.find.includes(` ${t}`)));
  if (!found.length && tokens.length) found = base.filter((p) => tokens.every((t) => p.find.includes(t)));
  return { tokens, found: found.toSorted(SORTS[S.sort][1]) };
}

const personLink = (p) => {
  const b = el('button', { type: 'button', className: 'link' }, `${p.maybe ? '≈ ' : ''}${p.ua}`);
  b.onclick = () => { go({ dim: p.id }); scrollTo(0, 0); };
  return b;
};
const grassText = (p) => (p.meadow != null ? mowers(p.meadow) : carts(p.hay));

function inside(p) {
  const row = (name, ...value) => el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, value.flat()));
  const rows = [row('Господарство', p.st ? `${KINDS[p.st].toLowerCase()}, ${p.st === 'c' ? 'colonus' : 'inquilinus'}` : 'не записано', p.judge ? '. Сільський суддя, judex' : '')];
  if (p.sess) rows.push(row('Наділ', p.sess === '1/2' ? 'половина повного' : p.sess === '1/4' ? 'чверть повного' : 'восьма частина повного'));
  if (p.left) rows.push(row('Стан', `садиба стояла пусткою ${count(p.left, 'рік', 'роки', 'років')}, тобто приблизно з ${1715 - p.left} року`));
  if (p.land != null) rows.push(row('Рілля', !p.land ? 'не записано' : p.l.year === '1715' ? `${cubes(p.land)}, по ${half(p.ar)} у двох клинах` : cubes(p.land)));
  if (p.meadow != null) rows.push(row('Сіножаті', !p.meadow ? 'не записано'
    : `${mowers(p.meadow)}${p.mc && p.me ? `: ${p.mc} при наділі, ${p.me} на розчищеному з-під лісу` : p.me ? ', на розчищеному з-під лісу' : ', при наділі'}`));
  if (p.hay != null) rows.push(row('Сіно', p.hay ? carts(p.hay) : 'не записано'));
  if (p.fam) {
    rows.push(...opysRows(opysy, p, row));
    for (const l of lists) {
      const kin = relatives(p.fam, l).filter((x) => x !== p);
      if (kin.length) rows.push(row(`Те саме прізвище, ${l.year}`, kin.flatMap((x, i) => [i ? ', ' : '', personLink(x)])));
    }
    if (owners.has(p.fam)) rows.push(row('Те саме прізвище, 1921', p.maybe ? '≈ ' : '', el('a', { href: `perepys?sur=${encodeURIComponent(p.fam)}` }, `${p.fam}, ${nHouses(owners.get(p.fam))}`)));
  }
  const page = (n) => p.l.img.replace('{p}', String(n).padStart(p.l.year === '1720' ? 4 : 3, '0'));
  // Сіножаті часто на правому боці розвороту, тобто на наступному скані
  const right = !p.left && p.p !== 62 && p.p !== 116;
  const near = (d) => {
    const x = p.l.people[p.no - 1 + d];
    if (!x) return null;
    const b = el('button', { type: 'button' }, d < 0 ? `← ${x.ua}` : `${x.ua} →`);
    b.onclick = () => { go({ dim: x.id }); scrollTo(0, 0); };
    return b;
  };
  return el('div', { className: 'inside' }, el('table', { className: 'facts' }, el('tbody', {}, rows)),
    p.db === null ? el('p', { className: 'note' }, 'У базі архіву цього імені немає, його прочитано зі скана.')
      : p.db ? el('p', { className: 'note' }, `У базі архіву записано «${p.db}», зі скана прочитано «${p.orig}».`) : null,
    el('div', { className: 'links' }, external(page(p.p), 'Скан аркуша'), right ? external(page(p.p + 1), `Правий бік розвороту, ${p.l.year === '1715' ? 'сіножаті' : 'сіно'}`) : null,
      external(p.l.url, 'Картка в архіві')),
    el('div', { className: 'walk' }, near(-1), near(1)));
}

function card(p, tokens, open) {
  const meta = [p.orig, p.judge ? 'сільський суддя' : '', p.left ? `пустка ${count(p.left, 'рік', 'роки', 'років')}` : KINDS[p.kind].toLowerCase(), p.sess && `наділ ${p.sess}`].filter(Boolean).join(' · ');
  const d = el('details', { className: 'house' }, el('summary', {},
    el('span', { className: 'no', title: 'Яким за рахунком записано' }, `${p.no}.`),
    el('span', {}, el('b', {}, lit(p.ua, tokens)), el('span', { className: 'sub' }, lit(meta, tokens))),
    el('span', { className: 'ppl' }, p.left ? 'покинута' : el('span', {}, p.land ? cubes(p.land) : 'без ріллі'),
      !p.left && (p.meadow || p.hay) ? el('span', { className: 'sub' }, `сіно: ${grassText(p)}`) : null)));
  const fill = () => { if (d.children.length < 2) d.append(inside(p)); };
  if (open) { fill(); d.open = true; }
  d.addEventListener('toggle', () => d.open && fill());
  return d;
}

const vocabulary = [...new Set(all.flatMap((p) => [p.first, p.last, p.fam]).filter(Boolean))].map((w) => [w, fold(w)]);
const QUICK = families.filter((f) => f.by.every((x) => x.length)).sort((a, b) => b.by.flat().length - a.by.flat().length).slice(0, 8).map((f) => f.fam);
function hints() {
  const t = fold(S.q.trim());
  if (S.dim || S.fam) return [];
  if (!t) return [el('span', {}, 'Наприклад:'), ...QUICK.map((s) => chip(s, () => go({ q: s })))];
  if (t.length < 2) return [];
  const later = [...owners].filter(([s]) => fold(s).startsWith(t)).reduce((n, [, k]) => n + k, 0);
  const to = (page) => () => location.assign(`${page}?q=${encodeURIComponent(S.q.trim())}`);
  return [...opysChips(opysy, t, S.q), later && chip(`Є і в переписі 1921 року (${nHouses(later)}) →`, to('perepys'))].filter(Boolean);
}
function renderSearch() {
  for (const k of ['q', 'st', 'sess', 'land', 'sort']) if ($(k).value !== S[k]) $(k).value = S[k];
  document.querySelectorAll('[data-year]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.year === S.y && !S.dim));
  $('hints').replaceChildren(...hints());
  $('filters').hidden = $('tune').hidden = !!S.dim;
  const tuned = ['st', 'sess', 'land'].filter((k) => S[k]).length;
  $('tune').textContent = tuned ? `Фільтри й порядок (${tuned})` : 'Фільтри й порядок';
  if (S.dim) {
    const p = byId.get(S.dim);
    $('count').textContent = `Перепис ${p.l.year} року`;
    $('active').replaceChildren(chip(FILTERS.some((k) => S[k]) ? '← До результатів пошуку' : '← До всіх господарств', () => go({ dim: '' })));
    $('list').replaceChildren(card(p, [], true));
    return;
  }
  const { found, tokens } = query();
  $('active').replaceChildren(...[
    S.fam && chip(`Прізвище: ${S.fam} ✕`, () => go({ fam: '' }), '', `Прибрати фільтр: прізвище ${S.fam}`),
    S.name && chip(`Ім’я: ${S.name} ✕`, () => go({ name: '' }), '', `Прибрати фільтр: ім’я ${S.name}`),
    FILTERS.some((k) => S[k]) && chip('Скинути все', () => go({ ...BLANK, y: S.y })),
  ].filter(Boolean));
  if (!found.length) {
    $('count').textContent = 'Нічого не знайдено.';
    const alike = tokens.length === 1 ? similar(S.q, vocabulary) : [];
    $('list').replaceChildren(el('div', { className: 'empty' },
      alike.length ? el('div', { className: 'chips' }, el('span', {}, 'Можливо, ви шукали:'), alike.map((w) => chip(w, () => go({ q: w }))))
        : el('p', {}, 'Спробуйте лише початок прізвища, написання латинкою або приберіть фільтри.')));
    return;
  }
  const groups = lists.map((l) => [l.year, found.filter((p) => p.l === l)]).filter(([, g]) => g.length);
  $('count').textContent = nNames(found.length) + (groups.length > 1 ? `: ${groups.map(([y, g]) => `${g.length} у ${y}`).join(', ')}` : '');
  $('list').replaceChildren(...groups.flatMap(([y, g]) => [el('h2', { className: 'group' }, `${y} рік`), ...g.map((p) => card(p, tokens, found.length <= 2))]));
}

/* ---------- Графіки ---------- */
function familyTable() {
  const cell = (list) => el('td', {}, list.map((p) => el('span', { className: 'sub' }, p.maybe ? '≈ ' : '', p.orig)));
  const rows = families.filter((f) => f.by.filter((x) => x.length).length + (f.now ? 1 : 0) > 1).sort((a, b) => b.now - a.now || a.fam.localeCompare(b.fam, 'uk'));
  return el('div', { className: 'scroll' }, el('table', { id: 'families' },
    el('thead', {}, el('tr', {}, ['Прізвище', '1715', '1720', '1921, власники'].map((t) => el('th', { scope: 'col' }, t)))),
    el('tbody', {}, rows.map((f) => {
      const b = el('button', { type: 'button', className: 'link' }, f.fam);
      b.onclick = () => show({ fam: f.fam });
      return el('tr', {}, el('td', {}, b), ...f.by.map(cell), el('td', {}, f.now ? el('a', { href: `perepys?sur=${encodeURIComponent(f.fam)}` }, nHouses(f.now)) : null));
    }))));
}
let drawn = false;
function renderCharts() {
  if (drawn) return;
  drawn = true;
  const tile = (v, t) => el('div', {}, el('strong', {}, String(v)), el('span', {}, t));
  const sum = (list, k) => list.reduce((s, p) => s + (p[k] ?? 0), 0);
  const left = L15.people.length - lived.length;
  $('tiles').replaceChildren(
    tile(lived.length, 'заселених господарств у 1715 році'),
    tile(left, plural(left, 'покинута садиба', 'покинуті садиби', 'покинутих садиб') + ' у 1715 році'),
    tile(L20.people.length, 'господарств у 1720 році'),
    tile(sum(lived, 'land'), 'кубулів ріллі у 1715 році'),
    tile(sum(lived, 'meadow'), plural(sum(lived, 'meadow'), 'косар', 'косарі', 'косарів') + ' потрібно було на сіножаті 1715 року'));

  const kinds = Object.entries(KINDS).map(([k, t]) => [t, L15.people.filter((p) => p.kind === k).length]);
  const sizes = [['1/2', 'Половина'], ['1/4', 'Чверть'], ['1/8', 'Восьма частина']].map(([k, t]) => [t, lived.filter((p) => p.sess === k).length, k]);
  const bins = [['0', '0', 'Без ріллі'], ...Object.keys(LANDS).map((k) => [k, k === '41-99' ? '41+' : k.replace('-', '–'), k === '41-99' ? 'Понад 40 кубулів' : `${k.replace('-', '–')} кубулів`])].map(([k, tick, t]) => {
    const n = lived.filter(landFits[k]).length;
    return { label: t, tick, n, tip: `${nNames(n)}\n${t}`, open: () => show({ y: '1715', land: k }) };
  });
  const rich = lived.filter((p) => p.land).toSorted((a, b) => b.land - a.land).map((p) => [p.ua, p.land, `${cubes(p.land)} ріллі\n${p.orig}\nСіножаті: ${p.meadow ? mowers(p.meadow) : 'немає'}`, p.id]);
  const grass = lived.filter((p) => p.meadow).toSorted((a, b) => b.meadow - a.meadow).map((p) => [p.ua, p.meadow, `${mowers(p.meadow)}\n${p.orig}\nПри наділі: ${p.mc}, на розчищеному: ${p.me}`, p.id]);
  const openOf = (rows) => (name) => show({ dim: rows.find((r) => r[0] === name)[3] });
  const spread = (k, unit) => tally(L20.people, (p) => (p[k] ? String(p[k]) : '0')).sort((a, b) => b[0] - a[0]).map(([v, n]) => [+v ? unit(+v) : 'Не записано', n]);
  const kin = families.map((f) => ({ ...f, n: f.by.map((x) => x.length) })).filter((f) => f.n[0] + f.n[1] > 2).sort((a, b) => b.n[0] + b.n[1] - a.n[0] - a.n[1] || a.fam.localeCompare(b.fam, 'uk'));
  const kinMax = Math.max(...kin.flatMap((f) => f.n));
  const names = lists.map((l) => tally(l.people, (p) => p.first).slice(0, 10));
  const nameMax = Math.max(...names.flat().map((r) => r[1]));
  const villages = L15.villages.map((v) => [v.ua || v.orig, v.n, `${count(v.n, 'селянин', 'селяни', 'селян')} із наділом\n${v.orig}`]).sort((a, b) => b[1] - a[1]);
  const pair = (a, b, t = ['1715 рік', '1720 рік']) => el('div', { className: 'pair' }, [a, b].map((x, i) => el('div', {}, el('h3', {}, t[i]), x)));

  $('grid').replaceChildren(
    figure('Господарства 1715 року', `Кожна з ${L15.people.length} записаних садиб. Більшість покинутих стояла пусткою п’ять років, тобто приблизно з 1710 року.`,
      ranked(kinds, { unit: nNames, open: (t) => show({ y: '1715', st: Object.keys(KINDS).find((k) => KINDS[k] === t) }) })),
    figure('Розмір наділу, 1715', 'Яку частину повного селянського наділу тримало господарство. Повного не мав ніхто.',
      ranked(sizes, { unit: nNames, open: (t) => show({ y: '1715', sess: sizes.find((r) => r[0] === t)[2] }) })),
    figure('Скільки ріллі мало господарство, 1715', 'Кількість заселених господарств за площею ріллі. Площу міряли в кубулах зерна, яке на ній висівали.',
      [columns(bins), table(['Рілля', 'Господарств'], bins.map((b) => [b.label, b.n]))], true),
    figure('Найбільше ріллі, 1715', 'Кубулів у двох клинах разом.', ranked(rich, { unit: cubes, open: openOf(rich), top: 12, more: 'Показати всіх' })),
    figure('Найбільші сіножаті, 1715', 'Скільки косарів потрібно, щоб їх скосити.', ranked(grass, { unit: mowers, open: openOf(grass), top: 12, more: 'Показати всіх' })),
    figure('Земля 1720 року', 'Скільки господарств мало таку ріллю й стільки сіна. Більш як у половини не записано нічого.',
      pair(ranked(spread('land', cubes), { unit: nNames, max: L20.people.length }), ranked(spread('hay', carts), { unit: nNames, max: L20.people.length }), ['Рілля', 'Сіно'])),
    figure('Імена', 'Найчастіші імена голів господарств.', pair(...names.map((r, i) => ranked(r, { unit: nNames, max: nameMax, color: i ? '--women' : '--men', open: (name) => show({ y: lists[i].year, name }) })))),
    figure('Найчисленніші прізвища', 'Скільки господарств із цим прізвищем або схожим написанням було в кожному переписі. Показано прізвища, де їх разом три або більше.', [
      key(['--men', '1715'], ['--women', '1720']),
      el('div', { className: 'rank duo' }, kin.map((f) => {
        const b = el('button', { type: 'button', 'data-tip': `${f.fam}\n1715: ${f.n[0]}\n1720: ${f.n[1]}` }, el('span', {}, f.fam),
          el('span', { className: 'bars' }, f.n.map((n, i) => el('span', { className: 'track', style: `--c:var(${i ? '--women' : '--men'})` }, n ? el('b', { style: `width:${(n / kinMax) * 100}%` }) : null, el('em', {}, String(n))))));
        b.onclick = () => show({ fam: f.fam });
        return b;
      }))]),
    figure('Бичків серед сусідів, 1715', 'Скільки селян із наділом записано в кожному селі Сигітського округу. Шляхту й желярів не враховано. Назви латинкою – там, де відповідник непевний.',
      ranked(villages, { unit: (n) => String(n), mark: 'Великий Бичків' })),
    figure('Прізвища через два століття', 'Прізвища, які є щонайменше у двох переписах. Знак ≈ означає, що написання різне і збіг лише ймовірний. Однакове прізвище ще не доводить спорідненості.', familyTable(), true));
}

/* ---------- Примітки писарів ---------- */
$('notes-list').append(...[...L15.notes, ...L20.notes, ...L15.neighbour].map((n) => el('section', { className: 'latin' },
  el('h2', {}, n.title), n.text ? el('p', { className: 'lead' }, n.text) : null,
  el(n.num ? 'ol' : 'ul', {}, n.rows.map(([la, ua]) => el('li', {}, el('div', {}, el('p', { lang: 'la' }, la), el('p', {}, ua))))),
  el('div', { className: 'links' }, n.scans.map((s, i) => external(s, n.scans.length > 1 ? `Скан ${i + 1}` : 'Скан аркуша'))))));

/* ---------- Події ---------- */
function render() {
  showTab(TABS, S.tab);
  if (S.tab === 'search') renderSearch();
  if (S.tab === 'charts') renderCharts();
}
const options = (id, rows) => $(id).append(...rows.map(([value, textContent]) => el('option', { value, textContent })));
options('st', [['', 'Усі'], ['c', 'Селяни з наділом'], ['i', 'Желяри'], ['x', 'Покинуті садиби']]);
options('sess', [['', 'Будь-який'], ['1/2', 'Половина'], ['1/4', 'Чверть'], ['1/8', 'Восьма частина']]);
options('land', [['', 'Будь-яка'], ['yes', 'Є рілля'], ['0', 'Без ріллі'], ...Object.entries(LANDS)]);
options('sort', Object.entries(SORTS).map(([v, [t]]) => [v, t]));
for (const l of lists) $(`a-${l.year}`).href = l.url;

wireTabs((tab) => go({ tab }));
document.querySelectorAll('[data-year]').forEach((b) => { b.onclick = () => go({ y: b.dataset.year, dim: '' }); });
let typing;
$('q').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => go({ q: $('q').value, dim: '', fam: '', name: '' }, false), 90);
};
for (const k of ['st', 'sess', 'land', 'sort']) $(k).onchange = () => go({ [k]: $(k).value });
$('tune').onclick = () => $('tune').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
addEventListener('popstate', () => { read(); render(); });

read();
render();
