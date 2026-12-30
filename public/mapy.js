const $ = (id) => document.getElementById(id);
const L = window.L;
const HOME = [47.9685, 24.008];
const MODERN = 'osm';

const [{ layers, scans }, landmarks] = await Promise.all(
  ['data/maps.json', 'data/landmarks.json'].map((u) => fetch(u).then((r) => r.json())),
).catch((e) => {
  $('notice').textContent = 'Не вдалося завантажити мапи. Оновіть сторінку.';
  $('notice').hidden = false;
  throw e;
});
const byId = new Map(layers.map((l) => [l.id, l]));

// Стан живе в адресі: #шар/zoom/lat/lng[/порівняння]
const [hId, hz, hLat, hLng, hOther] = location.hash.slice(1).split('/');
const state = {
  id: byId.has(hId) ? hId : (byId.has('1896') ? '1896' : layers[0].id),
  other: byId.has(hOther) || hOther === MODERN ? hOther : null,
  opacity: 1,
  split: 0.5,
};

const map = L.map('map', { minZoom: 10, maxZoom: 18, zoomControl: false });
L.control.zoom({ zoomInTitle: 'Наблизити', zoomOutTitle: 'Віддалити' }).addTo(map);
const home = L.control({ position: 'topleft' });
home.onAdd = () => {
  const btn = el('button', { type: 'button', className: 'home-view', textContent: 'До Бичкова' });
  btn.onclick = () => map.setView(HOME, 14);
  L.DomEvent.disableClickPropagation(btn);
  return btn;
};
home.addTo(map);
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
map.setView(okView ? [+hLat, +hLng] : HOME, okView ? +hz : 14);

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

let a = null;
let b = [];
function draw() {
  a?.remove();
  b.forEach((x) => x.remove());
  const l = byId.get(state.id);
  a = oldMap(l, 'left').setOpacity(state.opacity).addTo(map);
  b = [];
  if (state.other) {
    b.push(osm('right').addTo(map));
    if (state.other !== MODERN) b.push(oldMap(byId.get(state.other), 'right').addTo(map));
  }
  $('compare').checked = !!state.other;
  $('swipe').hidden = $('tagB').hidden = !state.other;
  $('tagA').textContent = $('now').textContent = l.year;
  $('name').textContent = l.title;
  $('older').disabled = l === layers[0];
  $('newer').disabled = l === layers.at(-1);
  $('tagB').textContent = state.other === MODERN ? 'Сучасна' : byId.get(state.other)?.year ?? '';
  renderList();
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
  map.getPane('left').style.clipPath = state.other ? rect(nw.x, at) : '';
  map.getPane('right').style.clipPath = state.other ? rect(at, nw.x + w) : '';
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
  const parts = [state.id, map.getZoom(), c.lat.toFixed(5), c.lng.toFixed(5)];
  if (state.other) parts.push(state.other);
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
  return el('div', { className: 'about' },
    el('p', { textContent: l.about }),
    el('p', { className: 'meta', textContent: `Назва на мапі: ${l.name}. ${l.scale ? `Масштаб ${l.scale}. ` : ''}Може бути зсунута відносно сучасної: ${l.accuracy}.` }),
    links);
}

const items = new Map();
for (const l of layers) {
  const btn = el('button', { type: 'button' },
    el('span', { className: 'year', textContent: l.year }), el('span', { textContent: l.title }),
    el('span', { className: 'scale', textContent: l.scale ? scaleText(l.scale) : 'Масштаб не визначено' }));
  btn.onclick = () => { state.id = l.id; draw(); };
  const li = el('li', {}, btn);
  items.set(l.id, { li, btn, l });
  $('layers').append(li);
}
function renderList() {
  for (const { li, btn, l } of items.values()) {
    const on = l.id === state.id;
    btn.setAttribute('aria-pressed', on);
    li.querySelector('.about')?.remove();
    if (on) li.append(about(l));
  }
}

const step = (d) => {
  state.id = layers[layers.indexOf(byId.get(state.id)) + d].id;
  draw();
};
$('older').onclick = () => step(-1);
$('newer').onclick = () => step(1);

$('other').append(el('option', { value: MODERN, textContent: 'Сучасна мапа' }),
  ...layers.map((l) => el('option', { value: l.id, textContent: `${l.year}: ${l.title}` })));
$('other').value = state.other ?? MODERN;
function compare(on) {
  const was = state.other;
  state.other = on ? $('other').value : null;
  draw();
  if (on && !was) notice('Тягніть червоний кружок ліворуч або праворуч.');
}
$('other').onchange = () => compare(true);
$('compare').onchange = () => compare($('compare').checked);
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

const KIND = { church: 'Церква', cemetery: 'Цвинтар' };
const label = (m) => (!m.name ? KIND[m.kind] : /^(церква|храм|цвинтар)/i.test(m.name) ? m.name : `${KIND[m.kind]}: ${m.name}`);
const marks = L.layerGroup(landmarks.filter((m) => KIND[m.kind]).map((m) => {
  return L.marker([m.lat, m.lon], {
    title: label(m), alt: label(m), icon: L.divIcon({ className: `mark ${m.kind}`, iconSize: [34, 34] }),
  }).bindPopup(el('span', { textContent: label(m) }));
}));
$('landmarks').onchange = () => ($('landmarks').checked ? marks.addTo(map) : marks.remove());

for (const s of scans) {
  $('scans').append(el('li', {}, el('a', { href: `arkush?id=${s.id}` },
    el('span', { className: 'year', textContent: s.year }),
    el('span', { textContent: s.scale ? `${s.title}, ${s.scale}` : s.title }))));
}

draw();
