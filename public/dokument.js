// Сторінка документа: ліворуч про що він, праворуч спершу аркуш, а сам документ чи пошук наїжджає на нього
// під час прокручування, після набору прізвища або вибору розділу
const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const tilo = $('#dokument'), arkush = $('.arkush'), zmist = $('.zmist');

/** До початку документа: зі вступу плавно, а всередині документа одразу. */
export function toDoc() {
  const { top } = tilo.getBoundingClientRect();
  scrollTo({ top: scrollY + top, behavior: top > 1 && !still.matches ? 'smooth' : 'instant' });
}
$$('[data-chytaty]').forEach((b) => { b.onclick = (e) => { e.preventDefault(); toDoc(); }; });
$('.vstup-lnk').onclick = (e) => { e.preventDefault(); close(); scrollTo({ top: 0, behavior: still.matches ? 'instant' : 'smooth' }); };

// Посилання на конкретну людину чи вкладку веде одразу до документа
const kind = performance.getEntriesByType('navigation')[0]?.type;
if (location.search && kind !== 'reload' && kind !== 'back_forward') scrollTo({ top: scrollY + tilo.getBoundingClientRect().top, behavior: 'instant' });

/* ---------- Аркуш: позначені рядки ---------- */
if (arkush) {
  const kadr = $('.kadr', arkush), mitky = $$('.mitka', arkush), teksty = $$('.rd', arkush), dali = $('.dali', arkush);
  let now = 0;
  const zoom = () => {
    const m = mitky[now - 1];
    if (!m) { kadr.style.transform = ''; return; }
    const W = arkush.clientWidth, H = arkush.clientHeight - $('figcaption', arkush).offsetHeight * (innerWidth < 960 ? 0 : 1);
    const area = innerWidth < 960 ? $('.vikno', arkush).clientHeight : H;
    const [x, y, w, h] = [m.offsetLeft, m.offsetTop, m.offsetWidth, m.offsetHeight];
    const s = Math.max(1, Math.min(W * .92 / w, area * .7 / h, 2.6));
    const L = kadr.offsetLeft, T = kadr.offsetTop;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const tx = clamp(W / 2 - (x + w / 2) * s - L, W - kadr.offsetWidth * s - L, -L);
    const ty = clamp(area / 2 - (y + h / 2) * s - T, area - kadr.offsetHeight * s - T, -T);
    kadr.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
  };
  const read = (i) => {
    now = i;
    arkush.classList.toggle('blyzko', i > 0);
    mitky.forEach((m, k) => m.setAttribute('aria-pressed', k === i - 1));
    teksty.forEach((t, k) => t.classList.toggle('on', k === i));
    dali.textContent = i === 0 ? dali.dataset.start : i < mitky.length ? 'Далі' : dali.dataset.end;
    zoom();
  };
  mitky.forEach((m, k) => { m.onclick = () => read(now === k + 1 ? 0 : k + 1); });
  dali.onclick = () => read((now + 1) % (mitky.length + 1));
  arkush.addEventListener('keydown', (e) => { if (e.key === 'Escape' && now) read(0); });
  new ResizeObserver(zoom).observe(arkush);
  read(0);
}

/* ---------- Зміст, що стежить за читанням ---------- */
const sub = $('.pidzmist', zmist), button = $('.zmist-knopka', zmist);
let spots = [], picked = null;
function close() { zmist.classList.remove('open'); button?.setAttribute('aria-expanded', 'false'); }
if (button) button.onclick = () => button.setAttribute('aria-expanded', zmist.classList.toggle('open'));
document.addEventListener('click', (e) => { if (!zmist.contains(e.target)) close(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && zmist.classList.contains('open')) { close(); button.focus(); } });

