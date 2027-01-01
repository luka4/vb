// Спільне для трьох варіантів: меню, поява блоків, відмінювання чисел
const S$ = (s, r = document) => r.querySelector(s), S$$ = (s, r = document) => [...r.querySelectorAll(s)];
const slovo = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c;
const maino = ([, , sons, oxen, horses, cows, sheep, pigs, bees]) => [
  [sons, 'син', 'сини', 'синів'], [oxen, 'віл', 'воли', 'волів'], [horses, 'кінь', 'коні', 'коней'], [cows, 'корова', 'корови', 'корів'],
  [sheep, 'вівця', 'вівці', 'овець'], [pigs, 'свиня', 'свині', 'свиней'], [bees, 'вулик', 'вулики', 'вуликів'],
].filter(([n]) => n).map(([n, ...f]) => `${n} ${slovo(n, ...f)}`);
{
  const menu = S$('dialog.menu');
  S$$('[data-menu]').forEach((b) => { b.onclick = () => { menu.showModal(); document.documentElement.style.overflow = 'hidden'; }; });
  menu.addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  menu.addEventListener('click', (e) => { if (e.target === menu || e.target.closest('[data-close], a[href^="#"]')) menu.close(); });
  if (location.hash === '#menu') menu.showModal();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    const see = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); see.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    S$$('[data-r]').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; el.classList.add('wait'); see.observe(el); });
  }
}
