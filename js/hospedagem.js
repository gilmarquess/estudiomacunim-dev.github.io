/* Galeria horizontal com paralaxe, adaptada de "Horizontal Parallax Gallery" (Codrops / David Faure),
   versão 2D/DOM, em JavaScript puro.
   Visualizador: clique ou Enter na foto abre; setas, Esc e botão X; o foco fica dentro dele enquanto estiver aberto. */
(function () {
  const wrapper = document.getElementById('gallery');
  const track = document.getElementById('galleryTrack');
  if (!wrapper || !track) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const figures = Array.from(track.querySelectorAll('.gallery__media'));
  const images = Array.from(track.querySelectorAll('.gallery__img'));
  const state = { current: 0, target: 0, ease: reduce ? 1 : 0.07, limit: 0 };
  const centers = [];
  const clamp = (min, max, v) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  let lbOpen = false;
  let dragging = false;
  let raf = 0;

  // Medidas lidas uma vez (e ao redimensionar): o quadro não mede o layout a cada passo
  function measure() {
    state.limit = Math.max(0, track.scrollWidth - wrapper.clientWidth);
    figures.forEach((f, i) => { centers[i] = f.offsetLeft + f.offsetWidth / 2; });
    kick();
  }

  // Acorda o loop só quando há movimento; ele para sozinho ao assentar
  function kick() {
    if (!raf) raf = requestAnimationFrame(render);
  }

  function applyParallax() {
    if (reduce) { images.forEach((img) => { img.style.transform = ''; }); return; }
    const half = window.innerWidth * 0.5;
    images.forEach((img, i) => {
      const t = clamp(-1, 1, (centers[i] - state.current - half) / half);
      img.style.transform = `translate3d(${-t * 10}%, 0, 0)`;
    });
  }

  function render() {
    state.target = clamp(0, state.limit, state.target);
    state.current = lerp(state.current, state.target, state.ease);
    const settled = !dragging && Math.abs(state.target - state.current) < 0.05;
    if (settled) state.current = state.target;
    track.style.transform = `translate3d(${-state.current}px, 0, 0)`;
    applyParallax();
    raf = settled ? 0 : requestAnimationFrame(render);
  }

  // Roda sobre a galeria move as fotos; no fim da faixa, a rolagem segue para a página
  wrapper.addEventListener('wheel', (e) => {
    if (lbOpen) return;
    const atTop = window.scrollY < 2;
    const atEnd = state.target >= state.limit - 1;
    if (atTop && !(e.deltaY > 0 && atEnd)) {
      e.preventDefault();
      state.target += e.deltaY;
      kick();
    }
  }, { passive: false });
  // Com o visualizador aberto, a roda não rola a página por trás
  window.addEventListener('wheel', (e) => { if (lbOpen) e.preventDefault(); }, { passive: false });

  // Arraste com o mouse ou toque
  let startX = 0, startTarget = 0, moved = false, downFigure = -1;
  wrapper.addEventListener('pointerdown', (e) => {
    if (lbOpen || e.button !== 0) return;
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
    kick();
  });
  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    wrapper.classList.remove('is-dragging');
    // Clique sem arrastar abre a foto
    if (!moved && downFigure > -1 && e.type === 'pointerup') openAt(downFigure);
    kick();
  };
  wrapper.addEventListener('pointerup', endDrag);
  wrapper.addEventListener('pointercancel', endDrag);

  // Teclado: as fotos recebem foco; setas trocam de foto; Enter ou Espaço abre
  function reveal(i) {
    const pad = parseFloat(getComputedStyle(track).paddingLeft) || 0;
    state.target = figures[i].offsetLeft - pad;
    kick();
  }
  figures.forEach((f, i) => {
    f.addEventListener('focus', () => { wrapper.scrollLeft = 0; reveal(i); });
    f.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAt(i); }
    });
  });
  wrapper.addEventListener('keydown', (e) => {
    if (lbOpen) return;
    const i = figures.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = clamp(0, figures.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1));
      figures[next].focus({ preventScroll: true });
    }
  });

  // ---------- Visualizador ----------
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lbImg');
  const btnClose = document.getElementById('lbClose');
  const btnPrev = document.getElementById('lbPrev');
  const btnNext = document.getElementById('lbNext');
  const EASE = 'power3.inOut';
  const DUR = reduce ? 0 : 0.7;
  const gs = (typeof gsap !== 'undefined') ? gsap : null;
  let index = 0;
  let busy = false;
  let lastFocus = null;
  lb.inert = true; // fechado: nada dentro dele recebe foco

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

  // Carrega o original em segundo plano e troca a imagem quando estiver pronto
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
    lastFocus = figures[i];
    const img = images[i];
    lbImg.src = img.src; // miniatura: aparece na hora
    lbImg.alt = img.alt;
    loadFull(i);
    setBox(thumbRect(i));
    lbImg.style.borderRadius = '16px';
    lb.classList.add('open');
    lb.inert = false;
    lb.setAttribute('aria-hidden', 'false');
    btnClose.focus({ preventScroll: true });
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
      lb.inert = true;
      lb.setAttribute('aria-hidden', 'true');
      lbOpen = false;
      busy = false;
      // Devolve o foco para a foto que foi aberta
      if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
      kick();
    };
    if (gs) {
      if (visible) {
        gs.to(lbImg, { ...back, borderRadius: 16, duration: DUR, ease: EASE });
        gs.to(lb, { opacity: 0, duration: DUR, ease: EASE, onComplete: done });
      } else {
        gs.to(lbImg, { opacity: 0, duration: reduce ? 0 : 0.3 });
        gs.to(lb, { opacity: 0, duration: reduce ? 0 : 0.4, ease: EASE, onComplete: done });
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
    lastFocus = figures[next];
    const swap = () => {
      lbImg.src = thumb;
      lbImg.alt = images[next].alt;
      loadFull(next);
      setBox(target);
    };
    if (gs) {
      gs.to(lbImg, { opacity: 0, duration: reduce ? 0 : 0.18, onComplete: () => {
        swap();
        gs.to(lbImg, { opacity: 1, duration: reduce ? 0 : 0.35, ease: EASE, onComplete: () => { busy = false; } });
      } });
    } else {
      swap();
      busy = false;
    }
  }

  btnClose.addEventListener('click', closeLb);
  btnPrev.addEventListener('click', () => go(-1));
  btnNext.addEventListener('click', () => go(1));
  document.addEventListener('keydown', (e) => {
    if (!lbOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); closeLb(); return; }
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
    // Foco preso dentro do visualizador: Tab circula entre fechar, anterior e próxima
    if (e.key === 'Tab') {
      const first = btnClose, last = btnNext;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!lb.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('resize', () => {
    measure();
    if (lbOpen && !busy) setBox(fullRect());
  });
  window.addEventListener('load', measure);

  // Navbar inverte as cores sobre o rodapé (mesma regra da página inicial)
  const navbar = document.getElementById('navbar');
  const footer = document.getElementById('rodape');
  if (navbar && footer) {
    addEventListener('scroll', () => {
      const rf = footer.getBoundingClientRect();
      navbar.classList.toggle('dark', rf.top <= 90 && rf.bottom > 0);
    }, { passive: true });
  }

  measure();
})();
