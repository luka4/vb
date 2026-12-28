import { $, chip, columns, count, el, external, figure, fold, latin, lit, opysChips, opysRows, OPYSY, plural, ranked, showTab, similar, table, tally, wireTabs, words } from './perepys-spilne.js';

const [lists, older, { houses }, ...opysy] = await Promise.all(['data/perepys-1828.json', 'data/perepys-1715-1720.json', 'data/perepys.json', ...OPYSY.map((y) => `data/opys-${y}.json`)].map((u) => fetch(u).then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}))).catch((e) => {
  $('status').textContent = 'Не вдалося завантажити перепис. Оновіть сторінку.';
  throw e;
});
$('status').hidden = true;

const nNames = (n) => count(n, 'господарство', 'господарства', 'господарств');
const nHouses = (n) => count(n, 'будинок', 'будинки', 'будинків');
const adults = (n) => count(n, 'дорослий', 'дорослі', 'дорослих');
const cows = (n) => count(n, 'корова', 'корови', 'корів');
/** 1.75 → «1¾» */
const quarters = (n) => `${Math.floor(n) || (n % 1 ? '' : 0)}${{ 0.25: '¼', 0.5: '½', 0.75: '¾' }[n % 1] ?? ''}`;
const measures = (n) => `${quarters(n)} ${n % 1 ? 'мірки' : plural(n, 'мірка', 'мірки', 'мірок')}`;
const mowers = (n) => `${quarters(n)} ${n % 1 ? 'косаря' : plural(n, 'косар', 'косарі', 'косарів')}`;

const KINDS = { c: 'Селянин із наділом', i: 'Желяр' };
const JOBS = { naupega: 'Теслі суден', runcina: 'Тартак [?]', vietor: 'Бондарі', widow: 'Вдови службовців', other: 'Гайдуки та інші' };
const [village, estate] = lists;

const byLast = (last) => houses.filter((h) => h.sur === last).length;
const lodgers = (last) => houses.filter((h) => h.fam?.m?.some((m) => m.n.split(/[\s(),]+/).includes(last))).length;
const all = lists.flatMap((l) => l.people.map((p) => {
  p.l = l;
  p.id = `${l.id}-${p.no}`;
  p.scan = l.scans.find((s) => p.no <= s.to);
  [p.first, p.last] = [p.ua.split(' ')[0], p.ua.replace(' [?]', '').split(' ')[1]];
  p.find = words(`${p.ua} ${p.orig} ${latin(p.ua)} ${p.fam} ${latin(p.fam)} ${p.does ?? ''}`);
  return p;
}));
const byId = new Map(all.map((p) => [p.id, p]));
// Прізвища, які трапляються і в інших переписах
const families = [...new Set(all.map((p) => p.fam))].map((fam) => {
  const here = all.filter((p) => p.fam === fam);
  const owned = byLast(fam);
  return { fam, here, maybe: here.every((p) => p.maybe), old: older.map((l) => l.people.filter((p) => p.fam === fam)), owned, living: owned || lodgers(fam) };
});
const familyOf = new Map(families.map((f) => [f.fam, f]));
const link1921 = (f) => el('a', { href: `perepys?${f.owned ? 'sur' : 'q'}=${encodeURIComponent(f.fam)}` }, f.owned ? nHouses(f.owned) : `мешканці, ${nHouses(f.living)}`);
const linkOld = (f) => el('a', { href: `perepys-1715-1720?fam=${encodeURIComponent(f.fam)}` }, f.fam);

