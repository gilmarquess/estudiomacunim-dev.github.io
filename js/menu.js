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
  btn.addEventListener('click', () => set(!nav.classList.contains('nav-open')));
  document.querySelectorAll('#nav-links a').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
})();
