// Спільний код чотирьох сторінок /opys-1672, /opys-1684, /opys-1702 і /opys-1711. Рік узято з <body data-year>
import { $, chip, columns, count, el, external, figure, fold, hits, latin, lit, opysChips, opysRows, OPYSY, opysYear, plural, ranked, showTab, similar, table, tally, toDoc, wireTabs, words } from './perepys-spilne.js';

const YEAR = Number(document.body.dataset.year);
const DOC = {
  1672: { scan: 'a_fasc149_no019', host: 'incola', quick: ['Луцак', 'Гук', 'Белей', 'Рус', 'Зубач', 'Кадар', 'Шанта', 'Драгуште'] },
  1684: { scan: 'a_fasc148_no037', host: 'colonus', quick: ['Лукач', 'Йосипчук', 'Корш', 'Белей', 'Луцак', 'Шанта', 'Боднар', 'Священник'] },
  1702: { scan: 'b_fasc008_no002', host: 'jobbagio', quick: ['Луцак', 'Лукач', 'Йосипчук', 'Гук', 'Цикало', 'Белей', 'Боднар', 'Попа'] },
  1711: { scan: 'a_fasc007_no018', host: 'incola', quick: ['Лукач', 'Йосипчук', 'Гук', 'Цикало', 'Шанта', 'Боднар', 'Кадар', 'Мельник'] },
}[YEAR];
const [older, y1828, { houses }, ...opysy] = await Promise.all(['data/perepys-1715-1720.json', 'data/perepys-1828.json', 'data/perepys.json', ...OPYSY.map((y) => `data/opys-${y}.json`)].map((u) => fetch(u).then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}))).catch((e) => {
  $('status').textContent = 'Не вдалося завантажити опис. Оновіть сторінку.';
  throw e;
});
$('status').hidden = true;
const { people: all, clerk, pages } = opysy.find((o) => o.year === YEAR);

const nPeople = (n) => count(n, 'запис', 'записи', 'записів');
const nHosts = (n) => count(n, 'господар', 'господарі', 'господарів');
const nHouses = (n) => count(n, 'будинок', 'будинки', 'будинків');
const years = (n) => count(n, 'рік', 'роки', 'років');
const scan = (page) => `https://archives.hungaricana.hu/hu/urbarium/view/hu_mnl_ol_e156_${DOC.scan}/?document=1&pg=${page - 1}`;

const GROUPS = {
  c: ['Господарі', 'Господар', DOC.host], w: ['Вдови', 'Вдова', 'relicta'], i: ['Желяри', 'Желяр', 'inquilinus'],
  f: ['Втікачі', 'Втікач', 'fugitivus'], p: ['Священник', 'Священник', 'orosz pap'], z: ['Цигани', 'Циган', 'zingarus'],
};
const STOCK = {
  horses: ['Коні', 'кінь', 'коні', 'коней'], oxen: ['Воли', 'віл', 'воли', 'волів'], cows: ['Корови', 'корова', 'корови', 'корів'],
  calves: ['Молодняк', 'голова молодняку', 'голови молодняку', 'голів молодняку'], sheep: ['Вівці', 'вівця', 'вівці', 'овець'],
  pigs: ['Свині', 'свиня', 'свині', 'свиней'], bees: ['Вулики', 'вулик', 'вулики', 'вуликів'],
};
const stockOf = (p) => Object.keys(STOCK).filter((k) => p.a?.[k]).map((k) => count(p.a[k], ...STOCK[k].slice(1)));
const nSons = (p) => p.sons?.length ?? p.nsons ?? 0;
const cattle = (p) => (p.a?.oxen ?? 0) + (p.a?.cows ?? 0) + (p.a?.calves ?? 0);