const SIZES = { 0: 'Не записано', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5 і більше' };
const sizeOf = (p) => String(Math.min(5, p.n ?? 0));
const SORTS = {
  '': ['Як у переписі', () => 0],
  size: ['Спершу найбільше дорослих', (a, b) => (b.n ?? -1) - (a.n ?? -1)],
  land: ['Спершу найбільший посів', (a, b) => (b.sow ?? -1) - (a.sow ?? -1)],
  cows: ['Спершу найбільше корів', (a, b) => (b.cows ?? -1) - (a.cows ?? -1)],
  abc: ['За прізвищем', (a, b) => a.last.localeCompare(b.last, 'uk')],
};

/* ---------- Стан. Він увесь в адресі, тому працюють «Назад» і закладки ---------- */
const BLANK = { tab: 'search', part: '', q: '', st: '', job: '', size: '', sort: '', fam: '', name: '', dim: '' };
const FILTERS = ['q', 'st', 'job', 'size', 'fam', 'name'];
const TABS = ['search', 'charts', 'notes', 'about'];
const S = { ...BLANK };
function read() {
  const p = new URLSearchParams(location.search);
  for (const k in BLANK) S[k] = p.get(k) ?? BLANK[k];
  if (!TABS.includes(S.tab)) S.tab = 'search';
  if (!lists.some((l) => l.id === S.part)) S.part = '';
  if (!SORTS[S.sort]) S.sort = '';
  if (!KINDS[S.st]) S.st = '';
  if (!JOBS[S.job]) S.job = '';
  if (!SIZES[S.size]) S.size = '';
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
  const base = all.filter((p) => (!S.part || p.l.id === S.part) && (!S.st || p.st === S.st) && (!S.job || p.job === S.job)
    && (!S.size || sizeOf(p) === S.size) && (!S.fam || p.fam === S.fam) && (!S.name || p.first === S.name));
  // Спершу початок слова, і лише якщо нічого немає – будь-яка частина слова
  let found = base.filter((p) => tokens.every((t) => p.find.includes(` ${t}`)));
  if (!found.length && tokens.length) found = base.filter((p) => tokens.every((t) => p.find.includes(t)));
  return { tokens, found: found.toSorted(SORTS[S.sort][1]) };
}
const personLink = (p) => {
  const b = el('button', { type: 'button', className: 'link' }, p.ua);
  b.onclick = () => { go({ dim: p.id }); scrollTo(0, 0); };
  return b;
};

function inside(p) {
  const row = (name, ...value) => el('tr', {}, el('th', { scope: 'row' }, name), el('td', {}, value.flat()));
  const rows = [];
  if (p.st) rows.push(row('Господарство', `${KINDS[p.st].toLowerCase()}, ${p.st === 'c' ? 'colonus' : 'inquilinus'}`, p.widow ? '. Господиня – вдова, vidua' : ''));
  if (p.does) rows.push(row('Заняття', p.does, el('span', { className: 'sub', lang: 'la' }, p.la)));
  const grown = [p.sons && count(p.sons, 'син', 'сини', 'синів'), p.dtrs && count(p.dtrs, 'дочка', 'дочки', 'дочок'), p.serv && count(p.serv, 'слуга', 'слуги', 'слуг')].filter(Boolean).join(', ');
  rows.push(row('Дорослих 18–60 років', p.n ?? 'не записано', grown ? `. Окремо зазначено: ${grown}` : ''));
  if (p.sow != null) rows.push(row('Посів', p.sow ? measures(p.sow) : 'не записано'), row('Сіножаті', p.mow ? mowers(p.mow) : 'не записано'));
  if (p.cows != null) rows.push(row('Худоба', [p.cows && cows(p.cows), p.horses && count(p.horses, 'кінь', 'коні', 'коней')].filter(Boolean).join(', ') || 'не записано'));
  const f = familyOf.get(p.fam);
  const kin = f.here.filter((x) => x !== p);
  const sign = p.maybe ? '≈ ' : '';
  if (kin.length) rows.push(row('Те саме прізвище, 1828', kin.flatMap((x, i) => [i ? ', ' : '', personLink(x)])));
  rows.push(...opysRows(opysy, p, row));
  const years = older.filter((_, i) => f.old[i].length).map((l) => l.year);
  if (years.length) rows.push(row(`Те саме прізвище, ${years.join(' і ')}`, sign, linkOld(f)));
  if (f.living) rows.push(row('Те саме прізвище, 1921', `${sign}${f.fam}: `, link1921(f)));
  const near = (d) => {
    const x = p.l.people[p.l.people.indexOf(p) + d];
    if (!x) return null;
    const b = el('button', { type: 'button' }, d < 0 ? `← ${x.ua}` : `${x.ua} →`);
    b.onclick = () => { go({ dim: x.id }); scrollTo(0, 0); };
    return b;
  };
  return el('div', { className: 'inside' }, el('table', { className: 'facts' }, el('tbody', {}, rows)),
    p.q ? el('p', { className: 'note' }, 'Ім’я або прізвище прочитано непевно, звірте зі сканом.') : null,
    el('div', { className: 'links' }, external(p.scan.people, 'Скан аркуша'), p.scan.cattle ? external(p.scan.cattle, 'Скан: худоба й заняття') : null),
    el('div', { className: 'walk' }, near(-1), near(1)));
}

function card(p, tokens, open) {
  const meta = [p.orig, p.st ? (p.widow ? `вдова, ${p.st === 'c' ? 'наділ' : 'желярка'}` : KINDS[p.st].toLowerCase()) : p.does.split('. ')[0]].join(' · ');
  const right = p.st ? (p.mow ? `сіно: ${mowers(p.mow)}` : '') : p.cows ? cows(p.cows) : '';
  const d = el('details', { className: 'house' }, el('summary', {},
    el('span', { className: 'no', title: 'Номер у списку, не номер хати' }, `${p.no}.`),
    el('span', {}, el('b', {}, lit(p.ua, tokens)), el('span', { className: 'sub' }, lit(meta, tokens))),
    el('span', { className: 'ppl' }, p.n ? adults(p.n) : 'понад 60 років', right ? el('span', { className: 'sub' }, right) : null)));
  const fill = () => { if (d.children.length < 2) d.append(inside(p)); };
  if (open) { fill(); d.open = true; }
  d.addEventListener('toggle', () => d.open && fill());
  return d;
}

const vocabulary = [...new Set(all.flatMap((p) => [p.first, p.last, p.fam]))].map((w) => [w, fold(w)]);
const QUICK = ['Копертьош', 'Бойчук', 'Павлюк', 'Сурупа', 'Штайгер', 'Керай', 'Мюллер', 'Добеш'];
function hints() {
  const t = fold(S.q.trim());
  if (S.dim || S.fam) return [];
  if (!t) return [el('span', {}, 'Наприклад:'), ...QUICK.map((s) => chip(s, () => go({ q: s })))];
  if (t.length < 2) return [];
  const to = (page) => () => location.assign(`${page}?q=${encodeURIComponent(S.q.trim())}`);
  const early = older.map((l) => [l.year, l.people.filter((p) => words(`${p.ua} ${p.orig} ${p.fam ?? ''}`).includes(` ${t}`)).length]).filter(([, n]) => n);
  const later = houses.filter((h) => fold(h.sur).startsWith(t)).length;
  return [
    ...opysChips(opysy, t, S.q),
    early.length ? chip(`Є і в переписах ${early.map(([y, n]) => `${y} (${n})`).join(', ')} →`, to('perepys-1715-1720')) : null,
    later ? chip(`Є і в переписі 1921 року (${nHouses(later)}) →`, to('perepys')) : null,
  ].filter(Boolean);
}
function renderSearch() {
  for (const k of ['q', 'st', 'job', 'size', 'sort']) if ($(k).value !== S[k]) $(k).value = S[k];
  document.querySelectorAll('[data-part]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.part === S.part && !S.dim));
  $('hints').replaceChildren(...hints());
  $('filters').hidden = $('tune').hidden = !!S.dim;
  const tuned = ['st', 'job', 'size'].filter((k) => S[k]).length;
  $('tune').textContent = tuned ? `Фільтри й порядок (${tuned})` : 'Фільтри й порядок';
  if (S.dim) {
    const p = byId.get(S.dim);
    $('count').textContent = p.l === village ? 'Село, 1828 рік' : 'Маєток, 1828 рік';
    $('active').replaceChildren(chip(FILTERS.some((k) => S[k]) ? '← До результатів пошуку' : '← До всіх господарств', () => go({ dim: '' })));
    $('list').replaceChildren(card(p, [], true));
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
      el('p', {}, 'Більшої частини списку села серед сканів немає, тож родина могла жити в Бичкові й не потрапити сюди.'),
      alike.length ? el('div', { className: 'chips' }, el('span', {}, 'Можливо, ви шукали:'), alike.map((w) => chip(w, () => go({ q: w })))) : null));
    return;
  }
  const groups = lists.map((l) => [l, found.filter((p) => p.l === l)]).filter(([, g]) => g.length);
  $('count').textContent = nNames(found.length) + (groups.length > 1 ? `: ${groups.map(([l, g]) => `${l.title.toLowerCase()} – ${g.length}`).join(', ')}` : '');
  $('list').replaceChildren(...groups.flatMap(([l, g]) => [el('h2', { className: 'group' }, l === village ? 'Село, номери 141–160' : 'Працівники маєтку'), ...g.map((p) => card(p, tokens, found.length <= 2))]));
}

