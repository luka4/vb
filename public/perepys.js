import { $, chip, columns, count, el, external, figure, fmt, fold, hideTip, hits, key, latin, lit, opysChips, OPYSY, plural, ranked, showTab, showTip, similar, table, tally, wireTabs, words } from './perepys-spilne.js';

const [{ houses, nations }, oldLists, lists1828, ...opysy] = await Promise.all(['data/perepys.json', 'data/perepys-1715-1720.json', 'data/perepys-1828.json', ...OPYSY.map((y) => `data/opys-${y}.json`)].map((u) => fetch(u).then((r) => {
  if (!r.ok) throw new Error(r.status);
  return r.json();
}))).catch((e) => {
  $('status').textContent = 'Не вдалося завантажити перепис. Оновіть сторінку.';
  throw e;
});
$('status').hidden = true;

const PLACES = { ВБ: 'Великий Бичків', МБ: 'Малий Бичків', НС: 'Новоселиця' };
const VOLUMES = {
  V: 'https://library.hungaricana.hu/en/view/KANepszaml_012_Nagybocsko_Nagybocsko__158_VelikijBicskiv-NagyBocsko/',
  M: 'https://library.hungaricana.hu/en/view/KANepszaml_012_Nagybocsko_Kisbocsko__157_MaliBicskiv-Kisbocsko/',
};
// Підсумки, які записали самі переписувачі
const OFFICIAL = [568, 495, 477, 453, 480, 614, 541, 499, 525, 930];
const QUICK = ['Лукачук', 'Каленюк', 'Мандзюк', 'Мойсюк', 'Павлюк', 'Бойчук', 'Ткач', 'Йосипчук', 'Яцюк'];
const scan = (vol, page) => `${VOLUMES[vol]}?pg=${page}&layout=s`;
const nPeople = (n) => count(n, 'особа', 'особи', 'осіб');
const nHouses = (n) => count(n, 'будинок', 'будинки', 'будинків');

const surnameOf = (name) => name.replace(/\([^()]*\)/g, '').trim().split(/\s+/).slice(1).join(' ');
const digits = (s) => s.match(/\d+/)?.[0] ?? '';

const byNo = new Map();
const people = [];
houses.forEach((h, i) => {
  h.i = i;
  h.oldNo = h.old || h.fam?.old || '';
  h.oldNum = +digits(h.oldNo);
  h.m = h.fam?.m ?? [];
  h.hay = words(`${h.owner} ${h.orig} ${h.note} ${h.sur} ${latin(`${h.owner} ${h.sur}`)}`);
  byNo.set(h.no, h);
  for (const p of h.m) {
    p.h = h;
    p.first = /^[А-ЯІЇЄҐ]/.test(p.n) ? p.n.split(/\s/)[0] : '';
    const full = `${p.n} ${p.f ? surnameOf(p.f) : ''}`;
    p.hay = words(`${full} ${latin(full)}`);
    people.push(p);
  }
});

for (const l of oldLists) for (const p of l.people) p.hay = words(`${p.ua} ${p.orig} ${latin(p.ua)} ${p.fam ?? ''} ${latin(p.fam ?? '')}`);

const surnames = tally(houses, (h) => h.sur);

/* ---------- Стан. Він увесь в адресі, тому працюють «Назад» і закладки ---------- */
const BLANK = { tab: 'search', view: 'houses', q: '', d: '', e: '', from: '', to: '', sort: '', sur: '', name: '', size: '', dim: '' };
const FILTERS = ['q', 'd', 'e', 'from', 'to', 'sur', 'name', 'size'];
const TABS = ['search', 'charts', 'about'];
const S = { ...BLANK };
let limit = 60;
function read() {
  const p = new URLSearchParams(location.search);
  for (const k in BLANK) S[k] = p.get(k) ?? BLANK[k];
  if (!TABS.includes(S.tab)) S.tab = 'search';
  if (S.view !== 'people') S.view = 'houses';
  if (!SORTS[S.view][S.sort]) S.sort = '';
  if (S.dim && !byNo.has(S.dim)) S.dim = '';
}
function go(change, push = true) {
  Object.assign(S, change);
  if (!SORTS[S.view][S.sort]) S.sort = '';
  const p = new URLSearchParams();
  for (const k in BLANK) if (S[k] !== BLANK[k]) p.set(k, S[k]);
  const url = p.size ? `?${p}` : location.pathname;
  history[push ? 'pushState' : 'replaceState'](null, '', url);
  limit = 60;
  render();
}
/** Перехід із графіка: чистий пошук з одним фільтром, місцевість зберігається. */
const show = (change) => { go({ ...BLANK, d: S.d, ...change }); scrollTo(0, 0); };

