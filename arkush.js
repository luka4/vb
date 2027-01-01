const L = window.L;
// повертаємось на ту саму мапу й те саме місце
document.getElementById('back').href = `mapy${sessionStorage.getItem('mapy') ?? ''}`;
const { scans } = await fetch('data/maps.json').then((r) => r.json());
const s = scans.find((x) => x.id === new URLSearchParams(location.search).get('id'));
const title = document.getElementById('title');

if (!s) {
  title.textContent = 'Такого аркуша немає.';
} else {
  title.textContent = `${s.year}. ${s.title}${s.scale ? `, ${s.scale}` : ''}`;
  document.title = `${s.year}: ${s.title} – Великий Бичків`;

  const map = L.map('map', { crs: L.CRS.Simple, minZoom: 0, maxZoom: s.zoom + 2, zoomControl: false, zoomSnap: 0.5 });
  L.control.zoom({ zoomInTitle: 'Наблизити', zoomOutTitle: 'Віддалити' }).addTo(map);
  map.attributionControl.remove();
  const bounds = L.latLngBounds(map.unproject([0, s.h], s.zoom), map.unproject([s.w, 0], s.zoom));
  L.tileLayer(`tiles/scans/${s.id}/{z}/{x}_{y}.webp`, { maxNativeZoom: s.zoom, maxZoom: s.zoom + 2, bounds, noWrap: true }).addTo(map);
  map.fitBounds(bounds);
  map.setMaxBounds(bounds.pad(0.3));
}