all.forEach((p, i) => {
  p.id = `${p.g}-${i + 1}`;
  const clean = p.ua.replace(/\s*\[\?\]/g, '').replace(/^Вдова /, '');
  [p.first, p.last] = [clean.split(' ')[0], clean.split(' ').slice(1).join(' ')];
  const names = [p, ...(p.sons ?? []), ...(p.kin ?? [])];
  p.find = words(`${names.map((x) => `${x.ua} ${x.orig} ${latin(x.ua)}`).join(' ')} ${p.fam} ${latin(p.fam)} ${p.job ?? ''} ${GROUPS[p.g][1]}`);
});
const byId = new Map(all.map((p) => [p.id, p]));
const hosts = all.filter((p) => p.g === 'c');
const counted = YEAR === 1684 ? hosts : all.filter((p) => p.a);
const sons = all.flatMap((p) => p.sons ?? []);
const has = (key) => all.some((p) => p[key]);

// Прізвища, які трапляються і в пізніших переписах
const byLast = (last) => houses.filter((h) => h.sur === last).length;
const lodgers = (last) => houses.filter((h) => h.fam?.m?.some((m) => m.n.split(/[\s(),]+/).includes(last))).length;
const families = [...new Set(all.map((p) => p.fam))].map((fam) => {
  const here = all.filter((p) => p.fam === fam);
  const owned = byLast(fam);
  return {
    fam, here, opysy: opysy.map((o) => o.people.filter((p) => p.fam === fam)), maybe: here.every((p) => p.maybe), old: older.map((l) => l.people.filter((p) => p.fam === fam)),
    mid: y1828.flatMap((l) => l.people).filter((p) => p.fam === fam), owned, living: owned || lodgers(fam),
  };
});
const familyOf = new Map(families.map((f) => [f.fam, f]));
const link = (page, key, fam, text) => el('a', { href: `${page}?${key}=${encodeURIComponent(fam)}` }, text);
const link1921 = (f) => link('perepys', f.owned ? 'sur' : 'q', f.fam, f.owned ? nHouses(f.owned) : `мешканці, ${nHouses(f.living)}`);

const AGES = { '1-20': '18–20', '21-30': '21–30', '31-40': '31–40', '41-50': '41–50', '51-60': '51–60', '61-70': '61–70' };
const inAge = (age, key) => { const [a, b] = key.split('-').map(Number); return age >= a && age <= b; };
const STOCKS = {
  horses: ['Мають коней', (p) => p.a?.horses], sheep: ['Мають овець', (p) => p.a?.sheep], bees: ['Мають бджіл', (p) => p.a?.bees],
  none: ['Без волів і корів', (p) => 'ci'.includes(p.g) && (p.a || YEAR === 1684) && !cattle(p)],
};
const ROLES = { job: ['Має посаду чи ремесло', (p) => p.job], one: ['Живуть «на одному хлібі»', (p) => p.one], married: ['Має одружених синів', (p) => p.sons?.some((s) => s.m)] };
const SORTS = {
  '': ['Як в описі', () => 0],
  age: ['Спершу найстарші', (a, b) => (b.age ?? -1) - (a.age ?? -1)],
  cattle: ['Спершу найбільше худоби', (a, b) => cattle(b) - cattle(a)],
  sons: ['Спершу найбільше синів', (a, b) => nSons(b) - nSons(a)],
  abc: ['За прізвищем', (a, b) => a.last.localeCompare(b.last, 'uk')],
};