const inPlace = (h) => !S.d || h.place === S.d || String(h.d) === S.d;

/* ---------- Пошук ---------- */
const byHouse = (a, b) => a.i - b.i;
const oldKey = (h) => h.oldNum || 1e9;
const SORTS = {
  houses: {
    '': ['За новим номером', byHouse],
    old: ['За старим номером', (a, b) => oldKey(a) - oldKey(b) || byHouse(a, b)],
    size: ['Спершу найбільші родини', (a, b) => (b.count || b.m.length) - (a.count || a.m.length) || byHouse(a, b)],
  },
  people: {
    '': ['За номером будинку', (a, b) => byHouse(a.h, b.h)],
    elder: ['Спершу найстарші', (a, b) => (a.y || 9999) - (b.y || 9999)],
    younger: ['Спершу наймолодші', (a, b) => b.y - a.y],
    abc: ['За іменем', (a, b) => a.n.localeCompare(b.n, 'uk')],
  },
};

function query() {
  const number = S.q.trim().replace(/^№\s*/, '').match(/^\d+[a-zа-я]?$/i)?.[0].toLowerCase();
  const tokens = number ? [] : words(S.q).split(' ').filter(Boolean);
  const from = +S.from || 0, to = +S.to || 0;
  const personal = !!(S.e || from || to || S.name);
  const fits = (p) => (!S.e || p.e?.startsWith(S.e)) && (!from || p.y >= from) && (!to || (p.y && p.y <= to)) && (!S.name || p.first === S.name);
  const base = houses.filter((h) => inPlace(h) && (!S.sur || h.sur === S.sur) && (!S.size || (S.size === '13' ? h.count >= 13 : h.count === +S.size)));

  const attempt = (has) => {
    const all = (hay) => tokens.every((t) => has(hay, t));
    if (S.view === 'people') {
      return base.flatMap((h) => h.m.filter((p) => fits(p) && (number ? isNumber(h, number) : all(p.hay))));
    }
    return base.filter((h) => {
      if (number && !isNumber(h, number)) return false;
      const hits = h.m.filter((p) => fits(p) && (!tokens.length || all(p.hay)));
      if (personal) return hits.length > 0 || (all(h.hay) && h.m.some(fits));
      return all(h.hay) || hits.length > 0;
    });
  };
  // Спершу початок слова, і лише якщо нічого немає – будь-яка частина слова
  let has = (hay, t) => hay.includes(` ${t}`);
  let found = attempt(has);
  if (!found.length && tokens.length) found = attempt(has = (hay, t) => hay.includes(t));
  found.sort(SORTS[S.view][S.sort][1]);
  return { found, number, tokens, personal, fits, has };
}
const isNumber = (h, n) => h.no.toLowerCase() === n || (/^\d+$/.test(n) && (h.num === +n || h.oldNum === +n));

const age = (p) => (p.y ? el('span', { className: 'age' }, ` ≈ ${1921 - p.y} р.`) : null);
const personName = (p, tokens) => [...lit(p.n, tokens), p.f ? el('span', { className: 'fam' }, ` ${surnameOf(p.f)}`) : null];

function peopleTable(list, tokens, withHouse) {
  const nation = list.some((p) => p.e);
  const head = ['Ім’я', 'Хто в родині', 'Народження', nation && 'Народність', withHouse && 'Будинок'].filter(Boolean);
  return el('table', { className: withHouse ? 'folk people' : 'folk' },
    el('thead', {}, el('tr', {}, head.map((t) => el('th', { scope: 'col' }, t)))),
    el('tbody', {}, list.map((p) => el('tr', {},
      el('td', {}, personName(p, tokens)),
      el('td', { className: 'n-r' }, p.r),
      el('td', { className: 'n-y' }, p.d, age(p)),
      nation ? el('td', { className: 'n-e' }, p.e ?? '') : null,
      withHouse ? el('td', { className: 'n-h' }, houseLink(p.h), el('span', { className: 'sub' }, p.h.owner)) : null))));
}
const houseName = (h) => (h.num ? `№ ${h.no}` : 'без номера');
function houseLink(h) {
  const b = el('button', { type: 'button', className: 'link' }, houseName(h));
  b.onclick = () => { go({ dim: h.no }); scrollTo(0, 0); };
  return b;
}

