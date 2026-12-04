(() => {
  const UPM = 1000;
  const track = document.getElementById('track');
  const wm = document.getElementById('wm');
  const svg = document.getElementById('logo');
  const photo = document.getElementById('photo');
  const photoImg = document.getElementById('photoImg');
  const btn = document.getElementById('replay');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const STAGGER = 140;
  const MARGIN_MIN = 24;
  const navbar = document.getElementById('navbar');
  let framedOn = false, navTimer = 0, lockTimer = 0;

  // Trava a rolagem enquanto o texto se forma
  function lockScroll(on) {
    document.documentElement.style.overflow = on ? 'hidden' : '';
    document.body.style.overflow = on ? 'hidden' : '';
  }

  // Fases do scroll (progresso de 0 a 1)
  const ZOOM_END = 1.0;        // zoom e centralização no P de 0% a 100%
  const LOCK_FRACTION = 1.3;   // altura do P ao fim do zoom, em relação à tela (130%)
  const BLUR_START = 0.0;      // desfoque gradual desde o início
  const CROSS_START = 0.9;     // crossfade para a foto começa após 90%
  const BLUR_MAX = 14;         // desfoque máximo, em pixels, no fim

  const blocks = [...svg.querySelectorAll('.ch')];
  const posOf = (el) => el.parentNode;
  const P_INDEX = 4;           // primeira letra de PREMA
  const casaCount = 4;
  const allowed = blocks.length;

  const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  let vw = 0, vh = 0, kPx = 0.1, fsPx = 100;
  let svgW = 0, svgH = 0, svgLeft = 0, svgTop = 0;
  let sTarget = 1, pCx = 0, pCy = 0;
  let smooth = 0, live = false;
  let focalX = 0, cxArr = [];

  // Tamanho do logotipo: palavra completa ocupa ~84% da largura, com teto pela altura
  function layout() {
    vw = innerWidth; vh = innerHeight;
    const vbW = Number(svg.getAttribute('data-w'));
    const vbH = Number(svg.getAttribute('data-h'));
    svgW = vbW; svgH = vbH;
    fsPx = Math.max(21, Math.min(vw * 0.84 / (vbW / UPM), vh * 0.26, 220) * 0.75);
    kPx = fsPx / UPM;                  // pixels por unidade do SVG
    svg.style.width = (vbW * kPx) + 'px';
    svg.style.height = (vbH * kPx) + 'px';
    svgLeft = (vw - vbW * kPx) / 2;
    svgTop = (vh - vbH * kPx) / 2;

    // Foco no P: centro da letra e escala que faz a altura do P chegar a 60% da tela
    const P = posOf(blocks[P_INDEX]);
    const gx = Number(P.dataset.gx), pcy = Number(P.dataset.cy), cap = Number(P.dataset.cap);
    focalX = gx;
    cxArr = blocks.map(el => Number(posOf(el).dataset.cx));
    pCx = svgLeft + gx * kPx;
    pCy = svgTop + pcy * kPx;
    sTarget = Math.min(16, (vh * LOCK_FRACTION) / (cap * kPx));
  }

  // Posiciona cada letra na sua origem da entrada, em unidades do SVG
  function placeLetters() {
    const margin = Math.max(MARGIN_MIN, vw * 0.03);
    const stepPx = fsPx * 0.5;
    wm.style.setProperty('--b0', (14 / kPx) + 'px');

    blocks.forEach((el, i) => {
      const pos = posOf(el);
      const x = Number(pos.dataset.x), adv = Number(pos.dataset.adv);
      const finalLeft = svgLeft + x * kPx;
      let startLeft;
      if (i < casaCount) {
        startLeft = margin + i * stepPx;                       // CASA: borda esquerda
      } else {
        const k = (blocks.length - 1) - i;                     // PREMA: da borda direita
        startLeft = vw - margin - adv * kPx - k * stepPx;
      }
      const dx = (startLeft - finalLeft) / kPx;
      el.style.setProperty('--dx', dx.toFixed(2) + 'px');
      const delay = i < casaCount ? i * STAGGER : (blocks.length - 1 - i) * STAGGER + 70;
      el.style.setProperty('--d', delay + 'ms');
    });
  }

  // Intro: letras entram das bordas, desfocadas, e ficam nítidas
  function start() {
    wm.classList.remove('live');
    live = false;
    blocks.forEach(el => { el.style.transform = ''; el.style.filter = ''; el.style.opacity = ''; });
    wm.style.transform = ''; wm.style.transformOrigin = ''; wm.style.opacity = ''; wm.style.filter = '';
    wm.classList.add('instant');
    wm.classList.remove('go');
    placeLetters();
    void wm.offsetWidth;
    wm.classList.remove('instant');
    // Trava a rolagem até a formação do texto terminar (~3,4 s)
    clearTimeout(lockTimer);
    lockScroll(!reduce);
    if (!reduce) lockTimer = setTimeout(() => lockScroll(false), 3400);
    if (reduce) { wm.classList.add('go'); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => wm.classList.add('go')));
  }

  // Progresso de rolagem, com inércia para o movimento ter peso
  function scrollProgress() {
    const max = track.offsetHeight - innerHeight;
    return max > 0 ? clamp01(scrollY / max) : 0;
  }

  function render() {
    const raw = scrollProgress();
    smooth += (raw - smooth) * 0.09;
    if (Math.abs(raw - smooth) < 0.0005) smooth = raw;
    const p = smooth;

    const zA = ease(clamp01(p / ZOOM_END));                              // zoom até o P
    const bl = ease(clamp01((p - BLUR_START) / (1 - BLUR_START)));       // desfoque gradual

    // Câmera: escala em torno do P e centralização
    const s = 1 + (sTarget - 1) * zA;
    const tx = (vw / 2 - pCx) * zA;
    const ty = (vh / 2 - pCy) * zA;
    wm.style.transformOrigin = `${pCx}px ${pCy}px`;
    wm.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${s})`;

    if (zA > 0 && !live) { wm.classList.add('live'); live = true; }

    // Profundidade: letras longe do P recuam, deslocam e desfocam
    blocks.forEach((el, i) => {
      const dx0 = cxArr[i] - focalX;
      const d = Math.abs(dx0) / UPM;   // distância do foco, em em
      if (zA <= 0) {
        if (el.dataset.depth) { el.style.transform = ''; el.style.filter = ''; delete el.dataset.depth; }
        return;
      }
      const f = 1 / (1 + d * 0.25 * zA);                    // recuo com profundidade
      const xo = dx0 * 0.1 * zA;                            // paralaxe lateral, em unidades do SVG
      const bPx = d * 0.5 * zA;                             // profundidade de campo, em pixels na tela
      const bU = bPx / (kPx * s);                           // convertido para unidades locais
      el.style.transform = `translateX(${xo.toFixed(2)}px) scale(${f.toFixed(4)})`;
      el.style.filter = bPx > 0.05 ? `blur(${bU.toFixed(2)}px)` : 'none';
      el.dataset.depth = '1';
    });

    // Transição final: logotipo some e a foto entra, após 90%
    const cf = ease(clamp01((p - CROSS_START) / (1 - CROSS_START)));
    photo.style.opacity = cf;
    photoImg.style.transform = `scale(${1.08 - 0.08 * cf})`;
    // Texto se dissolve gradualmente de 70% a 90% da rolagem
    const tf = ease(clamp01((p - 0.7) / (CROSS_START - 0.7)));
    wm.style.opacity = String((1 - tf) * (1 - cf));

    // Desfoque global: gradual desde 0% e mais intenso até o fim
    wm.style.filter = bl > 0.001 ? `blur(${(BLUR_MAX * bl / s).toFixed(2)}px)` : 'none';

    // Moldura da foto e navbar, ao fim da rolagem
    if (!framedOn && p >= 0.97) {
      framedOn = true;
      photo.classList.add('framed');
      clearTimeout(navTimer);
      navTimer = setTimeout(() => navbar.classList.add('show'), 1200);
    } else if (framedOn && p < 0.94) {
      framedOn = false;
      photo.classList.remove('framed');
      clearTimeout(navTimer);
      navbar.classList.remove('show');
    }

    requestAnimationFrame(render);
  }

  function build() {
    layout();
    placeLetters();
    wm.classList.add('ready');
    start();
  }

  Promise.race([
    document.fonts.load('900 100px Overlock').catch(() => null),
    new Promise(r => setTimeout(r, 1500))
  ]).then(() => {
    build();
    requestAnimationFrame(render);
  });

  // Redimensionar: recalcula tamanho e foco sem repetir a intro
  let rz;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { layout(); placeLetters(); }, 300);
  });

  // Controles de teste
  btn.addEventListener('click', () => {
    scrollTo({ top: 0, behavior: 'smooth' });
    start();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') start();
  });
})();