/* ---------- Стан. Він увесь в адресі, тому працюють «Назад» і закладки ---------- */
const BLANK = { tab: 'search', part: '', q: '', age: '', stock: '', role: '', sort: '', fam: '', name: '', dim: '' };
const FILTERS = ['q', 'age', 'stock', 'role', 'fam', 'name'];
const TABS = ['search', 'charts', 'notes', 'about'];
const S = { ...BLANK };
function read() {
  const p = new URLSearchParams(location.search);
  for (const k in BLANK) S[k] = p.get(k) ?? BLANK[k];
  if (!TABS.includes(S.tab)) S.tab = 'search';
  if (!document.querySelector(`[data-part="${CSS.escape(S.part)}"]`)) S.part = '';
  if (!SORTS[S.sort]) S.sort = '';
  if (!AGES[S.age] || !$('age')) S.age = '';
  if (!STOCKS[S.stock]) S.stock = '';
  if (!ROLES[S.role] || !$('role')) S.role = '';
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
function query() {
  const tokens = words(S.q).split(' ').filter(Boolean);
  const base = all.filter((p) => (!S.part || p.g === S.part || (S.part === 'c' && p.g === 'w')) && (!S.age || inAge(p.age, S.age))
    && (!S.stock || STOCKS[S.stock][1](p)) && (!S.role || ROLES[S.role][1](p)) && (!S.fam || p.fam === S.fam) && (!S.name || p.first === S.name));
  // Спершу початок слова, і лише якщо нічого немає – будь-яка частина слова
  let found = base.filter((p) => tokens.every((t) => p.find.includes(` ${t}`)));
  if (!found.length && tokens.length) found = base.filter((p) => tokens.every((t) => p.find.includes(t)));
  return { tokens, found: found.toSorted(SORTS[S.sort][1]) };
}
const personLink = (p) => {
  const b = el('button', { type: 'button', className: 'link' }, p.ua);
  b.onclick = () => { go({ tab: 'search', dim: p.id }); toDoc(); };
  return b;
};
const LANG = YEAR < 1700 ? 'hu' : 'la';
const hu = (text) => el('span', { className: 'sub', lang: LANG }, text);
const boys = (n) => count(n, 'син', 'сини', 'синів');
const nameAge = (s) => {
  const extra = [s.age && years(s.age), s.m && 'одружений', s.who].filter(Boolean).join(', ');
  return extra ? `${s.ua} (${extra})` : s.ua;
};

function inside(p) {
  const row = (name, ...value) => el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, value.flat()));
  const rows = [row('Стан', `${GROUPS[p.g][1].toLowerCase()}, ${GROUPS[p.g][2]}`)];
  if (p.age) rows.push(row('Вік', years(p.age), `, тобто народився приблизно ${YEAR - p.age} року`));
  if (p.job && p.g !== 'p') rows.push(row('Посада чи ремесло', p.job, hu(p.jobHu)));
  for (const [title, list] of [['Сини', p.sons], ['Живуть разом', p.kin]]) {
    if (list) rows.push(row(title, list.map(nameAge).join(', '), hu(list.map((s) => s.orig).join(', '))));
  }
  if (p.nsons) rows.push(row('Сини', `${boys(p.nsons)}, імен не записано`));
  if (p.land) rows.push(row('Земля', p.land, hu(p.landHu)));
  if (p.one) rows.push(row('Господарство', 'спільне, «на одному хлібі»', hu('Egy kenyeren vadnak')));
  if (p.a) rows.push(row('Худоба й бджоли', stockOf(p).join(', ') || 'немає'));
  if (p.note) rows.push(row('Запис писаря', p.note, hu(p.hu)));
  const f = familyOf.get(p.fam);
  const kin = f.here.filter((x) => x !== p);
  const sign = p.maybe ? '≈ ' : '';
  if (kin.length) rows.push(row(`Те саме прізвище, ${YEAR}`, sign, kin.flatMap((x, i) => [i ? ', ' : '', personLink(x)])));
  rows.push(...opysRows(opysy, p, row, YEAR));
  older.forEach((l, i) => {
    if (f.old[i].length) rows.push(row(`Те саме прізвище, ${l.year}`, sign, link('perepys-1715-1720', 'fam', p.fam, f.old[i].map((x) => x.ua).join(', '))));
  });
  if (f.mid.length) rows.push(row('Те саме прізвище, 1828', sign, link('perepys-1828', 'fam', p.fam, f.mid.map((x) => x.ua).join(', '))));
  if (f.living) rows.push(row('Те саме прізвище, 1921', `${sign}${f.fam}: `, link1921(f)));
  const near = (d) => {
    const x = all[all.indexOf(p) + d];
    if (!x) return null;
    const b = el('button', { type: 'button' }, d < 0 ? `← ${x.ua}` : `${x.ua} →`);
    b.onclick = () => { go({ dim: x.id }); toDoc(); };
    return b;
  };
  const doubt = [p.mark, p.q && 'Ім’я або прізвище прочитано непевно, звірте зі сканом.'].filter(Boolean).join(' ');
  return el('div', { className: 'inside' }, el('table', { className: 'facts' }, el('tbody', {}, rows)),
    doubt ? el('p', { className: 'note' }, doubt) : null,
    el('div', { className: 'links' }, external(scan(p.page), `Скан, сторінка ${p.page}`)),
    el('div', { className: 'walk' }, near(-1), near(1)));
}