function inside(h, tokens) {
  const near = (d) => {
    const x = houses[h.i + d];
    if (!x) return null;
    const b = el('button', { type: 'button' }, d < 0 ? `← ${houseName(x)}` : `${houseName(x)} →`);
    b.onclick = () => { go({ dim: x.no }); scrollTo(0, 0); };
    return b;
  };
  const oldSheet = h.old && h.fam?.old && h.fam.old !== '0' ? `У родинному аркуші старий номер записано як ${h.fam.old}.` : '';
  return el('div', { className: 'inside' },
    h.m.length ? peopleTable(h.m, tokens) : el('p', {}, h.count ? 'Родинного аркуша серед сканів немає, тому імена мешканців невідомі.' : 'У домі ніхто не жив.'),
    h.m.length && h.count && h.m.length !== h.count
      ? el('p', { className: 'note' }, `У списку будинків записано ${nPeople(h.count)}, в аркуші прочитано ${h.m.length}.`) : null,
    h.fam?.note ? el('p', { className: 'note' }, h.fam.note) : null,
    oldSheet ? el('p', { className: 'note' }, oldSheet) : null,
    el('div', { className: 'links' },
      h.fam ? external(scan(h.fam.v, h.fam.pg), 'Скан родинного аркуша') : null,
      external(scan(h.v, h.pg), 'Скан списку будинків')),
    el('div', { className: 'walk' }, near(-1), near(1)));
}

function houseCard(h, r, open) {
  const n = h.count || h.m.length;
  const meta = [h.orig, h.oldNo && h.oldNo !== '0' && `старий № ${h.oldNo}`, `${PLACES[h.place]}, район ${h.d}`, h.note].filter(Boolean).join(' · ');
  const direct = r.tokens.length && r.tokens.every((t) => r.has(h.hay, t));
  const hits = open || (direct && !r.personal) || !(r.tokens.length || r.personal) ? []
    : h.m.filter((p) => r.fits(p) && (direct || r.tokens.every((t) => r.has(p.hay, t))));
  const d = el('details', { className: 'house' }, el('summary', {},
    el('span', { className: 'no' }, h.no),
    el('span', {}, el('b', {}, lit(h.owner, r.tokens)), el('span', { className: 'sub' }, lit(meta, r.tokens)),
      hits.slice(0, 3).map((p) => el('span', { className: 'sub hit' }, personName(p, r.tokens), [p.r, p.d].filter(Boolean).map((t) => `, ${t}`).join(''))),
      hits.length > 3 ? el('span', { className: 'sub' }, `і ще ${hits.length - 3}`) : null),
    el('span', { className: 'ppl' }, n ? `${n} ос.` : 'порожній')));
  const fill = () => { if (d.children.length < 2) d.append(inside(h, r.tokens)); };
  if (open) { fill(); d.open = true; }
  d.addEventListener('toggle', () => d.open && fill());
  return d;
}

