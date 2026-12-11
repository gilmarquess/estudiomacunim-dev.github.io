/* Galeria horizontal com paralaxe — adaptada de "Horizontal Parallax Gallery" (Codrops / David Faure), versão 2D/DOM, em JavaScript puro.
   Inclui visualizador: clique na foto para expandir, com setas, tecla Esc e botão X. */
(function () {
  const wrapper = document.getElementById('gallery');
  const track = document.getElementById('galleryTrack');
  if (!wrapper || !track) return;

  const figures = Array.from(track.querySelectorAll('.gallery__media'));
  const images = track.querySelectorAll('.gallery__img');
  const state = { current: 0, target: 0, ease: 0.07, limit: 0 };
  const clamp = (min, max, v) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- Galeria ----------
  let lbOpen = false;

  function setLimit() {
    state.limit = Math.max(0, track.scrollWidth - wrapper.clientWidth);
  }

  // Roda do mouse: no topo da página, a roda move as fotos. Ao chegar no fim da galeria,
  // a próxima rolagem para baixo segue para a página (avaliações e rodapé).
  window.addEventListener('wheel', (e) => {
    if (lbOpen) { e.preventDefault(); return; }
    const atTop = window.scrollY < 2;
    const atEnd = state.target >= state.limit - 1;
    if (atTop && !(e.deltaY > 0 && atEnd)) {
      e.preventDefault();
      state.target += e.deltaY;
    }
  }, { passive: false });

  let dragging = false, moved = false, startX = 0, startTarget = 0, downFigure = -1;
  wrapper.addEventListener('pointerdown', (e) => {
    if (lbOpen) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startTarget = state.target;
    downFigure = figures.indexOf(e.target.closest('.gallery__media'));
    wrapper.setPointerCapture(e.pointerId);
    wrapper.classList.add('is-dragging');
  });
  wrapper.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 6) moved = true;
    state.target = startTarget - dx;
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    wrapper.classList.remove('is-dragging');
    // Clique (sem arrastar) abre a foto
    if (!moved && downFigure > -1 && e.type === 'pointerup') openAt(downFigure);
  };
  wrapper.addEventListener('pointerup', endDrag);
  wrapper.addEventListener('pointercancel', endDrag);

  // Paralaxe: cada foto se move ao contrário, conforme sua posição na tela
  function applyParallax() {
    const vw = window.innerWidth;
    const center = vw * 0.5;
    images.forEach((img) => {
      const rect = img.parentElement.getBoundingClientRect();
      const elementCenter = rect.left + rect.width * 0.5;
      const t = clamp(-1, 1, (elementCenter - center) / center);
      img.style.transform = `translate3d(${-t * 10}%, 0, 0)`;
    });
  }

  function renderGallery() {
    state.target = clamp(0, state.limit, state.target);
    state.current = lerp(state.current, state.target, state.ease);
    track.style.transform = `translate3d(${state.current < 0.01 ? 0 : -state.current}px, 0, 0)`;
    applyParallax();
    requestAnimationFrame(renderGallery);
  }

  // ---------- Visualizador ----------
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const btnClose = document.getElementById('lbClose');
  const btnPrev = document.getElementById('lbPrev');
  const btnNext = document.getElementById('lbNext');
  const EASE = 'power3.inOut';
  const DUR = 0.7;
  let index = 0;
  let busy = false;

  const gs = (typeof gsap !== 'undefined') ? gsap : null;

  // Retângulo da foto em tela cheia (mantém a proporção natural)
  // Tela cheia: a foto cobre a janela inteira (object-fit: cover)
  function fullRect() {
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  }

  // Sempre o arquivo original: data-full, se existir, senão o próprio src
  const fullSrc = (img) => img.dataset.full || img.src;

  function thumbRect(i) {
    const r = figures[i].getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  function setBox(r) {
    Object.assign(lbImg.style, {
      left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
    });
  }

  function loadSrc(src) {
    return new Promise((resolve) => {
      const pre = new Image();
      pre.onload = () => resolve(pre);
      pre.onerror = () => resolve(pre);
      pre.src = src;
    });
  }

  // Carrega o arquivo original em segundo plano e troca a imagem quando estiver pronto
  function loadFull(i) {
    const src = fullSrc(images[i]);
    loadSrc(src).then(() => {
      if (lbOpen && index === i) lbImg.src = src;
    });
  }

  async function openAt(i) {
    if (busy) return;
    busy = true;
    index = i;
    lbOpen = true;
    const img = images[i];
    lbImg.src = img.src; // miniatura: aparece na hora
    lbImg.alt = img.alt;
    loadFull(i);
    setBox(thumbRect(i));
    lbImg.style.borderRadius = '16px';
    lb.classList.add('open');
    lb.setAttribute('aria-hidden', 'false');
    const target = fullRect();
    if (gs) {
      gs.set(lbImg, { opacity: 1 });
      gs.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: DUR, ease: EASE });
      gs.to(lbImg, { ...target, borderRadius: 0, duration: DUR, ease: EASE, onComplete: () => { busy = false; } });
    } else {
      lbImg.style.opacity = 1;
      setBox(target);
      busy = false;
    }
  }

  async function closeLb() {
    if (!lbOpen || busy) return;
    busy = true;
    const back = thumbRect(index);
    const visible = back.top + back.height > 0 && back.top < window.innerHeight &&
                    back.left + back.width > 0 && back.left < window.innerWidth;
    const done = () => {
      lb.classList.remove('open');
      lb.setAttribute('aria-hidden', 'true');
      lbOpen = false;
      busy = false;
    };
    if (gs) {
      // Volta para a posição da miniatura (se ela estiver na tela); senão, só some
      if (visible) {
        gs.to(lbImg, { ...back, borderRadius: 16, duration: DUR, ease: EASE });
        gs.to(lb, { opacity: 0, duration: DUR, ease: EASE, onComplete: done });
      } else {
        gs.to(lbImg, { opacity: 0, duration: 0.3 });
        gs.to(lb, { opacity: 0, duration: 0.4, ease: EASE, onComplete: done });
      }
    } else {
      done();
    }
  }

  async function go(dir) {
    if (!lbOpen || busy) return;
    busy = true;
    const next = (index + dir + images.length) % images.length;
    const thumb = images[next].src;
    await loadSrc(thumb);
    const target = fullRect();
    index = next;
    if (gs) {
      gs.to(lbImg, { opacity: 0, duration: 0.18, onComplete: () => {
        lbImg.src = thumb;
        lbImg.alt = images[next].alt;
        loadFull(next);
        setBox(target);
        gs.to(lbImg, { opacity: 1, duration: 0.35, ease: EASE, onComplete: () => { busy = false; } });
      } });
    } else {
      lbImg.src = src;
      setBox(target);
      busy = false;
    }
  }

  btnClose.addEventListener('click', closeLb);
  btnPrev.addEventListener('click', () => go(-1));
  btnNext.addEventListener('click', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (!lbOpen) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  window.addEventListener('resize', () => {
    if (lbOpen && !busy) setBox(fullRect());
  });

  window.addEventListener('resize', setLimit);
  window.addEventListener('load', setLimit);
  setLimit();
  requestAnimationFrame(renderGallery);
})();
