(() => {
  const track = document.getElementById('track');
  const wm = document.getElementById('wm');
  const svg = document.getElementById('logo');
  const photo = document.getElementById('photo');
  const hint = document.getElementById('scroll-hint');
  const navbar = document.getElementById('navbar');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Linha do tempo da intro, em milissegundos
  const ENTER_STAGGER = 140;   // intervalo entre as letras na entrada
  const PREMA_OFFSET = 70;     // PREMA entra 70 ms depois do ritmo de CASA
  const ENTER_MS = 2200;       // tempo para cada letra chegar à posição final
  const EXIT_START = 3400;     // a saída começa quando a entrada termina
  const EXIT_STAGGER = 140;    // intervalo entre as letras na saída
  const PHOTO_START = 6900;    // a foto aparece depois que as letras saem
  const TOTAL_MS = 8000;       // fim da intro
  const MARGIN_MIN = 24;

  const blocks = [...svg.querySelectorAll('.ch')];
  const casaCount = 4;
  const clamp01 = x => Math.min(1, Math.max(0, x));
  const easeOut = x => 1 - Math.pow(1 - x, 4);
  const softEase = x => -(Math.cos(Math.PI * x) - 1) / 2;

  let vw = 0, vh = 0, kPx = 1, svgLeft = 0;
  let letters = [];
  let enterEnd = 1, exitEnd = 1;
  let t0 = 0, pMax = 0, collapsed = false, finished = false;
  let framedOn = false, navTimer = 0, rz = 0;

  // Tamanho do logotipo: palavra completa ocupa ~84% da largura, com teto pela altura
  function layout() {
    vw = innerWidth; vh = innerHeight;
    const vbW = Number(svg.dataset.w), vbH = Number(svg.dataset.h);
    kPx = Math.min(vw * 0.84 / vbW, vh * 0.7 / vbH);
    svg.style.width = (vbW * kPx) + 'px';
    svg.style.height = (vbH * kPx) + 'px';
    svgLeft = (vw - vbW * kPx) / 2;
    placeLetters();
  }

  // Origem da entrada de cada letra, em unidades do SVG
  function placeLetters() {
    const margin = Math.max(MARGIN_MIN, vw * 0.03);
    const stepPx = kPx * 100;
    const n = blocks.length;
    const items = blocks.map((el, i) => {
      const pos = el.parentNode;
      const x = Number(pos.dataset.x), adv = Number(pos.dataset.adv);
      const finalLeft = svgLeft + x * kPx;
      const startLeft = i < casaCount
        ? margin + i * stepPx                              // CASA: entra pela esquerda
        : vw - margin - adv * kPx - (n - 1 - i) * stepPx;  // PREMA: entra pela direita
      return {
        el,
        enterDx: (startLeft - finalLeft) / kPx,
        delay: i < casaCount ? i * ENTER_STAGGER : (n - 1 - i) * ENTER_STAGGER + PREMA_OFFSET
      };
    });
    // Saída: o inverso da entrada. A última letra a entrar é a primeira a sair.
    const order = items.map((_, i) => i).sort((a, b) => items[b].delay - items[a].delay || b - a);
    order.forEach((idx, k) => { items[idx].exitDelay = EXIT_START + k * EXIT_STAGGER; });
    enterEnd = Math.max(...items.map(L => L.delay)) + ENTER_MS;
    exitEnd = Math.max(...items.map(L => L.exitDelay)) + ENTER_MS;
    letters = items;
  }

  // Desenha a intro no instante tMs
  // Entrada: desliza da borda até a posição, desfoca e ganha opacidade.
  // Saída: o mesmo efeito ao contrário, com a mesma duração e curva.
  function frame(tMs) {
    // Máscara: abre na entrada e fecha na saída, com a mesma curva
    const mOpen = easeOut(clamp01(tMs / enterEnd));
    const mClose = Math.pow(clamp01((tMs - EXIT_START) / (exitEnd - EXIT_START)), 4);
    const open = mOpen * (1 - mClose);
    wm.style.setProperty('--m0', (30 - 45 * open).toFixed(2) + '%');

    letters.forEach(L => {
      // kIn: 1 = fora da borda, 0 = posição final (entrada)
      const p = clamp01((tMs - L.delay) / ENTER_MS);
      const kIn = Math.pow(1 - p, 4);
      // kOut: 0 = posição final, 1 = fora da borda (saída = entrada invertida no tempo)
      const q = clamp01((tMs - L.exitDelay) / ENTER_MS);
      const kOut = Math.pow(q, 4);
      const k = Math.min(1, kIn + kOut);
      L.el.style.transform = `translateX(${(L.enterDx * k).toFixed(2)}px)`;
      const blurPx = 14 * k;
      L.el.style.filter = blurPx > 0.05 ? `blur(${(blurPx / kPx).toFixed(2)}px)` : 'none';
      L.el.style.opacity = ((1 - kIn) * (1 - kOut)).toFixed(3);
    });

    // A foto entra depois que as letras saíram
    photo.style.opacity = softEase(clamp01((tMs - PHOTO_START) / (TOTAL_MS - PHOTO_START)));

    if (!framedOn && tMs >= 0.97 * TOTAL_MS) {
      framedOn = true;
      photo.classList.add('framed');
      clearTimeout(navTimer);
      navTimer = setTimeout(() => navbar.classList.add('show'), 1200);
    } else if (framedOn && tMs < 0.94 * TOTAL_MS) {
      framedOn = false;
      photo.classList.remove('framed');
      clearTimeout(navTimer);
      navbar.classList.remove('show');
    }

    if (!finished && tMs >= TOTAL_MS) {
      finished = true;
      hint.classList.add('show');
      document.getElementById('wa-float').classList.add('show');
    }
  }

  // Tempo da intro = o maior entre o tempo decorrido e o avanço pela rolagem.
  // Assim a animação segue sozinha, mas a rolagem pode adiantá-la.
  function render() {
    const tTime = t0 ? performance.now() - t0 : 0;
    const range = track.offsetHeight - vh;
    const tScroll = range > 0 ? clamp01(scrollY / range) * TOTAL_MS : 0;
    pMax = Math.min(TOTAL_MS, Math.max(pMax, tTime, tScroll));
    frame(pMax);

    // Intro concluída sem rolagem: recolhe a faixa de rolagem para não ficar um vazio
    if (!collapsed && pMax >= TOTAL_MS && scrollY <= 5) {
      collapsed = true;
      track.style.height = '100vh';
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    }
    requestAnimationFrame(render);
  }

  function build() {
    layout();
    wm.classList.add('ready');
    blocks.forEach(el => { el.style.transition = 'none'; });
    t0 = performance.now();
    if (reduce) pMax = TOTAL_MS;
  }

  Promise.race([
    document.fonts.load('900 100px Overlock').catch(() => null),
    new Promise(r => setTimeout(r, 1500))
  ]).then(() => {
    build();
    requestAnimationFrame(render);
  });

  // Redimensionar: recalcula tamanho e posições sem repetir a intro
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(layout, 300);
  });

  // Dica de rolagem: some assim que o usuário começa a rolar
  addEventListener('scroll', () => {
    if (scrollY > 30) hint.classList.add('hide');
  }, { passive: true });
  // Slides pinning (GreenSock, Overscroll Solution, adaptado)
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);

    var panels = gsap.utils.toArray(".section-1, .section-2, .section-3"); // seções 1, 2 e 3 ficam fixadas

    // Hospedagem e culinária: travam por uma faixa de rolagem (spacer abaixo) e depois
    // a seção seguinte sobe por cima. A faixa foi reduzida em 40% (fator 0,6).
    const LOCK_TRAVA = 0.8; // trava, em alturas de tela (0,8 tela = 720 px a 900 px)
    ["conexao", "hospedagem", "culinaria"].forEach(id => {
      const lockedPanel = document.getElementById(id);
      if (!lockedPanel) return;
      const lockSpacer = document.createElement("div");
      lockSpacer.style.height = window.innerHeight * LOCK_TRAVA + "px";
      lockedPanel.after(lockSpacer);
    });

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

      // Hospedagem (teste): trava por uma faixa de rolagem (spacer criado abaixo)
      // e depois a seção seguinte sobe por cima dela
      const locked = ["conexao", "hospedagem", "culinaria"].includes(panel.id);

      let tl = gsap.timeline({
        scrollTrigger: {
          trigger: panel,
          start: "bottom bottom",
          end: () => {
            const base = fakeScrollRatio ? innerpanel.offsetHeight : window.innerHeight * 2;
            // travada = trava (0,8 tela) + subida da seção seguinte até cobrir a tela (1 tela) = 1,8 tela (1620 px a 900 px)
            return `+=${locked ? window.innerHeight * (LOCK_TRAVA + 1) : base}`;
          },
          pinSpacing: false,
          pin: true,
          scrub: true
        }
      });

      // Seções travadas: ficam no tamanho original durante a trava (pausa na linha do tempo)
      if (locked) tl.to({}, {duration: LOCK_TRAVA});

      // Rolagem falsa do conteúdo
      if (fakeScrollRatio) {
        tl.to(innerpanel, {yPercent: -100, y: window.innerHeight, duration: 1 / (1 - fakeScrollRatio) - 1, ease: "none"});
      }
      if (locked) {
        // Recolhe só depois que a seção seguinte ocupa 30% da tela (0,3 da subida),
        // sem perder opacidade: a seção continua visível até ser coberta. Cantos arredondados.
        tl.fromTo(panel, {scale: 1, borderRadius: 0}, {scale: 0.92, borderRadius: 24, duration: 0.7, ease: "none"}, "+=0.3");
      } else {
        tl.fromTo(panel, {scale: 1, opacity: 1}, {scale: 0.7, opacity: 0.5, duration: 0.9})
          .to(panel, {opacity: 0, duration: 0.1});
      }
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

  // Cards: pausam enquanto o mouse está sobre o carrossel
  const reviewViewport = document.querySelector('.s8-viewport');
  let cardsPaused = false, dragging = false, dragStartX = 0, dragStartCardX = 0;
  reviewViewport.addEventListener('mouseenter', () => { cardsPaused = true; });
  reviewViewport.addEventListener('mouseleave', () => { cardsPaused = false; });

  // Arrastar: segure o carrossel e mova os cards para a direita ou a esquerda
  function wrapCards() {
    if (!setW) return;
    while (cardX > 0) cardX -= setW;
    while (cardX <= -setW) cardX += setW;
  }
  reviewViewport.addEventListener('pointerdown', e => {
    if (!setW) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartCardX = cardX;
    reviewViewport.setPointerCapture(e.pointerId);
    reviewViewport.classList.add('is-dragging');
  });
  reviewViewport.addEventListener('pointermove', e => {
    if (!dragging) return;
    cardX = dragStartCardX + (e.clientX - dragStartX);
    wrapCards();
    reviewTrack.style.transform = `translate3d(${cardX}px, 0, 0)`;
  });
  const endDrag = () => {
    dragging = false;
    reviewViewport.classList.remove('is-dragging');
  };
  reviewViewport.addEventListener('pointerup', endDrag);
  reviewViewport.addEventListener('pointercancel', endDrag);

  // Mede um conjunto de cards (a metade original da lista duplicada)
  function measureCards() {
    const gap = parseFloat(getComputedStyle(reviewTrack).columnGap) || 0;
    const n = reviewTrack.children.length / 2;
    if (n) {
      setW = [...reviewTrack.children].slice(0, n)
        .reduce((w, c) => w + c.offsetWidth + gap, 0);
    }
  }
  measureCards();
  document.fonts.ready.then(measureCards);
  addEventListener('resize', measureCards);

  function animateCards() {
    if (setW && !reduceMotion && !cardsPaused && !dragging) {
      cardX -= CARD_SPEED;
      if (cardX <= -setW) cardX += setW;
      reviewTrack.style.transform = `translate3d(${cardX}px, 0, 0)`;
    }
    requestAnimationFrame(animateCards);
  }
  requestAnimationFrame(animateCards);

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
    const rf = document.getElementById('rodape').getBoundingClientRect();
    navEl.classList.toggle('dark', (s2Visible && r.top <= 40 && r.bottom > 40) || (s3Visible && r3.top <= 40 && r3.bottom > 40) || (rf.top <= 90 && rf.bottom > 0));
  }, { passive: true });
})();