const vocabulary = [...new Set([...surnames.map(([s]) => s), ...people.map((p) => surnameOf(p.n)), ...people.map((p) => p.first)])]
  .filter((w) => /^[А-ЯІЇЄҐ][а-яіїєґ’'-]{2,}$/.test(w)).map((w) => [w, fold(w)]);

function hints() {
  const t = fold(S.q.trim());
  if (S.dim || S.sur) return [];
  if (!t) return [el('span', {}, 'Наприклад:'), ...QUICK.map((s) => chip(s, () => go({ q: s })))];
  if (/\d/.test(t) || t.length < 2) return [];
  const match = surnames.filter(([s]) => fold(s).startsWith(t)).slice(0, 7);
  const early = oldLists.map((l) => [l.year, l.people.filter((p) => p.hay.includes(` ${t}`)).length]).filter(([, n]) => n);
  const in1828 = hits(lists1828.flatMap((l) => l.people), t);
  return [
    ...(match.length ? [el('span', {}, 'Власники:'), ...match.map(([s, n]) => chip(s, () => go({ sur: s, q: '', view: 'houses' }), n, `${s}: ${nHouses(n)}`))] : []),
    ...opysChips(opysy, t, S.q),
    ...(early.length ? [chip(`Є і в переписах ${early.map(([y, n]) => `${y} (${n})`).join(', ')} →`, () => location.assign(`perepys-1715-1720?q=${encodeURIComponent(S.q.trim())}`))] : []),
    ...(in1828 ? [chip(`Є і в переписі 1828 (${in1828}) →`, () => location.assign(`perepys-1828?q=${encodeURIComponent(S.q.trim())}`))] : []),
  ];
}
function activeChips() {
  const out = [];
  if (S.sur) out.push(chip(`Власник: ${S.sur} ✕`, () => go({ sur: '' }), '', `Прибрати фільтр: власник ${S.sur}`));
  if (S.name) out.push(chip(`Ім’я: ${S.name} ✕`, () => go({ name: '' }), '', `Прибрати фільтр: ім’я ${S.name}`));
  if (S.size) out.push(chip(`Мешканців у домі: ${S.size}${S.size === '13' ? ' і більше' : ''} ✕`, () => go({ size: '' }), '', 'Прибрати фільтр: кількість мешканців'));
  if (FILTERS.some((k) => S[k])) out.push(chip('Скинути все', () => go({ ...BLANK, view: S.view })));
  return out;
}

function renderSearch() {
  for (const k of ['q', 'd', 'e', 'from', 'to']) if ($(k).value !== S[k]) $(k).value = S[k];
  $('sort').replaceChildren(...Object.entries(SORTS[S.view]).map(([v, [t]]) => el('option', { value: v, textContent: t })));
  $('sort').value = S.sort;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === S.view && !S.dim));
  $('hints').replaceChildren(...hints());
  $('filters').hidden = $('tune').hidden = !!S.dim;
  const tuned = ['d', 'e', 'from', 'to'].filter((k) => S[k]).length;
  $('tune').textContent = tuned ? `Фільтри й порядок (${tuned})` : 'Фільтри й порядок';
  $('more').hidden = true;

  if (S.dim) {
    const h = byNo.get(S.dim);
    $('count').textContent = h.num ? `Будинок № ${h.no}` : 'Будинок без номера';
    const others = FILTERS.some((k) => S[k]);
    $('active').replaceChildren(chip(others ? '← До результатів пошуку' : '← До всіх будинків', () => go({ dim: '' })));
    $('list').replaceChildren(houseCard(h, { tokens: [], fits: () => true }, true));
    return;
  }
  const r = query();
  const { found } = r;
  $('active').replaceChildren(...activeChips());
  if (!found.length) {
    $('count').textContent = 'Нічого не знайдено.';
    const alike = r.tokens.length === 1 ? similar(S.q, vocabulary) : [];
    $('list').replaceChildren(el('div', { className: 'empty' },
      alike.length ? el('div', { className: 'chips' }, el('span', {}, 'Можливо, ви шукали:'), alike.map((w) => chip(w, () => go({ q: w }))))
        : el('p', {}, 'Спробуйте лише початок прізвища, написання латинкою або приберіть фільтри.')));
    return;
  }
  const part = found.slice(0, limit);
  if (S.view === 'people') {
    const n = new Set(found.map((p) => p.h)).size;
    $('count').textContent = `${nPeople(found.length)} у ${n} ${n % 10 === 1 && n % 100 !== 11 ? 'будинку' : 'будинках'}`;
    $('list').replaceChildren(el('div', { className: 'scroll' }, peopleTable(part, r.tokens, true)));
  } else {
    const total = found.reduce((s, h) => s + h.count, 0);
    $('count').textContent = `${nHouses(found.length)}, у ${found.length === 1 ? 'ньому' : 'них'} ${nPeople(total)}`;
    const cards = (list) => list.map((h) => houseCard(h, r, found.length <= 2));
    if (r.number) {
      const isNew = (h) => h.no.toLowerCase() === r.number || h.num === +r.number;
      const groups = [['Новий номер', part.filter(isNew)], ['Старий номер', part.filter((h) => !isNew(h))]];
      $('list').replaceChildren(...groups.filter(([, l]) => l.length).flatMap(([t, l]) => [el('h2', { className: 'group' }, `${t} ${r.number}`), ...cards(l)]));
    } else $('list').replaceChildren(...cards(part));
  }
  $('more').hidden = found.length <= limit;
  $('more').textContent = `Показати ще (залишилося ${found.length - limit})`;
}

