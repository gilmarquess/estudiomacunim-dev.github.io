(() => {
  const UPM = 1000;
  const track = document.getElementById('track');
  const wm = document.getElementById('wm');
  const svg = document.getElementById('logo');
  const photo = document.getElementById('photo');
  const photoImg = document.getElementById('photoImg');
  const hint = document.getElementById('scroll-hint');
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
  const FORM_MS = 3400;        // tempo para o logotipo se formar por completo
  const ZOOM_MS = 3600;        // duração do fade do logotipo para o banner inicial
  let t0 = 0, released = false;

  const blocks = [...svg.querySelectorAll('.ch')];
  const posOf = (el) => el.parentNode;
  const P_INDEX = 4;           // primeira letra de PREMA
  const casaCount = 4;
  const allowed = blocks.length;

  const ease = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const softEase = (x) => -(Math.cos(Math.PI * x) - 1) / 2;   // senoidal, mais suave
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
    kPx = Math.min(vw * 0.84 / vbW, vh * 0.7 / vbH);   // pixels por unidade do SVG
    fsPx = kPx * UPM;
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
    const stepPx = kPx * 100;                 // passo entre letras, proporcional ao logotipo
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
    // Rolagem travada durante toda a animação de entrada
    lockScroll(!reduce);
    t0 = performance.now();
    if (reduce) { wm.classList.add('go'); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => wm.classList.add('go')));
  }

  // Progresso da animação de entrada: formação do logotipo, depois zoom até o banner
  function autoProgress(now) {
    if (reduce) return 1;
    if (!t0) return 0;
    return clamp01((now - t0 - FORM_MS) / ZOOM_MS);
  }

  // Fim da animação: libera a rolagem e mostra a dica
  function finish() {
    lockScroll(false);
    hint.classList.add('show');
    document.getElementById('wa-float').classList.add('show');
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }

  function render() {
    const p = autoProgress(performance.now());
    if (p >= 1 && !released) { released = true; finish(); }

    const zA = 0;                                 // sem zoom: a transição é só fade
    const fade = softEase(clamp01(p));            // curva única do fade: logotipo sai, foto entra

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

    // Crossfade suave: o logotipo some e a foto entra na mesma curva
    photo.style.opacity = fade;
    photoImg.style.transform = 'none';
    wm.style.opacity = String(1 - fade);
    wm.style.filter = 'none';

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

  // Dica de rolagem: some assim que o usuário começa a rolar
  addEventListener('scroll', () => {
    if (scrollY > 30) hint.classList.add('hide');
  }, { passive: true });
  // Slides pinning (GreenSock, Overscroll Solution, adaptado)
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    var panels = gsap.utils.toArray(".section-1, .section-2, .section-3"); // seções 1, 2 e 3 ficam fixadas

    panels.forEach((panel, i) => {
      // Elemento que segura o conteúdo da seção
      let innerpanel = panel.querySelector(".section-inner") || panel;

      // Altura do conteúdo e da janela
      let panelHeight = innerpanel.offsetHeight;
      let windowHeight = window.innerHeight;

      let difference = panelHeight - windowHeight;

      // Parte da animação que é "rolagem falsa" (conteúdo mais alto que a tela)
      let fakeScrollRatio = difference > 0 ? (difference / (difference + windowHeight)) : 0;

      // Se o conteúdo é mais alto que a tela, adiciona margem para a próxima seção entrar no momento certo
      if (fakeScrollRatio) {
        panel.style.marginBottom = panelHeight * fakeScrollRatio + "px";
      }

      let tl = gsap.timeline({
        scrollTrigger: {
          trigger: panel,
          start: "bottom bottom",
          end: () => fakeScrollRatio ? `+=${innerpanel.offsetHeight}` : `+=${window.innerHeight * 2}`, // transição mais lenta
          pinSpacing: false,
          pin: true,
          scrub: true
        }
      });

      // Rolagem falsa do conteúdo
      if (fakeScrollRatio) {
        tl.to(innerpanel, {yPercent: -100, y: window.innerHeight, duration: 1 / (1 - fakeScrollRatio) - 1, ease: "none"});
      }
      tl.fromTo(panel, {scale: 1, opacity: 1}, {scale: 0.7, opacity: 0.5, duration: 0.9})
        .to(panel, {opacity: 0, duration: 0.1});
    });

    // Esconde a seção anterior assim que a seguinte entra em foco (e a mostra ao voltar)
    panels.forEach((panel, i) => {
      if (i === 0) return;
      const prev = panels[i - 1];
      ScrollTrigger.create({
        trigger: panel,
        start: "bottom bottom",
        onEnter: () => { prev.style.visibility = "hidden"; },
        onLeaveBack: () => { prev.style.visibility = ""; }
      });
    });

    // A seção 3 some por completo quando a seção 4 cobre a tela
    const culinaria = document.getElementById("culinaria");
    ScrollTrigger.create({
      trigger: document.getElementById("terapeuticas"),
      start: "top top",
      onEnter: () => { culinaria.style.visibility = "hidden"; },
      onLeaveBack: () => { culinaria.style.visibility = ""; }
    });

    // Seção 4 some quando a seção 5 cobre a tela
    const terapeuticas = document.getElementById("terapeuticas");
    ScrollTrigger.create({
      trigger: document.getElementById("cuidado"),
      start: "top top",
      onEnter: () => { terapeuticas.style.visibility = "hidden"; },
      onLeaveBack: () => { terapeuticas.style.visibility = ""; }
    });

    // Seção 5: fixa a tela areia e revela as duas linhas em sequência; depois recolhe
    const cuidadoLines = gsap.utils.toArray(".s5-line");
    gsap.timeline({
      scrollTrigger: {
        trigger: document.getElementById("cuidado"),
        start: "top top",
        end: () => `+=${window.innerHeight * 3.5}`,
        pin: true,
        pinSpacing: true,
        scrub: true
      }
    })
      .fromTo(cuidadoLines[0], {yPercent: 105}, {yPercent: 0, duration: 1, ease: "none"})
      .fromTo(cuidadoLines[1], {yPercent: 105}, {yPercent: 0, duration: 1, ease: "none"})
      .to({}, {duration: 1})                                   // pausa com o texto visível
      .to(cuidadoLines[1], {yPercent: -105, duration: 0.6, ease: "none"}) // recolhe de baixo para cima:
      .to(cuidadoLines[0], {yPercent: -105, duration: 0.6, ease: "none"}, "-=0.2")
      .fromTo(document.querySelector(".s5-photo"), {opacity: 0}, {opacity: 1, duration: 1.5, ease: "none"}) // foto aparece com fade
      // foto fullframe reduz para um quadro centralizado, com o título e o texto nas extremidades
      .fromTo(document.querySelector(".s5-photo"),
        {left: "0%", top: "0%", width: "100%", height: "100%", borderRadius: "0px"},
        {left: "29.6%", top: "25%", width: "41.6%", height: "59.6%", borderRadius: "16px", duration: 2, ease: "none"})
      .fromTo(document.querySelector(".s6-title"), {opacity: 0, x: -40, yPercent: -50}, {opacity: 1, x: 0, yPercent: -50, duration: 1, ease: "none"}, "<+=1")
      .fromTo(document.querySelector(".s6-side"), {opacity: 0, x: 40, yPercent: -50}, {opacity: 1, x: 0, yPercent: -50, duration: 1, ease: "none"}, "<");
  }

  // Avaliações: preencha o array com { nome, data, nota, texto } para exibir os cards
  // Só use avaliações reais, copiadas das páginas do Airbnb e do Google.
  const REVIEWS = [
    { origem: "Airbnb", texto: "Como disse minha companheira, é um dom saber receber pessoas. Dani e Inês são anfitriões incríveis, e dá pra sentir isso no respeito e no cuidado que tiveram com a gente. O lugar é simplesmente maravilhoso, ambiente muito tranquilo, que traz paz. O quarto fica em frente a um mar lindo e é uma alegria acordar todo dia naquela casa e permite muita privacidade. Além disso, a cama é muito confortável e banheiro muito limpo. Todos os detalhes, muito especiais. O café da manhã é fabuloso e diversificado. Dani é um chef de cozinha que inspira a gente a buscar práticas de culinária mais éticas e sustentáveis. Com certeza vamos voltar, pois foi um privilégio conviver com esses anfitriões e disfrutar desse paraíso." },
    { origem: "Airbnb", texto: "Um lugar tão tranquilo. Tivemos a praia só para nós à tarde. A casa tem muita história, e Dani e Inês a transformaram em uma experiência para ser aproveitada. A Inês ministrou uma aula de ioga no terraço em uma noite de lua cheia, o que foi incrível. O Dani é tranquilo, simpático e um chef incrível. As refeições veganas dele são espetaculares, e o café da manhã estava muito bem preparado. Uma experiência verdadeiramente harmoniosa!" },
    { origem: "Airbnb", texto: "Adorei minha estadia na Casa Prema. Dani e Inês foram muito atenciosos, gentis e transmitiram uma boa energia. O quarto é confortavel e limpo. A localização da casa é excelente e o jardim maravilhoso. Tudo na casa é feito com muito amor e a pessoa se sente como em casa. Agradeço muito e Recomendo!🌞" },
    { origem: "Google", texto: "Tudo excelente, desde o atendimento, café de manhã., higienização , conforto e o privilégio de estar diante da natureza e pé na areia com um marzão lindo de viver !" },
    { origem: "Google", texto: "A hospedagem, a culinária vegana e os tratamentos terapêuticos são excelentes." },
    { origem: "Google", texto: "Muito feliz em descobrir esse lugar! Já fui como hóspede e tb para os cafés da manhã aos domingos. Ambas experiências maravilhosas. Inês e Dani são duas pessoas especiais, que compartilham conosco seus talentos. Virei fã!" }
  ];
  const reviewTrack = document.getElementById('reviewTrack');
  REVIEWS.forEach(r => {
    const card = document.createElement('article');
    card.className = 's8-card';
    const text = document.createElement('p');
    text.textContent = '“' + cutText(r.texto, 500) + '”';
    const meta = document.createElement('div');
    meta.className = 's8-meta';
    meta.textContent = 'Hóspede · ' + r.origem;
    card.append(text, meta);
    if (r.nota) {
      const stars = document.createElement('div');
      stars.className = 's8-stars';
      stars.textContent = '★'.repeat(r.nota) + '☆'.repeat(5 - r.nota);
      card.prepend(stars);
    }
    reviewTrack.append(card);
  });

  // Corta textos longos em no máximo 500 caracteres, sempre em uma palavra inteira
  function cutText(t, max) {
    if (t.length <= max) return t;
    let s = t.slice(0, max - 1);
    const sp = s.lastIndexOf(' ');
    if (sp > max * 0.6) s = s.slice(0, sp);
    return s.replace(/[\s,;:.!?\-]+$/, '') + '…';
  }

  // Cards: duplica o conjunto e avança sozinho, em velocidade própria, em loop
  const CARD_SPEED = 0.6;            // pixels por quadro (~36 px/s)
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cardX = 0, setW = 0;
  if (reviewTrack.children.length) {
    const originals = [...reviewTrack.children].map(c => c.cloneNode(true));
    originals.forEach(c => reviewTrack.append(c));
    const gap = parseFloat(getComputedStyle(reviewTrack).columnGap) || 0;
    setW = [...reviewTrack.children].slice(0, originals.length)
      .reduce((w, c) => w + c.offsetWidth + gap, 0);
  }

  // Faixa "avaliações recentes": se move com a rolagem (para baixo, esquerda; para cima, direita)
  const marqTrack = document.getElementById('marqTrack');
  let marqX = 0, lastScrollY = scrollY;
  let marqUnit = 0;
  function measureStrips() {
    // Cada repetição do título ocupa dois elementos: texto + separador
    marqUnit = marqTrack.children.length > 2
      ? marqTrack.children[2].offsetLeft - marqTrack.children[0].offsetLeft : 0;
    const gap = parseFloat(getComputedStyle(reviewTrack).columnGap) || 0;
    const n = reviewTrack.children.length / 2;
    if (n) {
      setW = [...reviewTrack.children].slice(0, n)
        .reduce((w, c) => w + c.offsetWidth + gap, 0);
    }
  }
  measureStrips();
  document.fonts.ready.then(measureStrips);
  addEventListener('resize', measureStrips);

  function animateStrips() {
    // Faixa do título: segue o scroll
    const dy = scrollY - lastScrollY;
    lastScrollY = scrollY;
    if (marqUnit) {
      marqX = marqX - dy * 0.2;
      const m = ((marqX % marqUnit) + marqUnit) % marqUnit;
      marqTrack.style.transform = `translate3d(${m - marqUnit}px, 0, 0)`;
    }
    // Cards: movimento automático para a esquerda
    if (setW && !reduceMotion) {
      cardX -= CARD_SPEED;
      if (cardX <= -setW) cardX += setW;
      reviewTrack.style.transform = `translate3d(${cardX}px, 0, 0)`;
    }
    requestAnimationFrame(animateStrips);
  }
  requestAnimationFrame(animateStrips);

  // Navbar inverte as cores enquanto a seção escura estiver sob ela
  const navEl = document.getElementById('navbar');
  const s2 = document.getElementById('hospedagem');
  const s3 = document.getElementById('culinaria');
  addEventListener('scroll', () => {
    const r = s2.getBoundingClientRect();
    const r3 = s3.getBoundingClientRect();
    // Seção oculta (fora de foco) não conta para a cor da navbar
    const s2Visible = s2.style.visibility !== 'hidden';
    const s3Visible = s3.style.visibility !== 'hidden';
    navEl.classList.toggle('dark', (s2Visible && r.top <= 40 && r.bottom > 40) || (s3Visible && r3.top <= 40 && r3.bottom > 40));
  }, { passive: true });
})();
