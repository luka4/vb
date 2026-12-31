const $ = (id) => document.getElementById(id);
const L = window.L;
const HOME = [47.9685, 24.008];
const MODERN = 'osm';

const { layers, scans } = await fetch('data/maps.json').then((r) => r.json()).catch((e) => {
  $('notice').textContent = 'Не вдалося завантажити мапи. Оновіть сторінку.';
  $('notice').hidden = false;
  throw e;
});
const byId = new Map(layers.map((l) => [l.id, l]));

// Стан живе в адресі: #шар/zoom/lat/lng/порівняння («-» – порівняння вимкнено).
// Типово: найстаріша мапа поруч із найновішою, тобто сучасною.
const OFF = '-';
const [hId, hz, hLat, hLng, hOther] = location.hash.slice(1).split('/');
const state = {
  id: byId.has(hId) ? hId : layers[0].id,
  other: byId.has(hOther) ? hOther : MODERN,
  compare: hOther !== OFF,
  opacity: 1,
  split: 0.5,
};
// Мапу немає сенсу порівнювати з нею самою: тоді праворуч сучасна
const other = () => (!state.compare ? null : state.other === state.id ? MODERN : state.other);

const map = L.map('map', { minZoom: 10, maxZoom: 18, zoomControl: false });
L.control.zoom({ zoomInTitle: 'Наблизити', zoomOutTitle: 'Віддалити' }).addTo(map);
L.Control.Scale.include({
  _updateMetric(max) {
    const m = this._getRoundNum(max);
    this._updateScale(this._mScale, m < 1000 ? `${m} м` : `${m / 1000} км`, m / max);
  },
});
L.control.scale({ imperial: false }).addTo(map);
map.attributionControl.setPrefix(false);
map.on('popupopen', (e) => e.popup.getElement().querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Закрити'));
const okView = [hz, hLat, hLng].every((v) => v && Number.isFinite(+v));
// На широкому екрані ближче, щоб найстаріша мапа, яка охоплює лише село, заповнила його
if (okView) map.setView([+hLat, +hLng], +hz);
else map.setView(HOME, map.getSize().x > 760 ? 15 : 14);

// Порядок знизу вгору: сучасна мапа, стара (A), права половина (B: сучасна підкладка + друга стара)
const pane = (name, z) => Object.assign(map.createPane(name), {}).style.zIndex = z;
pane('left', 250);
pane('right', 300);
const osm = (p) => L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  pane: p, maxNativeZoom: 18, maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
});
const base = osm('tilePane').addTo(map);
let offline = false;
base.on('tileerror', () => {
  if (offline) return;
  offline = true;
  notice('Немає інтернету, тому сучасної мапи не видно. Старі мапи працюють.');
});

function oldMap(l, p) {
  const [w, s, e, n] = l.bounds;
  return L.tileLayer(`tiles/${l.id}/{z}/{x}/{y}.webp`, {
    pane: p, minNativeZoom: 10, maxNativeZoom: l.zoom, maxZoom: 18, bounds: [[s, w], [n, e]],
    attribution: l.source, errorTileUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==',
  });
}

// Стрілка підписана роком мапи, до якої веде, лише чотири цифри: «1766–1768» -> «1766». З крайньої мапи далі йти нікуди, тож стрілки там немає
function arrow(id, name, l) {
  const btn = $(id);
  const focused = document.activeElement === btn;
  btn.disabled = !l;
  btn.querySelector('span').textContent = l?.year.match(/\d{4}/)[0] ?? '';
  btn.setAttribute('aria-label', l ? `${name}: ${l.year}` : name);
  if (focused && !l) $(id === 'older' ? 'newer' : 'older').focus();
}

let a = null;
let b = [];
let shown = null;
function draw() {
  a?.remove();
  b.forEach((x) => x.remove());
  const l = byId.get(state.id);
  const with_ = other();
  a = oldMap(l, 'left').setOpacity(state.opacity).addTo(map);
  b = [];
  if (with_) {
    b.push(osm('right').addTo(map));
    if (with_ !== MODERN) b.push(oldMap(byId.get(with_), 'right').addTo(map));
  }
  $('compare').checked = !!with_;
  $('swipe').hidden = $('tagB').hidden = !with_;
  $('tagA').textContent = l.year;
  $('tagB').textContent = with_ === MODERN ? 'Сучасна' : byId.get(with_)?.year ?? '';
  const i = layers.indexOf(l);
  arrow('older', 'Старіша мапа', layers[i - 1]);
  arrow('newer', 'Новіша мапа', layers[i + 1]);
  for (const o of $('other').options) o.disabled = o.value === l.id;
  $('other').value = with_ ?? (state.other === l.id ? MODERN : state.other);
  if (shown !== l) {
    shown = l;
    $('about').replaceChildren(...about(l));
    $('panel').scrollTop = 0;
  }
  clip();
  save();
  hint();
}