/* ---------- Графіки ---------- */

function pyramid(list) {
  const groups = [];
  for (let a = 0; a < 90; a += 5) {
    const from = 1916 - a, to = a ? from + 4 : 1921;
    const g = list.filter((p) => p.y >= from && p.y <= to);
    groups.unshift({ from, to, label: a ? `${a + 1}–${a + 5}` : '0–5', m: g.filter((p) => p.s === 'ч').length, w: g.filter((p) => p.s === 'ж').length });
  }
  while (groups.length > 1 && !groups[0].m && !groups[0].w) groups.shift();
  const max = Math.max(1, ...groups.flatMap((g) => [g.m, g.w]));
  return [key(['--men', 'Чоловіки'], ['--women', 'Жінки']),
    el('div', { className: 'pyr' }, groups.map((g) => {
      const tip = `${g.label} років\nЧоловіки: ${g.m}\nЖінки: ${g.w}\nНародилися ${g.from}–${g.to}`;
      const b = el('button', { type: 'button', 'data-tip': tip, 'aria-label': tip.replaceAll('\n', ', ') },
        el('i', { style: `width:${(g.m / max) * 100}%` }), el('span', {}, g.label), el('i', { style: `width:${(g.w / max) * 100}%` }));
      b.onclick = () => show({ view: 'people', from: String(g.from), to: String(g.to) });
      return b;
    })),
    table(['Вік, років', 'Чоловіки', 'Жінки'], groups.toReversed().map((g) => [g.label, g.m, g.w]))];
}

