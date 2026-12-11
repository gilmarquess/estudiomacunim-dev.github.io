/* Avaliações recentes (carrossel) e navbar que inverte as cores sobre o rodapé.
   Código extraído de js/script.js para a página de hospedagem. */
(function () {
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

  // Navbar inverte as cores ao chegar no rodapé
  const navEl = document.getElementById('navbar');
  const rodape = document.getElementById('rodape');
  if (navEl && rodape) {
    addEventListener('scroll', () => {
      const rf = rodape.getBoundingClientRect();
      navEl.classList.toggle('dark', rf.top <= 90 && rf.bottom > 0);
    }, { passive: true });
  }
})();
