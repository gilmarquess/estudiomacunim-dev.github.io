/* Menu mobile (até 800 px): botão hambúrguer abre e fecha os links */
(() => {
  document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });
  const nav = document.querySelector('.navbar');
  const btn = document.querySelector('.nav-toggle');
  if (!nav || !btn) return;
  const set = (open) => {
    nav.classList.toggle('nav-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  };
  // Celular: a navbar assume a cor da seção que está embaixo dela
  const toned = [...document.querySelectorAll('[data-navtone]')];
  const tones = ['tone-mar', 'tone-terra', 'tone-areia'];
  let raf = 0;
  const paintNav = () => {
    raf = 0;
    nav.classList.remove(...tones);
    if (innerWidth > 800) return;
    const y = 42;
    let tone = null;
    toned.forEach((el) => { const r = el.getBoundingClientRect(); if (r.top <= y && r.bottom > y) tone = el.dataset.navtone; });
    if (tone) nav.classList.add('tone-' + tone);
  };
  const askPaint = () => { if (!raf) raf = requestAnimationFrame(paintNav); };
  addEventListener('scroll', askPaint, { passive: true });
  addEventListener('resize', askPaint);
  paintNav();
  btn.addEventListener('click', () => set(!nav.classList.contains('nav-open')));
  document.querySelectorAll('#nav-links a').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
})();