function item(h, inner) {
  const li = document.createElement('li'), b = document.createElement('button');
  b.type = 'button';
  b.textContent = h.textContent;
  b.onclick = () => {
    picked = b;
    close();
    scrollTo({ top: scrollY + h.getBoundingClientRect().top - 24, behavior: still.matches ? 'instant' : 'smooth' });
    spy();
  };
  li.append(b);
  if (inner?.length) { const ol = document.createElement('ol'); ol.append(...inner.map((x) => item(x))); li.append(ol); }
  spots.push([h, b]);
  return li;
}
function outline() {
  if (!sub) return;
  const panel = $('[role=tabpanel]:not([hidden])', tilo), tabs = $('[role=tablist]', zmist);
  spots = [];
  picked = null;
  const heads = tabs ? (panel && panel.id !== 'search' ? $$('h2:not(.vyd)', panel) : []) : $$('h2', tilo);
  sub.replaceChildren(...heads.map((h) => item(h, tabs ? [] : $$('h3', h.closest('section')))));
  document.body.classList.toggle('zi-zmistom', heads.length > 0);
  spots.sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  spy();
}
function spy() {
  const { top } = tilo.getBoundingClientRect();
  // Без аркуша документ стоїть поруч зі вступом, тож читання починається з прокручування
  const reading = arkush || innerWidth < 960 ? top < innerHeight * .5 : top <= 0;
  document.body.classList.toggle('chytaie', reading);
  if (arkush) arkush.inert = top <= 0;
  zmist.classList.toggle('u-vstupi', !reading);
  if (reading) $('.vstup-lnk').removeAttribute('aria-current'); else $('.vstup-lnk').setAttribute('aria-current', 'location');
  if (spots.length && !spots[0][0].isConnected) return outline();
  let cur = null, at = -Infinity;
  if (reading) for (const [h, b] of spots) { const t = h.getBoundingClientRect().top; if (t < innerHeight * .3 && t > at) { cur = b; at = t; } }
  if (reading && picked) cur = picked;
  const before = $('.pidzmist [aria-current]', zmist);
  if (before !== cur) {
    before?.removeAttribute('aria-current');
    cur?.setAttribute('aria-current', 'location');
    $$('.pidzmist > li', zmist).forEach((li) => li.classList.toggle('on', !!cur && li.contains(cur)));
    const box = $('.pro-in');
    if (cur && box.scrollHeight > box.clientHeight) {
      const r = cur.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.bottom > b.bottom - 30 || r.top < b.top + 30) box.scrollTop += r.top - b.top - b.height / 2;
    }
  }
  if (button) button.lastElementChild.textContent = cur ? cur.textContent : '';
}
let waiting = false;
addEventListener('scroll', () => { if (!waiting) { waiting = true; requestAnimationFrame(() => { waiting = false; spy(); }); } }, { passive: true });
addEventListener('resize', spy);
for (const e of ['wheel', 'touchmove', 'keydown']) addEventListener(e, () => { picked = null; }, { passive: true });
document.addEventListener('dokument:tab', () => queueMicrotask(outline));
if (button) outline();
spy();

/* ---------- Пошук із бічної панелі: перша ж літера відкриває документ ---------- */
const start = $('.start'), field = start && $('input', start), q = $('#q');
if (start) {
  const ready = () => $('#status').hidden;
  const go = () => {
    if (!ready()) return;
    if ($('#tab-search').getAttribute('aria-selected') !== 'true') $('#tab-search').click();
    if (field.value) { q.value = field.value; q.dispatchEvent(new Event('input')); }
    field.value = '';
    q.focus({ preventScroll: true });
    q.setSelectionRange(q.value.length, q.value.length);
    toDoc();
    setTimeout(settle, 700);
  };
  // Швидкий набір може перервати плавне прокручування, тоді доводимо його до кінця
  const settle = () => {
    const { top } = tilo.getBoundingClientRect();
    if (document.activeElement === q && top > 1) scrollTo({ top: scrollY + top, behavior: 'instant' });
  };
  q.addEventListener('input', () => { if (tilo.getBoundingClientRect().top > 1) toDoc(); });
  field.oninput = (e) => { if (!e.isComposing) go(); };
  field.addEventListener('compositionend', go);
  start.onsubmit = (e) => { e.preventDefault(); go(); };
  // Якщо людина почала писати, доки дані ще вантажаться
  document.addEventListener('dokument:tab', () => queueMicrotask(() => { if (field.value) go(); }), { once: true });
}