function card(p, tokens, open) {
  // Якщо шукали ім'я сина, його видно одразу
  const son = tokens.length ? (p.sons ?? []).filter((s) => tokens.some((t) => words(`${s.ua} ${s.orig}`).includes(` ${t}`))) : [];
  const meta = [p.orig, p.job && p.g !== 'p' ? p.job.toLowerCase() : '', son.length ? `${son.length > 1 ? 'сини' : 'син'}: ${son.map(nameAge).join(', ')}` : nSons(p) ? boys(nSons(p)) : ''].filter(Boolean).join(' · ');
  const big = p.a ? [['oxen', 'cows'].map((k) => (p.a[k] ? count(p.a[k], ...STOCK[k].slice(1)) : '')).filter(Boolean).join(', ')].join('') : '';
  const d = el('details', { className: 'house' }, el('summary', {},
    el('span', { className: 'no', title: 'Номер за порядком, не номер хати' }, p.no ? `${p.no}.` : ''),
    el('span', {}, el('b', {}, lit(p.ua, tokens)), el('span', { className: 'sub' }, lit(meta, tokens))),
    el('span', { className: 'ppl' }, p.age ? years(p.age) : '', big ? el('span', { className: 'sub' }, big) : null)));
  const fill = () => { if (d.children.length < 2) d.append(inside(p)); };
  if (open) { fill(); d.open = true; }
  d.addEventListener('toggle', () => d.open && fill());
  return d;
}