/* ---------- Графіки ---------- */
function familyTable() {
  const rows = families.filter((f) => f.living || f.old.flat().length).sort((a, b) => b.living - a.living || a.fam.localeCompare(b.fam, 'uk'));
  return el('div', { className: 'scroll' }, el('table', {},
    el('thead', {}, el('tr', {}, ['Прізвище', '1715 і 1720', '1828', '1921'].map((t) => el('th', { scope: 'col' }, t)))),
    el('tbody', {}, rows.map((f) => {
      const b = el('button', { type: 'button', className: 'link' }, f.fam);
      b.onclick = () => show({ fam: f.fam });
      const old = older.flatMap((l, i) => (f.old[i].length ? [`${l.year}: ${f.old[i].length}`] : [])).join(', ');
      return el('tr', {}, el('td', {}, f.maybe ? '≈ ' : '', b), el('td', {}, old), el('td', {}, String(f.here.length)), el('td', {}, f.living ? link1921(f) : null));
    }))));
}
let drawn = false;
function renderCharts() {
  if (drawn) return;
  drawn = true;
  const tile = (v, t) => el('div', {}, el('strong', {}, String(v)), el('span', {}, t));
  const { totals: V } = village, { totals: M } = estate;
  $('tiles').replaceChildren(
    tile(V.rows, 'господарств села підсумував писар до номера 160'),
    tile(V.n, 'людей 18–60 років було в них'),
    tile(M.rows, 'працівник маєтку'),
    tile(M.n, 'людей 18–60 років у їхніх господарствах'),
    tile(M.cows, plural(M.cows, 'корова', 'корови', 'корів') + ' у працівників маєтку'));

  const jobs = Object.entries(JOBS).map(([k, t]) => [t, estate.people.filter((p) => p.job === k).length]).sort((a, b) => b[1] - a[1]);
  const kinds = [[KINDS.c, V.c], [KINDS.i, V.i]];
  const sizes = (l) => Object.entries(SIZES).map(([k, t]) => {
    const n = l.people.filter((p) => sizeOf(p) === k).length;
    return { label: t, tick: k === '0' ? '–' : k === '5' ? '5+' : k, n, tip: `${nNames(n)}\nДорослих: ${t.toLowerCase()}`, open: () => show({ part: l.id, size: k }) };
  });
  const [sv, sm] = lists.map(sizes);
  const ranking = (k, unit) => village.people.filter((p) => p[k]).toSorted((a, b) => b[k] - a[k]).map((p) => [p.ua, p[k], `${unit(p[k])}\n${p.orig}`, p.id]);
  const openOf = (rows) => (name) => show({ dim: rows.find((r) => r[0] === name)[3] });
  const land = ranking('sow', measures), grass = ranking('mow', mowers);
  const herd = tally(estate.people, (p) => String(p.cows)).sort((a, b) => b[0] - a[0]).map(([v, n]) => [+v ? cows(+v) : 'Без корів', n]);
  const names = lists.map((l) => tally(l.people, (p) => p.first).slice(0, 8));
  const kin = families.filter((f) => f.here.length > 2).sort((a, b) => b.here.length - a.here.length || a.fam.localeCompare(b.fam, 'uk')).map((f) => [f.fam, f.here.length, `${nNames(f.here.length)}\n${[...new Set(f.here.map((p) => p.last))].join(', ')}`]);
  const pair = (a, b) => el('div', { className: 'pair' }, [a, b].map((x, i) => el('div', {}, el('h3', {}, lists[i].title), x)));

  $('grid').replaceChildren(
    figure('Ким працювали в маєтку', 'Скільки людей із реєстру мало це заняття. Вдів записано за службою чоловіка.',
      ranked(jobs, { unit: nNames, open: (t) => show({ job: Object.keys(JOBS).find((k) => JOBS[k] === t) }) })),
    figure('Селяни й желяри', 'Підсумок писаря за всі 160 номерів села, разом із тими, чиїх імен ми не бачимо.', ranked(kinds, { unit: nNames })),
    figure('Скільки дорослих у господарстві', 'Господарства за кількістю людей 18–60 років. Риска означає, що числа не записано, бо людині понад 60.',
      [el('div', { className: 'pair' }, [sv, sm].map((b, i) => el('div', {}, el('h3', {}, lists[i].title), columns(b)))),
        table(['Дорослих', 'Село', 'Маєток'], sv.map((b, i) => [b.label, b.n, sm[i].n]))], true),
    figure('Посіви', 'Скільки мірок зерна висівав господар. Лише номери 141–160.', ranked(land, { unit: measures, open: openOf(land) })),
    figure('Сіножаті', 'Скільки косарів потрібно, щоб їх скосити. Лише номери 141–160.', ranked(grass, { unit: mowers, open: openOf(grass) })),
    figure('Корови в працівників маєтку', 'Скільки людей тримало стільки корів. Ще двоє мали по одному коню.', ranked(herd, { unit: nNames, max: estate.people.length })),
    figure('Найчисленніші прізвища', 'Прізвища, які мають три господарства або більше. Схожі написання додано разом.', ranked(kin, { unit: nNames, open: (fam) => show({ fam }) })),
    figure('Імена', 'Найчастіші імена голів господарств.', pair(...names.map((r, i) => ranked(r, { unit: nNames, color: i ? '--women' : '--men', open: (name) => show({ part: lists[i].id, name }) }))), true),
    figure('Прізвища через століття', 'Прізвища 1828 року, які є і в інших переписах. Для 1921 року показано будинки власників, а якщо таких немає, то будинки, де жили люди з цим прізвищем. Знак ≈ означає, що написання різне і збіг лише ймовірний.', familyTable(), true));
}