function clip() {
  const { x: w, y: h } = map.getSize();
  const x = Math.round(w * state.split);
  const nw = map.containerPointToLayerPoint([0, 0]);
  const at = map.containerPointToLayerPoint([x, 0]).x;
  const rect = (l, r) => `polygon(${l}px ${nw.y}px, ${r}px ${nw.y}px, ${r}px ${nw.y + h}px, ${l}px ${nw.y + h}px)`;
  map.getPane('left').style.clipPath = state.compare ? rect(nw.x, at) : '';
  map.getPane('right').style.clipPath = state.compare ? rect(at, nw.x + w) : '';
  $('swipe').style.left = `${x}px`;
  $('swipe').setAttribute('aria-valuenow', Math.round(state.split * 100));
}

let timer;
function notice(text, action, run) {
  $('notice').replaceChildren(text);
  if (action) {
    const btn = el('button', { type: 'button', textContent: action });
    btn.onclick = () => { $('notice').hidden = true; run(); };
    $('notice').append(btn);
  }
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('notice').hidden = true; }, 12000);
}
function hint() {
  const [w, s, e, n] = byId.get(state.id).bounds;
  const area = L.latLngBounds([s, w], [n, e]);
  $('notice').hidden = true;
  if (!area.contains(map.getCenter())) {
    notice('На цій мапі немає місця, яке зараз на екрані.', 'Показати, що на ній є', () => map.panInsideBounds(area));
  }
}
function save() {
  const c = map.getCenter();
  const parts = [state.id, map.getZoom(), c.lat.toFixed(5), c.lng.toFixed(5), state.compare ? state.other : OFF];
  history.replaceState(null, '', `#${parts.join('/')}`);
  sessionStorage.setItem('mapy', location.hash);
}

function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
}
const link = (href, text) => el('a', { href, textContent: text, rel: 'noreferrer' });

// «1:75 000» -> «1 см на мапі – 750 м»
function scaleText(scale) {
  const m = Number(scale.split(':')[1].replace(/\s/g, '')) / 100;
  return `1 см на мапі – ${m >= 1000 ? `${m / 1000} км` : `${m} м`}`;
}

function about(l) {
  const links = el('p');
  if (l.scan) links.append(link(`arkush?id=${l.scan}`, l.scan_text ?? 'Уся мапа з підписами'));
  links.append(link(l.url, `Джерело: ${l.source}`));
  links.className = 'links';
  const facts = el('dl');
  const fact = (name, text) => facts.append(el('dt', { textContent: name }), el('dd', { textContent: text }));
  fact('Назва на мапі', l.name);
  if (l.scale) fact('Масштаб', `${l.scale} (${scaleText(l.scale)})`);
  fact('Можливий зсув', l.accuracy);
  return [
    el('h1', { textContent: l.year }),
    el('p', { className: 'title', textContent: l.title }),
    el('p', { textContent: l.about }),
    facts, links,
  ];
}

const step = (d) => { state.id = layers[layers.indexOf(byId.get(state.id)) + d].id; draw(); };
$('older').onclick = () => step(-1);
$('newer').onclick = () => step(1);

// Весь екран: мапа накриває сторінку, а де браузер уміє (не на iPhone), ховає і його панелі
const stage = $('stage');
function full(on) {
  stage.classList.toggle('full', on);
  document.querySelector('.bar').inert = $('panel').inert = on;
  $('full').querySelector('span').textContent = on ? 'Згорнути' : 'На весь екран';
}
$('full').onclick = () => {
  const on = !stage.classList.contains('full');
  full(on);
  if (on) stage.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen();
};
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) full(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.fullscreenElement) full(false); });
new ResizeObserver(() => map.invalidateSize({ animate: false })).observe($('map'));

$('other').append(el('option', { value: MODERN, textContent: 'Сучасна' }),
  ...layers.toReversed().map((l) => el('option', { value: l.id, textContent: `${l.year}: ${l.title}` })));
$('other').onchange = () => { state.other = $('other').value; state.compare = true; draw(); };
$('compare').onchange = () => { state.compare = $('compare').checked; draw(); };
$('fade').onclick = () => {
  $('fader').hidden = !$('fader').hidden;
  $('fade').setAttribute('aria-expanded', !$('fader').hidden);
};
$('opacity').oninput = () => { state.opacity = $('opacity').value / 100; a.setOpacity(state.opacity); };

const swipe = $('swipe');
const setSplit = (v) => { state.split = Math.min(0.98, Math.max(0.02, v)); clip(); };
swipe.onpointerdown = (e) => { swipe.setPointerCapture(e.pointerId); e.preventDefault(); swipe.focus(); };
swipe.onpointermove = (e) => {
  if (!swipe.hasPointerCapture(e.pointerId)) return;
  const r = $('map').getBoundingClientRect();
  setSplit((e.clientX - r.left) / r.width);
};
swipe.onkeydown = (e) => {
  const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key];
  if (d) { e.preventDefault(); setSplit(state.split + d); }
};
map.on('move zoom resize viewreset', clip);
map.on('moveend', save);

for (const s of scans) {
  $('scans').append(el('li', {}, el('a', { href: `arkush?id=${s.id}` },
    el('span', { className: 'year', textContent: s.year }),
    el('span', { textContent: s.scale ? `${s.title}, ${s.scale}` : s.title }))));
}

draw();
if (!hId) notice('Тягніть червоний кружок');