const vocabulary = [...new Set([...all.flatMap((p) => [p.first, p.last, p.fam]), ...sons.map((s) => s.ua.replace(' [?]', ''))])].map((w) => [w, fold(w)]);
function hints() {
  const t = fold(S.q.trim());
  if (S.dim || S.fam) return [];
  if (!t) return [el('span', {}, 'Наприклад:'), ...DOC.quick.map((s) => chip(s, () => go({ q: s })))];
  if (t.length < 2) return [];
  const to = (path) => () => location.assign(`${path}?q=${encodeURIComponent(S.q.trim())}`);
  const early = older.map((l) => [l.year, hits(l.people, t)]).filter(([, n]) => n);
  const mid = hits(y1828.flatMap((l) => l.people), t);
  const later = houses.filter((h) => fold(h.sur).startsWith(t)).length;
  return [
    ...opysChips(opysy, t, S.q, YEAR),
    early.length ? chip(`Є і в переписах ${early.map(([y, n]) => `${y} (${n})`).join(', ')} →`, to('perepys-1715-1720')) : null,
    mid ? chip(`Є і в переписі 1828 (${mid}) →`, to('perepys-1828')) : null,
    later ? chip(`Є і в переписі 1921 року (${nHouses(later)}) →`, to('perepys')) : null,
  ].filter(Boolean);
}
function renderSearch() {
  for (const k of ['q', 'age', 'stock', 'role', 'sort']) if ($(k) && $(k).value !== S[k]) $(k).value = S[k];
  document.querySelectorAll('[data-part]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.part === S.part && !S.dim));
  $('hints').replaceChildren(...hints());
  $('filters').hidden = $('tune').hidden = !!S.dim;
  const tuned = ['age', 'stock', 'role'].filter((k) => S[k]).length;
  $('tune').textContent = tuned ? `Фільтри й порядок (${tuned})` : 'Фільтри й порядок';
  if (S.dim) {
    $('count').textContent = `Опис ${YEAR} року`;
    $('active').replaceChildren(chip(FILTERS.some((k) => S[k]) ? '← До результатів пошуку' : '← До всіх записів', () => go({ dim: '' })));
    $('list').replaceChildren(card(byId.get(S.dim), [], true));
    return;
  }
  const { found, tokens } = query();
  $('active').replaceChildren(...[
    S.fam && chip(`Прізвище: ${S.fam} ✕`, () => go({ fam: '' }), '', `Прибрати фільтр: прізвище ${S.fam}`),
    S.name && chip(`Ім’я: ${S.name} ✕`, () => go({ name: '' }), '', `Прибрати фільтр: ім’я ${S.name}`),
    FILTERS.some((k) => S[k]) && chip('Скинути все', () => go({ ...BLANK, part: S.part })),
  ].filter(Boolean));
  if (!found.length) {
    $('count').textContent = 'Нічого не знайдено.';
    const alike = tokens.length === 1 ? similar(S.q, vocabulary) : [];
    $('list').replaceChildren(el('div', { className: 'empty' },
      alike.length ? el('div', { className: 'chips' }, el('span', {}, 'Можливо, ви шукали:'), alike.map((w) => chip(w, () => go({ q: w }))))
        : el('p', {}, 'Спробуйте лише початок прізвища, написання латинкою або приберіть фільтри.')));
    return;
  }
  const groups = Object.entries(GROUPS).map(([g, [title]]) => [title, found.filter((p) => p.g === g)]).filter(([, l]) => l.length);
  $('count').textContent = nPeople(found.length) + (groups.length > 1 ? `: ${groups.map(([t, l]) => `${t.toLowerCase()} – ${l.length}`).join(', ')}` : '');
  $('list').replaceChildren(...groups.flatMap(([t, l]) => [el('h2', { className: 'group' }, t), ...l.map((p) => card(p, tokens, found.length <= 2))]));
}

/* ---------- Графіки ---------- */
const head = (titles) => el('thead', {}, el('tr', {}, titles.map((t) => el('th', { scope: 'col' }, t))));
function familyTable() {
  const others = (f) => f.opysy.filter((l, i) => OPYSY[i] !== YEAR && l.length).length + f.old.filter((l) => l.length).length + (f.mid.length ? 1 : 0) + (f.living ? 1 : 0);
  const rows = families.filter(others).sort((a, b) => others(b) - others(a) || b.here.length - a.here.length || a.fam.localeCompare(b.fam, 'uk'));
  const cell = (l, page) => el('td', {}, l.length ? (page === `opys-${YEAR}` ? String(l.length) : link(page, 'fam', l[0].fam, String(l.length))) : '');
  return el('div', { className: 'scroll' }, el('table', {}, head(['Прізвище', ...OPYSY.map(opysYear), 1715, 1720, 1828, 1921].map(String)), el('tbody', {}, rows.map((f) => {
    const b = el('button', { type: 'button', className: 'link' }, f.fam);
    b.onclick = () => show({ fam: f.fam });
    return el('tr', {}, el('td', {}, f.maybe ? '≈ ' : '', b), f.opysy.map((l, i) => cell(l, `opys-${OPYSY[i]}`)), f.old.map((l) => cell(l, 'perepys-1715-1720')),
      cell(f.mid, 'perepys-1828'), el('td', {}, f.living ? link1921(f) : null));
  }))));
}
const stockTable = () => el('div', { className: 'scroll' }, el('table', {}, head(['', 'За рядками', ...(clerk ? ['У писаря'] : []), 'Скільки господарств мали']), el('tbody', {},
  Object.entries(STOCK).filter(([k]) => clerk?.[k] || counted.some((p) => p.a?.[k])).map(([k, [title]]) => el('tr', {}, [title, counted.reduce((n, p) => n + (p.a?.[k] ?? 0), 0),
    ...(clerk ? [`${clerk[k]}${YEAR === 1684 && k === 'oxen' ? ' [?]' : ''}`] : []), counted.filter((p) => p.a?.[k]).length].map((v) => el('td', {}, String(v))))))));
let drawn = false;
function renderCharts() {
  if (drawn) return;
  drawn = true;
  const tile = (v, t) => el('div', {}, el('strong', {}, String(v)), el('span', {}, t));
  const size = (g) => all.filter((p) => p.g === g).length;
  const total = (k) => counted.reduce((n, p) => n + (p.a?.[k] ?? 0), 0);
  const allSons = all.reduce((n, p) => n + nSons(p), 0);
  const tiles = {
    1672: () => [tile(hosts.length, 'господарі, і ще 2 вдови'), tile(size('i'), 'желяри'), tile(allSons, 'син, без імен'), tile(total('sheep'), 'овець')],
    1684: () => [tile(hosts.length, 'господарі, і ще 3 вдови'), tile(size('i'), 'желярів, які недавно прийшли'), tile(size('f'), 'втікачів'),
      tile(sons.length, `${plural(sons.length, 'син записаний', 'сини записані', 'синів записано')} на ім’я`), tile(clerk.sheep, 'овець у господарів')],
    1702: () => [tile(101, 'господарство, з них 2 вдови'), tile(allSons, 'сини, майже всі з іменами'), tile(22, 'втікачі, без імен'), tile(size('z'), 'цигани, записані окремо')],
    1711: () => [tile(hosts.length, 'господар, і ще 2 вдови'), tile(allSons, 'сини, без імен'), tile(14, 'втікачів, без імен'), tile(2, 'церкви')],
  };
  $('tiles').replaceChildren(...tiles[YEAR]());

  const ages = Object.entries(AGES).map(([k, t]) => {
    const n = hosts.filter((p) => inAge(p.age, k)).length;
    return { label: t, tick: t, n, tip: `${nHosts(n)}\nВік: ${t}`, open: () => show({ part: 'c', age: k }) };
  });
  const ranking = (value, unit) => all.filter(value).toSorted((a, b) => value(b) - value(a)).slice(0, 10).map((p) => [p.ua, value(p), `${unit(value(p))}\n${stockOf(p).join(', ')}`, p.id]);
  const openOf = (rows) => (name) => show({ dim: rows.find((r) => r[0] === name)[3] });
  const herd = ranking(cattle, (n) => `${n} голів`);
  const flock = ranking((p) => p.a?.sheep, (n) => count(n, ...STOCK.sheep.slice(1)));
  const bees = ranking((p) => p.a?.bees, (n) => count(n, ...STOCK.bees.slice(1)));
  const jobs = all.filter((p) => p.job).map((p) => el('tr', {}, el('td', {}, p.job), el('td', {}, personLink(p))));
  const first = tally(all.filter((p) => p.g !== 'w'), (p) => p.first).slice(0, 10);
  const young = tally(sons.filter((s) => !s.orig.startsWith('N.N')), (s) => s.ua.replace(' [?]', '')).slice(0, 10);
  const kin = families.filter((f) => f.here.length > 2).sort((a, b) => b.here.length - a.here.length || a.fam.localeCompare(b.fam, 'uk'))
    .map((f) => [f.fam, f.here.length, `${nPeople(f.here.length)}\n${[...new Set(f.here.map((p) => p.last))].join(', ')}`]);

  const born = ranking(nSons, boys);
  const note = { 1672: 'Господарі, желяри й вдови разом.', 1684: 'Лише 74 господарі, без вдів і желярів.', 1702: 'Усі господарства разом.', 1711: 'Писар підсумків не поставив, тому це лише сума рядків.' }[YEAR];
  $('grid').replaceChildren(...[
    has('age') && figure('Вік господарів', 'Писар часто округлював: 20, 30, 60, 70. Одного віку не прочитано.', [columns(ages), table(['Вік', 'Господарів'], ages.map((a) => [a.label, a.n]))]),
    has('job') && figure('Хто мав посаду чи ремесло', 'Так записано на полях. Натисніть на ім’я, щоб відкрити картку.', el('table', {}, el('tbody', {}, jobs))),
    figure('Худоба й бджоли', `${note}${clerk ? ' Де числа різняться, пояснює «Довідка».' : ''}`, stockTable(), true),
    figure('Найбільше великої худоби', `${counted.some((p) => p.a?.calves) ? 'Воли, корови й молодняк' : 'Воли й корови'} разом, перші десять.`, ranked(herd, { unit: String, open: openOf(herd) })),
    figure('Овець', 'Усі, у кого їх записано.', ranked(flock, { unit: String, open: openOf(flock) })),
    figure('Вуликів', bees.length < 10 ? 'Усі, у кого їх записано.' : 'Перші десять.', ranked(bees, { unit: String, open: openOf(bees) })),
    !sons.length && figure('Найбільше синів', 'Перші десять. Дочок писар не записував.', ranked(born, { unit: String, open: openOf(born) })),
    figure('Найчисленніші прізвища', 'Три записи або більше. Схожі написання додано разом.', ranked(kin, { unit: nPeople, open: (fam) => show({ fam }) })),
    figure('Імена господарів', YEAR === 1684 ? 'Разом із желярами, втікачами й священником.' : 'Усі, крім вдів.', ranked(first, { unit: nPeople, open: (name) => show({ name }) })),
    sons.length && figure('Імена синів', 'Натисніть, щоб знайти їх у списку.', ranked(young, { unit: boys, open: (q) => show({ q }) })),
    figure('Прізвища через століття', `Прізвища ${YEAR} року, які є і в інших описах та переписах. Для 1828 року збереглася лише частина списку. Для 1921 року показано будинки власників, а якщо таких немає, то будинки, де жили люди з цим прізвищем. Знак ≈ означає, що збіг лише ймовірний.`, familyTable(), true),
  ].filter(Boolean));
}

/* ---------- Примітки: повний текст за сторінками ---------- */
function textRow({ who, hu: orig, ua, la }) {
  // Під № 7 у втікачів двоє людей, тому посилань може бути два
  const people = (who ?? []).flatMap(([g, no]) => all.filter((p) => p.g === g && p.no === (no ?? undefined)));
  const names = people.flatMap((p, i) => [i ? ' і ' : '', personLink(p)]);
  return el('li', {}, el('div', {}, el('p', { lang: la ? 'la' : LANG }, orig),
    el('p', {}, people[0]?.no ? `${people[0].no}. ` : '', names, names.length ? (people[0].no ? ': ' : ', ') : '', ua)));
}
$('notes-list').append(...pages.map(({ page, parts, warn }) => el('section', { className: 'latin', id: `p${page}` },
  el('h2', { className: 'sheet-no' }, `Сторінка ${page}`),
  el('div', { className: 'links' }, external(scan(page), 'Скан'), warn ? el('span', { className: 'sub' }, warn) : null),
  parts.flatMap(({ t, h, rows, id }) => [el('h3', { id: id ?? (t === 'Церква' ? 'church' : '') }, t, h ? [' ', el('span', { lang: 'la' }, h)] : ''), el('ul', {}, rows.map(textRow))]))));
$('jump').append(...pages.map(({ page }) => chip(`Сторінка ${page}`, () => $(`p${page}`).scrollIntoView())));
if ($('church')) $('jump').append(chip(YEAR === 1711 ? 'Дві церкви' : 'Церква', () => $('church').scrollIntoView()));

/* ---------- Події ---------- */
function render() {
  showTab(TABS, S.tab);
  if (S.tab === 'search') renderSearch();
  if (S.tab === 'charts') renderCharts();
}
const options = (id, rows) => $(id)?.append(...rows.map(([value, textContent]) => el('option', { value, textContent })));
const titles = (list) => Object.entries(list).map(([v, [t]]) => [v, t]);
options('age', [['', 'Будь-який'], ...Object.entries(AGES)]);
options('stock', [['', 'Усі'], ...titles(STOCKS)]);
options('role', [['', 'Усі'], ...titles(ROLES).filter((_, i) => !i || YEAR === 1684)]);
options('sort', titles(SORTS));

wireTabs((tab) => go({ tab }));
document.querySelectorAll('[data-part]').forEach((b) => { b.onclick = () => go({ part: b.dataset.part, dim: '' }); });
let typing;
$('q').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => go({ q: $('q').value, dim: '', fam: '', name: '' }, false), 90);
};
for (const k of ['age', 'stock', 'role', 'sort'].filter($)) $(k).onchange = () => go({ [k]: $(k).value });
$('tune').onclick = () => $('tune').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
addEventListener('popstate', () => { read(); render(); });

read();
render();
