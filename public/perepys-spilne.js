// Спільне для сторінок /perepys і /perepys-1715-1720: пошук, графіки, підказка, вкладки
import { toDoc } from './dokument.js';
export { toDoc };
export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('data-') || k.startsWith('aria-') || k === 'style') n.setAttribute(k, v);
    else n[k] = v;
  }
  n.append(...kids.flat().filter((x) => x != null && x !== ''));
  return n;
}

export const plural = (n, one, few, many) => {
  const t = n % 100, u = n % 10;
  return t > 10 && t < 20 ? many : u === 1 ? one : u > 1 && u < 5 ? few : many;
};
export const fmt = (n) => (n < 10000 ? String(n) : n.toLocaleString('uk'));
export const count = (n, ...f) => `${fmt(n)} ${plural(n, ...f)}`;

// Зводить різні написання до одного: Мойсюк = Мойсук, Lukačuk = Lukacsuk = lukacuk
export function fold(s) {
  return s.toLowerCase().normalize('NFD')
    .replace(/([a-z])[\u0300-\u036f]+/g, '$1').replace(/[\u0300-\u0305\u0307\u0309-\u036f]/g, '').normalize('NFC')
    .replace(/[’'ʼ`ь]/g, '').replace(/ґ/g, 'г').replace(/ю/g, 'у').replace(/є/g, 'е').replace(/ё/g, 'е')
    .replace(/c[szh]/g, 'c').replace(/s[zh]/g, 's').replace(/z[sh]/g, 'z').replace(/w/g, 'v').replace(/[yj]/g, 'i')
    .replace(/th/g, 't').replace(/iu/g, 'u').replace(/([a-z])\1/g, '$1');
}
export const words = (s) => ` ${fold(s).replace(/[^a-zа-яіїй0-9]+/g, ' ').trim()} `;
// Українське ім'я латинкою: допомагає там, де написання з оригіналу не виписано
export const LATIN = { а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'e', ж: 'z', з: 'z', и: 'i', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'ch', ц: 'c', ч: 'c', ш: 's', щ: 'sc', ь: '', ю: 'u', я: 'a' };
export const latin = (s) => s.toLowerCase().replace(/[а-яіїєґ]/g, (c) => LATIN[c] ?? '');

export const tally = (list, key) => {
  const c = new Map();
  for (const x of list) { const k = key(x); if (k) c.set(k, (c.get(k) ?? 0) + 1); }
  return [...c].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'uk'));
};

/** Текст, у якому слова зі збігом підсвічено. */
export function lit(text, tokens) {
  if (!tokens?.length) return [text];
  return text.split(/([^\s(),;«»/]+)/).map((w, i) => {
    const f = i % 2 ? fold(w) : '';
    return f && tokens.some((t) => f.startsWith(t) || (t.length > 2 && f.includes(t))) ? el('mark', {}, w) : w;
  });
}

export const external = (href, text) => el('a', { href, target: '_blank', rel: 'noopener noreferrer', textContent: text });

export function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
    prev = cur;
  }
  return prev[b.length];
}
/** Схожі слова на випадок одруку. vocabulary: [[слово, fold(слово)]] */
export function similar(q, vocabulary) {
  const f = fold(q.trim());
  const max = f.length < 5 ? 1 : f.length < 9 ? 2 : 3;
  return vocabulary.map(([w, x]) => [w, distance(f, x)]).filter(([, n]) => n <= max).sort((a, b) => a[1] - b[1]).slice(0, 6).map(([w]) => w);
}

/** Скільки людей у списку мають слово, що починається на t */
export const hits = (people, t) => people.filter((p) => words(`${p.ua} ${p.orig} ${p.fam ?? ''} ${p.also ?? ''}`).includes(` ${t}`)).length;
/** Описи маєтку: кожен рік – окрема сторінка /opys-РІК. 1489 – імена з книги Белая, там кілька списків одразу */
export const OPYSY = [1489, 1672, 1684, 1702, 1711];
export const opysYear = (y) => (y === 1489 ? '1489–1678' : String(y));
/** Рядки картки «Те саме прізвище» в описах, крім року skip */
export const opysRows = (opysy, p, row, skip) => opysy.filter((o) => o.year !== skip).flatMap((o) => {
  const same = o.people.filter((x) => x.fam === p.fam);
  if (!p.fam || !same.length) return [];
  const href = `opys-${o.year}?fam=${encodeURIComponent(p.fam)}`;
  return [row(`Те саме прізвище, ${opysYear(o.year)}`, p.maybe || same.every((x) => x.maybe) ? '≈ ' : '', el('a', { href }, [...new Set(same.map((x) => x.ua))].join(', ')))];
});
/** Кнопки під пошуком: у яких описах є люди з таким словом */
export const opysChips = (opysy, t, q, skip) => {
  const found = opysy.filter((o) => o.year !== skip).map((o) => [o.year, hits(o.people, t)]).filter(([, n]) => n);
  return found.length ? [el('span', {}, found.length > 1 ? 'Є і в описах:' : 'Є і в описі:'),
    ...found.map(([y, n]) => chip(`${opysYear(y)} (${n}) →`, () => location.assign(`opys-${y}?q=${encodeURIComponent(q.trim())}`)))] : [];
};
export const chip = (text, run, small, label) => {
  const b = el('button', { type: 'button' }, text, small ? el('small', {}, ` ${small}`) : null);
  if (label) b.setAttribute('aria-label', label);
  b.onclick = run;
  return b;
};