/* ---------- Примітки писарів ---------- */
const page = (i, k = 'cattle') => estate.scans[i][k];
$('notes-list').append(...[
  { title: 'Обкладинка реєстру', scan: estate.cover, rows: [
    ['Consignatio Manipulantium in Possessione Nagy Botsko existentium et ad Inclytum Regium Camerale Dominium spectantium anno 1828 peracta.', 'Список працівників, які живуть у селі Великий Бичків і належать до славного королівського камерального маєтку, складений 1828 року.']] },
  { title: 'Кого записували', scan: page(0), rows: [
    ['Nomina Lignicidarum et eo spectantium Manipulantium.', 'Імена лісорубів і пов’язаних із ними працівників.'],
    ['Personae utriusque sexus conjugatae aut non conjugatae, inde ab expleto 18vo aetatis anno usque 60mum inclusive.', 'Особи обох статей, одружені й неодружені, від повних 18 до 60 років включно.'],
    ['Salicidae, Lignicidae, Metalli fossores, Carbonarii.', 'Солекопи, лісоруби, рудокопи, вуглярі. У цих стовпцях для Бичкова не записано нікого.']] },
  { title: 'Чия земля під хатами', scan: page(0), rows: [
    ['Domus est in fundo ejusdem Dominii.', 'Будинок стоїть на землі того самого маєтку. Так записано про всіх працівників.']] },
  { title: 'Підпис', scan: page(3), rows: [
    ['Sig[eth?] die 27a May 1828.', 'Сигіт [?], 27 травня 1828 року.'],
    ['Christophorus Jakabffy [?], Inclyti Comitatus Krassoviensis Tabulae Judiciariae Assessor, qua extraneus Conscriptor.', 'Христофор Якабфі [?], засідатель суду комітату Крашшо, переписувач з іншого комітату.'],
    ['Adamus junior Várady, Inclyti Comitatus Maramarosiensis Tabulae Judiciariae Assessor et Ordinarius Notarius, qua domesticus Conscriptor.', 'Адам Вараді молодший, засідатель суду й нотар комітату Мараморош, місцевий переписувач.']] },
].map((n) => el('section', { className: 'latin' }, el('h2', {}, n.title),
  el('ul', {}, n.rows.map(([la, ua]) => el('li', {}, el('div', {}, el('p', { lang: 'la' }, la), el('p', {}, ua))))),
  el('div', { className: 'links' }, external(n.scan, 'Скан аркуша')))));