function scatter(all) {
  const LIMIT = 1300;
  const pts = all.filter((h) => h.num && h.oldNum && h.oldNum <= LIMIT);
  const out = all.filter((h) => h.num && h.oldNum > LIMIT);
  const box = el('div', { className: 'scatter' });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  let near = null;
  const draw = () => {
    const W = Math.round(box.clientWidth);
    if (!W) return;
    const H = Math.round(Math.min(560, Math.max(320, W * 0.6)));
    const [L, R, T, B] = [48, 10, 24, 44];
    const x = (v) => L + (v / 1150) * (W - L - R);
    const y = (v) => H - B - (v / LIMIT) * (H - T - B);
    const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, height: H, role: 'img', 'aria-label': 'Крапковий графік: новий номер будинку і старий номер будинку' });
    for (let v = 0; v <= 1200; v += 200) root.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v) }), svg('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v));
    for (let v = 0; v <= 1000; v += W < 480 ? 250 : 100) root.append(svg('text', { x: x(v), y: H - B + 18, 'text-anchor': 'middle' }, v));
    root.append(svg('text', { x: 0, y: 12 }, '↑ старий номер'), svg('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, 'новий номер →'));
    const dots = pts.map((h) => root.appendChild(svg('circle', { cx: x(h.num), cy: y(h.oldNum), r: W < 480 ? 2.5 : 4 })));
    const pick = (e) => {
      const r = root.getBoundingClientRect();
      const [px, py] = [e.clientX - r.left, e.clientY - r.top];
      let best = -1, dist = 30 ** 2;
      pts.forEach((h, i) => { const d = (x(h.num) - px) ** 2 + (y(h.oldNum) - py) ** 2; if (d < dist) { dist = d; best = i; } });
      near?.classList.remove('on');
      near = dots[best] ?? null;
      const h = pts[best];
      if (!h) { hideTip(); return null; }
      near.classList.add('on');
      root.append(near);
      showTip(`№ ${h.no}, старий № ${h.oldNo}\n${h.owner}`, r.left + x(h.num), r.top + y(h.oldNum));
      return h;
    };
    root.onpointermove = pick;
    root.onpointerleave = () => { near?.classList.remove('on'); hideTip(); };
    root.onclick = (e) => { const h = pick(e); if (h) show({ dim: h.no }); };
    box.replaceChildren(root);
  };
  let last = 0;
  new ResizeObserver(() => { if (box.clientWidth !== last) { last = box.clientWidth; draw(); } }).observe(box);
  const sorted = el('button', { type: 'button', className: 'plain' }, 'Список за старими номерами');
  sorted.onclick = () => show({ sort: 'old' });
  return [box, out.length ? el('p', { className: 'sub' }, `Поза графіком, бо старий номер незвично великий: ${out.map((h) => `№ ${h.no} (старий ${h.oldNo})`).join(', ')}.`) : null, sorted];
}

let drawn = null;
function renderCharts() {
  $('cd').value = S.d;
  if (drawn === S.d) return;
  drawn = S.d;
  const hs = houses.filter(inPlace);
  const ps = hs.flatMap((h) => h.m);
  const lived = hs.filter((h) => h.count);
  const total = hs.reduce((s, h) => s + h.count, 0);
  const years = ps.map((p) => p.y).filter(Boolean).sort((a, b) => a - b);
  const sur = tally(hs, (h) => h.sur);
  const tile = (v, t) => el('div', {}, el('strong', {}, String(v)), el('span', {}, t));
  $('tiles').replaceChildren(
    tile(fmt(total), 'мешканців за списками'),
    tile(fmt(hs.length), plural(hs.length, 'запис у списках будинків', 'записи у списках будинків', 'записів у списках будинків')),
    tile((total / lived.length).toFixed(1).replace('.', ','), 'мешканця в середньому на заселений дім'),
    tile(1921 - years[years.length >> 1], 'років – половина мешканців була не старша'),
    tile(fmt(sur.length), plural(sur.length, 'прізвище власників', 'прізвища власників', 'прізвищ власників')));

  const byYear = new Map(tally(ps, (p) => p.y));
  const births = Array.from({ length: 41 }, (_, i) => 1880 + i).map((y) => {
    const n = byYear.get(y) ?? 0;
    return { label: y, tick: y % 10 ? '' : y, n, tip: `${nPeople(n)}\nНародилися ${y} року`, color: y >= 1915 && y <= 1918 ? '--women' : '',
      open: () => show({ view: 'people', from: String(y), to: String(y) }) };
  });
  const sizes = Array.from({ length: 13 }, (_, i) => i + 1).map((k) => {
    const n = lived.filter((h) => (k < 13 ? h.count === k : h.count >= 13)).length;
    const name = k < 13 ? String(k) : '13+';
    return { label: name, tick: name, n, tip: `${nHouses(n)}\nМешканців: ${name}`, open: () => show({ size: String(k) }) };
  });
  const names = (s) => tally(ps.filter((p) => p.s === s), (p) => p.first).slice(0, 12);
  const [men, women] = [names('ч'), names('ж')];
  const nameMax = Math.max(1, ...men.map((r) => r[1]), ...women.map((r) => r[1]));
  const openName = (name) => show({ view: 'people', name });
  const known = ps.filter((p) => p.e);
  const nat = nations.map((e) => [e, known.filter((p) => p.e.startsWith(e)).length]).filter(([, n]) => n);
  const natHouses = hs.filter((h) => h.m.some((p) => p.e)).length;
  const places = Object.entries(PLACES).map(([k, t]) => [t, houses.filter((h) => h.place === k).reduce((s, h) => s + h.count, 0)]);

  $('grid').replaceChildren(
    figure('Вік і стать', 'Скільки чоловіків і жінок було в кожній віковій групі.', pyramid(ps)),
    figure('Найпоширеніші прізвища', 'Скільки будинків записано на власників із цим прізвищем. Варіанти написання зведено до одного.',
      ranked(sur, { unit: nHouses, open: (s) => show({ sur: s }), top: 15, more: 'Показати всі прізвища' })),
    figure('За роком народження', 'Скільки мешканців 1921 року народилося кожного року. Це ті, хто дожив до перепису, а не всі народжені.',
      [key(['--men', 'Інші роки'], ['--women', '1915–1918, діти воєнних років']), columns(births), table(['Рік', 'Осіб'], births.map((b) => [b.label, b.n]))], true),
    figure('Старі й нові номери будинків', 'Кожна крапка – дім, для якого відомі обидва номери. Крапки, що вишикувалися в лінію, – це будинки, які йшли підряд і за старою, і за новою нумерацією.',
      scatter(hs), true),
    figure('Імена', 'Найчастіші імена, так як їх прочитано в аркушах.', el('div', { className: 'pair' },
      el('div', {}, el('h3', {}, 'Чоловічі'), ranked(men, { unit: nPeople, open: openName, max: nameMax })),
      el('div', {}, el('h3', {}, 'Жіночі'), ranked(women, { unit: nPeople, open: openName, max: nameMax, color: '--women' })))),
    figure('Скільки людей жило в домі', 'Кількість заселених будинків за числом мешканців.', [columns(sizes), table(['Мешканців', 'Будинків'], sizes.map((s) => [s.label, s.n]))]),
    figure('Народність', nat.length ? `Лише частина перепису: ${nPeople(known.length)} у ${natHouses} будинках. Для всього селища співвідношення могло бути іншим.` : '',
      nat.length ? ranked(nat, { unit: nPeople, open: (e) => show({ view: 'people', e }) })
        : el('p', { className: 'none' }, 'Для цієї місцевості народність ще не виписано.')),
    figure('Місцевості', 'Мешканців у кожній місцевості, незалежно від вибраної вище.',
      ranked(places, { unit: nPeople, open: (t) => show({ d: Object.keys(PLACES).find((k) => PLACES[k] === t) }) })));
}

/* ---------- Про перепис ---------- */
function fillAbout() {
  $('a-fam').textContent = houses.filter((h) => h.fam).length;
  $('a-miss').textContent = houses.filter((h) => h.count && !h.fam).map((h) => `№ ${h.no}`).join(', ');
  $('a-nat').textContent = houses.filter((h) => h.m.some((p) => p.e)).length;
  $('a-v').href = scan('V', 0);
  $('a-m').href = scan('M', 0);
  const head = ['Район', 'Місцевість', 'Записів', 'Мешканців', 'У підсумку'];
  $('districts').append(el('thead', {}, el('tr', {}, head.map((t, i) => el('th', { scope: 'col', className: i > 1 ? 'num' : '' }, t)))),
    el('tbody', {}, OFFICIAL.map((o, i) => {
      const a = houses.filter((h) => h.d === i + 1);
      return el('tr', {}, [i + 1, districtPlace(i + 1), a.length, a.reduce((s, h) => s + h.count, 0), o].map((v, k) => el('td', { className: k > 1 ? 'num' : '' }, String(v))));
    })));
}
const districtPlace = (d) => [...new Set(houses.filter((h) => h.d === d && h.num).map((h) => PLACES[h.place]))].join(', ');

/* ---------- Події ---------- */
function render() {
  showTab(TABS, S.tab);
  if (S.tab === 'search') renderSearch();
  if (S.tab === 'charts') renderCharts();
}
const placeOptions = () => [el('option', { value: '', textContent: 'Уся місцевість' }),
  ...Object.entries(PLACES).map(([v, t]) => el('option', { value: v, textContent: t })),
  el('optgroup', { label: 'Райони перепису' }, OFFICIAL.map((_, i) => el('option', { value: String(i + 1), textContent: `Район ${i + 1}: ${districtPlace(i + 1)}` })))];
$('d').append(...placeOptions());
$('cd').append(...placeOptions());
$('e').append(el('option', { value: '', textContent: 'Будь-яка' }), ...nations.map((e) => el('option', { value: e, textContent: e })));

wireTabs((tab) => go({ tab }));
document.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => go({ view: b.dataset.view, dim: '' }); });
let typing;
$('q').oninput = () => {
  clearTimeout(typing);
  typing = setTimeout(() => go({ q: $('q').value, dim: '', sur: '', name: '', size: '' }, false), 90);
};
for (const k of ['d', 'e', 'sort']) $(k).onchange = () => go({ [k]: $(k).value });
for (const k of ['from', 'to']) $(k).oninput = () => { if (!$(k).value || $(k).value.length === 4) go({ [k]: $(k).value }, false); };
$('cd').onchange = () => go({ d: $('cd').value });
$('tune').onclick = () => $('tune').setAttribute('aria-expanded', $('filters').classList.toggle('open'));
$('more').onclick = () => { limit += 120; renderSearch(); };
addEventListener('popstate', () => { read(); limit = 60; render(); });

fillAbout();
read();
render();