/* ---------- Графіки ---------- */
export const table = (head, rows) => el('details', {}, el('summary', {}, 'Показати числа'), el('div', { className: 'scroll' },
  el('table', {}, el('thead', {}, el('tr', {}, head.map((t, i) => el('th', { scope: 'col', className: i ? 'num' : '' }, t)))),
    el('tbody', {}, rows.map((r) => el('tr', {}, r.map((v, i) => el('td', { className: i ? 'num' : '' }, String(v)))))))));
export const figure = (title, note, body, wide) => el('section', { className: `fig${wide ? ' wide' : ''}` }, el('h2', {}, title), note ? el('p', {}, note) : null, body);
export const key = (...items) => el('div', { className: 'key' }, items.map(([c, t]) => el('span', {}, el('i', { style: `background:var(${c})` }), t)));

export function ranked(rows, { unit, open, color, mark, top = rows.length, more, max = Math.max(...rows.map((r) => r[1])) }) {
  const box = el('div', { className: 'rank' });
  if (color) box.style.setProperty('--c', `var(${color})`);
  const fill = (list) => box.replaceChildren(...list.map(([name, n, tip]) => {
    const b = el(open ? 'button' : 'div', { ...(open && { type: 'button' }), 'data-tip': tip ?? `${unit(n)}\n${name}` }, el('span', {}, name),
      el('span', { className: 'track' }, el('b', { style: `width:${(n / max) * 100}%${mark === name ? ';background:var(--women)' : ''}` }), el('em', {}, fmt(n))));
    if (open) b.onclick = () => open(name);
    return b;
  }));
  fill(rows.slice(0, top));
  if (rows.length <= top || !more) return [box];
  const btn = el('button', { type: 'button', className: 'plain' }, `${more} (${rows.length})`);
  let all = false;
  btn.onclick = () => { all = !all; fill(all ? rows : rows.slice(0, top)); btn.textContent = all ? 'Згорнути' : `${more} (${rows.length})`; };
  return [box, btn];
}

export const niceStep = (max) => [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((s) => max / s <= 5) ?? 1000;
/** Стовпчики. rows: [{ label, tick, n, tip, color, open }] */
export function columns(rows) {
  const peak = Math.max(1, ...rows.map((r) => r.n));
  const step = niceStep(peak);
  const max = Math.ceil(peak / step) * step;
  const lines = [];
  for (let v = step; v <= max; v += step) lines.push(el('div', { className: 'line', style: `bottom:${(v / max) * 100}%` }, el('span', {}, String(v))));
  return el('div', { className: 'cols' },
    el('div', { className: 'plot' }, lines, rows.map((r) => {
      const b = el('button', { type: 'button', 'data-tip': r.tip, 'aria-label': r.tip.replace('\n', ', ') },
        el('b', { style: `height:${(r.n / max) * 100}%${r.color ? `;background:var(${r.color})` : ''}` }));
      b.onclick = r.open;
      return b;
    })),
    el('div', { className: 'ticks', 'aria-hidden': 'true' }, rows.map((r) => el('span', {}, r.tick))));
}

/* ---------- Підказка ---------- */
export const tip = $('tip');
export function showTip(text, x, y) {
  tip.textContent = text;
  tip.hidden = false;
  const { width: w, height: h } = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(6, Math.min(document.documentElement.clientWidth - w - 6, x - w / 2))}px`;
  tip.style.top = `${y - h - 12 > 4 ? y - h - 12 : y + 18}px`;
}
export function hideTip() { tip.hidden = true; }
$('charts').addEventListener('pointermove', (e) => {
  const t = e.target.closest?.('[data-tip]');
  if (t) showTip(t.dataset.tip, e.clientX, e.clientY);
  else if (!e.target.closest?.('.scatter svg')) hideTip();
});
$('charts').addEventListener('pointerleave', hideTip);
$('charts').addEventListener('focusin', (e) => {
  if (!e.target.matches('[data-tip]:focus-visible')) return;
  const r = e.target.getBoundingClientRect();
  showTip(e.target.dataset.tip, r.left + r.width / 2, r.top);
});
$('charts').addEventListener('focusout', hideTip);
addEventListener('scroll', hideTip, { passive: true });

/* ---------- Вкладки ---------- */
export function showTab(tabs, active) {
  hideTip();
  for (const t of tabs) {
    $(t).hidden = t !== active;
    $(`tab-${t}`).setAttribute('aria-selected', t === active);
    $(`tab-${t}`).tabIndex = t === active ? 0 : -1;
  }
  document.dispatchEvent(new Event('dokument:tab'));
}
export function wireTabs(open) {
  const tabs = [...document.querySelectorAll('[role=tab]')];
  for (const [i, b] of tabs.entries()) {
    b.onclick = () => { open(b.id.slice(4)); toDoc(); };
    b.onkeydown = (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (step) { e.preventDefault(); const t = tabs[(i + step + tabs.length) % tabs.length]; t.focus({ preventScroll: true }); t.click(); }
    };
  }
}