/* ---------- Події ---------- */
function render() {
  showTab(TABS, S.tab);
  if (S.tab === 'search') renderSearch();
  if (S.tab === 'charts') renderCharts();
}
const options = (id, rows) => $(id).append(...rows.map(([value, textContent]) => el('option', { value, textContent })));
options('st', [['', 'Усі'], ['c', 'Селяни з наділом'], ['i', 'Желяри']]);
options('job', [['', 'Усі'], ...Object.entries(JOBS)]);
options('size', [['', 'Будь-скільки'], ...Object.entries(SIZES)]);
options('sort', Object.entries(SORTS).map(([v, [t]]) => [v, t]));
$('a-s').href = village.scans[0].people;
$('a-m').href = estate.cover;
$('a-kis').href = village.kis;

wireTabs((tab) => go({ tab }));
document.querySelectorAll('[data-part]').forEach((b) => { b.onclick = () => go({ part: b.dataset.part, dim: '' }); });
let typing;
$('q').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => go({ q: $('q').value, dim: '', fam: '', name: '' }, false), 90);
};
// Стан стосується лише села, заняття лише маєтку: одне вимикає інше
$('st').onchange = () => go({ st: $('st').value, job: '' });
$('job').onchange = () => go({ job: $('job').value, st: '' });
for (const k of ['size', 'sort']) $(k).onchange = () => go({ [k]: $(k).value });
$('tune').onclick = () => $('tune').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
addEventListener('popstate', () => { read(); render(); });

read();
render();
