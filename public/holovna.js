// Головна: мапа за роками, пліт на річці, поява блоків під час прокручування
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ROKY = [
  ['1766', 'На мапі: Bocsko. Найдавніша мапа села, видно кожну хату.'],
  ['1773', 'План садиб робітників скарбниці на берегах Тиси. Хати пронумеровано.'],
  ['1782', 'На мапі: Boczko. Намальовано від руки, будинки червоні.'],
  ['1840', 'Близько 1840 року. На плані: Nagy Bocsko. Садиби рожеві, за Тисою – Handal.'],
  ['1896', 'На мапі: N.-Bocskó і K.-Bocskó. Є залізниця й хімічний завод.'],
  ['1914', 'На мапі: N.-Bocskó. Останній мирний рік Австро-Угорщини.'],
  ['1936', 'На мапі: Vel. Bočkov. Чехословаччина, по Тисі вже проходить кордон.'],
  ['1940', 'На мапі: N.-Bocskó. Угорська мапа з кольоровим лісом.'],
  ['1955', 'На мапі: Vel. Bočkov. Мапа армії США.'],
];
const maps = $$('.mapa > img'), range = $('#roky');
// решту мап вантажимо, лише коли людина береться за повзунок
const load = () => maps.forEach((m) => { if (m.dataset.src) { m.src = m.dataset.src; delete m.dataset.src; } });
const turn = () => {
  const i = +range.value;
  if (i) load();
  maps.forEach((m, k) => m.classList.toggle('on', k === i));
  $('#rik').textContent = ROKY[i][0];
  $('#pro-mapu').textContent = ROKY[i][1];
  range.setAttribute('aria-valuetext', ROKY[i][0]);
};
for (const e of ['pointerenter', 'pointerdown', 'focus']) range.addEventListener(e, load, { once: true });
range.oninput = turn;
turn();

const river = $('.richka'), path = $('.ruslo path'), raft = $('.plit');
let W, H, len;
const float = () => {
  const r = river.getBoundingClientRect(), t = still ? .08 : Math.min(.96, Math.max(.02, (innerHeight * .55 - r.top) / r.height));
  const a = path.getPointAtLength(len * t), b = path.getPointAtLength(len * Math.min(1, t + .004));
  const turnBy = Math.atan2((b.y - a.y) * H / 1000, (b.x - a.x) * W / 100) * 180 / Math.PI - 90;
  raft.style.transform = `translate(${a.x * W / 100}px, ${a.y * H / 1000}px) translate(-50%, -50%) rotate(${turnBy}deg)`;
};
new ResizeObserver(() => {
  W = river.clientWidth; H = river.clientHeight;
  path.setAttribute('d', innerWidth > 760 ? 'M72 -5C78 40 74 80 60 120S45 190 50 250 54.5 330 50 420 45.5 520 50 590 54.5 690 50 760 45.5 880 52 1005'
    : 'M9 -5C4 60 14 110 9 180S5 300 10 380 13 480 8 580 6 700 10 790 12 900 9 1005');
  len = path.getTotalLength();
  float();
}).observe(river);
addEventListener('scroll', () => requestAnimationFrame(float), { passive: true });

if (!still) {
  const see = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('vydno'); see.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.pochatok, .st figure, .st .s, .dokumenty > div, .dokumenty li, .sohodni .kart').forEach((n) => { n.classList.add('zhde'); see.observe(n); });
}
