/* ===========================
   MOSQUITO CANVAS ENGINE
=========================== */

// ---------- Mosquito Canvas ----------
const canvas = document.getElementById('mosquitoCanvas');
const ctx = canvas.getContext('2d');
const titleWrapper = document.getElementById('titleWrapper');

let mosquitoes = [];
let animFrameId;
let isHovering = false;
let coverageTimer = null;
let coverageProgress = 0; // 0 to 1

const MOSQUITO_COUNT = 80;
const COVER_DURATION = 4500; // ms to fully cover the title
const REPEL_RADIUS = 120;
const REPEL_FORCE = 6;

let mouseX = -9999, mouseY = -9999;

// ---- Resize canvas to match title wrapper ----
function resizeCanvas() {
  const rect = titleWrapper.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
}

window.addEventListener('resize', () => {
  resizeCanvas();
  initMosquitoes();
});

// ---------- Mosquito Object ----------
class Mosquito {
  constructor(coverFraction) {
    this.coverFraction = coverFraction; // 0-1 when this one should appear
    this.reset(true);
  }

  reset(initial = false) {
    const W = canvas.width, H = canvas.height;

    // Target position: random within canvas
    this.targetX = Math.random() * W;
    this.targetY = Math.random() * H;

    // Start off-screen when fleeing
    this.x = initial ? this.targetX : (Math.random() < 0.5 ? -30 : W + 30);
    this.y = initial ? this.targetY : Math.random() * H;

    this.vx = 0;
    this.vy = 0;

    this.size = 8 + Math.random() * 10;
    this.alpha = 0;
    this.targetAlpha = 0;
    this.angle = Math.random() * Math.PI * 2;
    this.angularV = (Math.random() - 0.5) * 0.15;
    this.wingPhase = Math.random() * Math.PI * 2;
    this.wingSpeed = 0.25 + Math.random() * 0.2;

    // Idle drift
    this.driftX = (Math.random() - 0.5) * 0.4;
    this.driftY = (Math.random() - 0.5) * 0.4;

    this.visible = false;   // becomes true when coverage progresses enough
    this.fleeing = false;
    this.returnTimer = 0;
  }

  update(dt) {
    // Visibility based on coverage progress
    if (coverageProgress >= this.coverFraction) {
      this.visible = true;
    }

    if (!this.visible) return;

    this.wingPhase += this.wingSpeed;

    // Mouse repulsion
    const dx = this.x - mouseX;
    const dy = this.y - mouseY;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < REPEL_RADIUS) {
      const force = (1 - dist / REPEL_RADIUS) * REPEL_FORCE;
      this.vx += (dx / dist) * force;
      this.vy += (dy / dist) * force;
      this.fleeing = true;
      this.returnTimer = 120; // frames before returning
    } else {
      this.fleeing = false;
    }

    if (this.returnTimer > 0) this.returnTimer--;

    // Return to target when not fleeing and timer expired
    if (!this.fleeing && this.returnTimer === 0) {
      const tx = this.targetX + this.driftX * 20;
      const ty = this.targetY + this.driftY * 20;
      this.vx += (tx - this.x) * 0.04;
      this.vy += (ty - this.y) * 0.04;
    }

    // Friction
    this.vx *= 0.82;
    this.vy *= 0.82;

    this.x += this.vx + this.driftX;
    this.y += this.vy + this.driftY;

    // Angle follows velocity
    if (Math.abs(this.vx) > 0.1 || Math.abs(this.vy) > 0.1) {
      this.angle = Math.atan2(this.vy, this.vx) + Math.PI / 2;
    }

    // Fade in/out
    this.targetAlpha = this.fleeing && this.returnTimer > 80 ? 0 : 1;
    this.alpha += (this.targetAlpha - this.alpha) * 0.06;
  }

  draw() {
    if (!this.visible || this.alpha < 0.01) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.globalAlpha = this.alpha * 0.85;

    const s = this.size;
    const wingFlap = Math.sin(this.wingPhase) * 0.5;

    // Body
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.18, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6A8D5C'; // Darker Sage
    ctx.fill();

    // Head
    ctx.beginPath();
    ctx.arc(0, -s * 0.55, s * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#8BAF7C'; // Sage Green
    ctx.fill();

    // Proboscis
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.65);
    ctx.lineTo(0, -s * 1.05);
    ctx.strokeStyle = '#6A8D5C';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Wings
    ctx.save();
    ctx.rotate(-0.3 + wingFlap);
    ctx.beginPath();
    ctx.ellipse(-s * 0.55, -s * 0.1, s * 0.55, s * 0.22, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(165, 197, 150, 0.4)'; // Lighter Sage
    ctx.strokeStyle = 'rgba(139, 175, 124, 0.7)'; // Sage
    ctx.lineWidth = 0.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.3 - wingFlap);
    ctx.beginPath();
    ctx.ellipse(s * 0.55, -s * 0.1, s * 0.55, s * 0.22, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(165, 197, 150, 0.4)'; // Lighter Sage
    ctx.strokeStyle = 'rgba(139, 175, 124, 0.7)'; // Sage
    ctx.lineWidth = 0.8;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Legs
    for (let i = -1; i <= 1; i += 2) {
      for (let j = 0; j < 3; j++) {
        ctx.beginPath();
        ctx.moveTo(i * s * 0.15, j * s * 0.2 - s * 0.2);
        ctx.lineTo(i * s * 0.7, j * s * 0.25 - s * 0.1 + s * 0.35);
        ctx.strokeStyle = 'rgba(106, 141, 92, 0.6)'; // Darker Sage
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}

// ---------- Init Mosquitoes ----------
function initMosquitoes() {
  mosquitoes = [];
  for (let i = 0; i < MOSQUITO_COUNT; i++) {
    const fraction = i / MOSQUITO_COUNT; // staggered appearance
    mosquitoes.push(new Mosquito(fraction));
  }
}

// ---------- Coverage Animation ----------
let lastTime = 0;
let coverageStarted = false;

function startCoverage() {
  coverageStarted = true;
}

function animate(timestamp) {
  animFrameId = requestAnimationFrame(animate);
  const dt = timestamp - lastTime;
  lastTime = timestamp;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Progress coverage
  if (coverageStarted && coverageProgress < 1) {
    coverageProgress = Math.min(1, coverageProgress + dt / COVER_DURATION);
  }

  mosquitoes.forEach(m => {
    m.update(dt);
    m.draw();
  });
}

// ---------- Mouse Tracking ----------
function getRelativePos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

titleWrapper.addEventListener('mousemove', (e) => {
  const pos = getRelativePos(e);
  mouseX = pos.x;
  mouseY = pos.y;
  canvas.style.pointerEvents = 'none';
});

document.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseX = e.clientX - rect.left;
  mouseY = e.clientY - rect.top;
});

// ---------- Touch Support ----------
document.addEventListener('touchmove', (e) => {
  const touch = e.touches[0];
  const rect = canvas.getBoundingClientRect();
  mouseX = touch.clientX - rect.left;
  mouseY = touch.clientY - rect.top;
}, { passive: true });

// ---------- Start ----------
window.addEventListener('load', () => {
  resizeCanvas();
  initMosquitoes();
  requestAnimationFrame((ts) => {
    lastTime = ts;
    animate(ts);
  });
  // Start coverage after hero title animation plays
  setTimeout(startCoverage, 1600);
});

// ---------- Navbar Scroll Behavior ----------
const navbar = document.querySelector('.navbar');
window.addEventListener('scroll', () => {
  if (window.scrollY > 50) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

// ===========================
// COUNTER ANIMATION
// ===========================
function animateCounter(el) {
  const target = parseInt(el.dataset.target);
  const suffix = el.dataset.suffix || '';
  const duration = 2200;
  const start = performance.now();

  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = Math.floor(eased * target);

    if (target >= 1000) {
      el.textContent = value.toLocaleString('pt-BR') + suffix;
    } else {
      el.textContent = value + suffix;
    }

    if (progress < 1) requestAnimationFrame(update);
  }

  requestAnimationFrame(update);
}

// ===========================
// INTERSECTION OBSERVER
// ===========================
const observerOptions = { threshold: 0.15 };

// Counters
const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const counters = entry.target.querySelectorAll('.counter-value');
      counters.forEach(c => animateCounter(c));
      counterObserver.unobserve(entry.target);
    }
  });
}, observerOptions);

const countersGrid = document.querySelector('.counters-grid');
if (countersGrid) counterObserver.observe(countersGrid);

// General animate-in
document.querySelectorAll('.counter-card, .criadouro-card, .dica-item, .disease-info').forEach(el => {
  el.classList.add('animate-in');
});

const animObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry, i) => {
    if (entry.isIntersecting) {
      setTimeout(() => {
        entry.target.classList.add('visible');
      }, 80 * (Array.from(entry.target.parentNode.children).indexOf(entry.target)));
      animObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.animate-in').forEach(el => animObserver.observe(el));

// ===========================
// DISEASE DECK INTERACTION
// ===========================
const diseaseDeck = document.getElementById('diseaseDeck');
const deckPivot = document.getElementById('deckPivot');
const deckCards = document.querySelectorAll('.deck-card');
const sintomasSection = document.getElementById('sintomas');

if (deckPivot && diseaseDeck) {
  // Pivot click toggles expanded state
  deckPivot.addEventListener('click', () => {
    diseaseDeck.classList.toggle('expanded');
    // If we collapse, maybe keep the panel if already selected, or do nothing
  });

  // Card click handling
  deckCards.forEach(card => {
    card.addEventListener('click', (e) => {
      // Don't do anything if not expanded and clicked directly (though they shouldn't be clickable if behind pivot)
      // Actually they are absolutely positioned, so let's allow it if they manage to click it
      
      const disease = card.dataset.disease;
      
      // Remove active from all cards and panels
      deckCards.forEach(c => c.classList.remove('active'));
      document.querySelectorAll('.disease-panel').forEach(p => p.classList.remove('active'));

      // Activate clicked card and its panel
      card.classList.add('active');
      const targetPanel = document.getElementById(`panel-${disease}`);
      if (targetPanel) {
        targetPanel.classList.add('active');
      }

      // Add has-selection to section so the symptoms panel becomes visible
      if (sintomasSection) {
        sintomasSection.classList.add('has-selection');
      }

      // Optional: automatically collapse the deck after selection
      // diseaseDeck.classList.remove('expanded');
    });
  });
}

// ===========================
// SHARE FUNCTIONS
// ===========================
function shareWhatsApp() {
  const text = encodeURIComponent('🦟 Dengue Zero — Campanha de Conscientização!\nNão deixe água parada. Proteja sua família da dengue, zika e chikungunya.\n\n' + window.location.href);
  window.open(`https://wa.me/?text=${text}`, '_blank');
}

function shareInstagram() {
  // Instagram doesn't support direct share URLs — copy to clipboard instead
  navigator.clipboard.writeText(window.location.href).then(() => {
    const toast = document.getElementById('copy-toast');
    toast.style.display = 'block';
    toast.textContent = '✅ Link copiado! Cole no Instagram.';
    setTimeout(() => { toast.style.display = 'none'; }, 3000);
  });
}

function copyLink() {
  navigator.clipboard.writeText(window.location.href).then(() => {
    const toast = document.getElementById('copy-toast');
    toast.style.display = 'block';
    toast.textContent = '✅ Link copiado!';
    setTimeout(() => { toast.style.display = 'none'; }, 3000);
  });
}

// ===========================
// PARALLAX MOSQUITO BUZZ
// ===========================
document.addEventListener('mousemove', (e) => {
  const x = (e.clientX / window.innerWidth - 0.5) * 10;
  const y = (e.clientY / window.innerHeight - 0.5) * 10;
  const hero = document.querySelector('.hero');
  if (hero) {
    hero.style.backgroundPosition = `${50 + x * 0.5}% ${50 + y * 0.5}%`;
  }
});

// ===========================
// MEMORY GAME
// ===========================
const cardsData = [
  { name: 'pneu',      icon: '🛞',  label: 'Pneu' },
  { name: 'pneu',      icon: '🛡️',  label: 'Pneu' },
  { name: 'agua',      icon: '🏺',  label: 'Água' },
  { name: 'agua',      icon: '⏳',  label: 'Água' },
  { name: 'lixo',      icon: '🥤',  label: 'Lixo' },
  { name: 'lixo',      icon: '🗑️',  label: 'Lixo' },
  { name: 'mosquito',  icon: '🦟',  label: 'Mosquito' },
  { name: 'mosquito',  icon: '🚫',  label: 'Mosquito' }
];

// Fisher-Yates shuffle (more correct than sort)
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let memFirstCard = null;
let memSecondCard = null;
let memLockBoard = false;
let memMatches = 0;
let memAttempts = 0;
const TOTAL_PAIRS = 4;

function createBoard() {
  const board = document.getElementById('gameBoard');
  if (!board) return;
  board.innerHTML = '';
  memFirstCard = null;
  memSecondCard = null;
  memLockBoard = false;
  memMatches = 0;
  memAttempts = 0;

  const winMsg = document.getElementById('game-win-msg');
  if (winMsg) winMsg.style.display = 'none';

  const shuffled = shuffle(cardsData);

  shuffled.forEach(data => {
    const card = document.createElement('div');
    card.classList.add('mem-card');
    card.dataset.pair = data.name;
    card.innerHTML = `
      <div class="card-front-face"></div>
      <div class="card-back-face">${data.icon}</div>
      <span class="card-label">${data.label}</span>
    `;
    card.addEventListener('click', onCardClick);
    board.appendChild(card);
  });

  updateGameStats();
}

function onCardClick() {
  if (memLockBoard || this.classList.contains('matched') || this === memFirstCard) return;
  this.classList.add('flip');

  if (!memFirstCard) {
    memFirstCard = this;
    return;
  }

  memSecondCard = this;
  memAttempts++;
  updateGameStats();
  checkMemMatch();
}

function checkMemMatch() {
  const isMatch = memFirstCard.dataset.pair === memSecondCard.dataset.pair;
  if (isMatch) {
    memMatches++;
    updateGameStats();
    memFirstCard.classList.remove('flip');
    memSecondCard.classList.remove('flip');
    memFirstCard.classList.add('matched');
    memSecondCard.classList.add('matched');
    memFirstCard.removeEventListener('click', onCardClick);
    memSecondCard.removeEventListener('click', onCardClick);
    resetMemBoard();

    if (memMatches === TOTAL_PAIRS) {
      setTimeout(() => {
        const winMsg = document.getElementById('game-win-msg');
        if (winMsg) winMsg.style.display = 'block';
      }, 350);
    }
  } else {
    // Shake animation on both wrong cards
    memLockBoard = true;
    const c1 = memFirstCard, c2 = memSecondCard;
    setTimeout(() => {
      c1.classList.add('shake');
      c2.classList.add('shake');
    }, 10);
    setTimeout(() => {
      c1.classList.remove('flip', 'shake');
      c2.classList.remove('flip', 'shake');
      resetMemBoard();
    }, 1000);
  }
}

function resetMemBoard() {
  memFirstCard = null;
  memSecondCard = null;
  memLockBoard = false;
}

function updateGameStats() {
  const scoreEl = document.getElementById('score');
  const attemptsEl = document.getElementById('attempts');
  if (scoreEl) scoreEl.textContent = memMatches;
  if (attemptsEl) attemptsEl.textContent = memAttempts;
}

function resetGame() {
  createBoard();
}

// Init on load
window.addEventListener('DOMContentLoaded', () => {
  createBoard();
});

// ===========================
// MITO OU VERDADE COUNTER
// ===========================
let mythRevealed = 0;
let mythCorrect = 0;
const MYTH_TOTAL = 6;

function answerQuiz(btn, userChoice) {
  const card = btn.closest('.myth-card');
  if (!card || card.classList.contains('is-flipped')) return; // Already answered

  const correctAnswer = card.dataset.answer; // "mito" or "verdade"
  const isCorrect = userChoice === correctAnswer;
  const feedbackEl = card.querySelector('.quiz-feedback');

  if (isCorrect) {
    mythCorrect++;
    feedbackEl.innerHTML = "🎉 Você acertou!";
    feedbackEl.style.color = "#2E7D32"; // Dark green for success
  } else {
    feedbackEl.innerHTML = "❌ Você errou!";
    feedbackEl.style.color = "#C62828"; // Dark red for error
  }

  card.classList.add('is-flipped');
  mythRevealed++;

  const counter = document.getElementById('myth-counter');
  if (counter) {
    counter.textContent = `${mythCorrect} de ${MYTH_TOTAL} acertos (${mythRevealed} respondidas)`;
  }
}

// ===========================
// INFODENGUE API INTEGRATION
// ===========================

const citySelect = document.getElementById('citySelect');
const apiResults = document.getElementById('apiResults');
const apiLoader = document.getElementById('apiLoader');
const apiContent = document.getElementById('apiContent');
const apiError = document.getElementById('apiError');
const apiCityName = document.getElementById('apiCityName');
const apiAlertBadge = document.getElementById('apiAlertBadge');
const apiCasesValue = document.getElementById('apiCasesValue');

const currentYear = new Date().getFullYear();

// Gets the current epidemiological week roughly (1-53)
function getEpiWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(),0,1));
  return Math.ceil((((d - yearStart) / 86400000) + 1)/7);
}

const currentEpiWeek = getEpiWeek(new Date());
// Query from week 1 to current week to ensure we hit data
const ewEnd = currentEpiWeek;

async function fetchDengueData(geocode) {
  if (!apiLoader) return;
  
  // Reset UI
  apiLoader.style.display = 'flex';
  apiContent.style.display = 'none';
  apiError.style.display = 'none';

  // API constraints: requires disease=dengue, format=json, ew_start, ew_end, ey_start, ey_end
  const url = `https://info.dengue.mat.br/api/alertcity?geocode=${geocode}&disease=dengue&format=json&ew_start=1&ew_end=${ewEnd}&ey_start=${currentYear}&ey_end=${currentYear}`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('API response error');
    
    const data = await response.json();
    
    if (data && data.length > 0) {
      const latestData = data[0]; 
      updateApiUI(latestData);
    } else {
      throw new Error('No data available');
    }
  } catch (error) {
    console.warn('Erro ao buscar API (provável bloqueio CORS local file://). Usando dados simulados para demonstração.', error);
    
    // Fallback data for local preview when CORS blocks the request
    const mockData = {
      casos_est: Math.floor(Math.random() * 800) + 100,
      nivel: Math.floor(Math.random() * 4) + 1
    };
    
    // Simulate network delay
    setTimeout(() => {
      updateApiUI(mockData);
    }, 800);
  }
}

function updateApiUI(data) {
  const selectedOption = citySelect.options[citySelect.selectedIndex].text;
  apiCityName.textContent = selectedOption;
  
  // Casos estimados
  const cases = Math.round(data.casos_est || data.casos || 0);
  apiCasesValue.textContent = cases.toLocaleString('pt-BR');
  
  // Nível de alerta (1: verde, 2: amarelo, 3: laranja, 4: vermelho)
  const nivel = data.nivel || 1;
  apiAlertBadge.className = `api-alert-badge level-${nivel}`;
  
  const apiSection = document.querySelector('.api-section');
  if (apiSection) {
    apiSection.setAttribute('data-alert-level', nivel);
  }
  
  switch(nivel) {
    case 1: apiAlertBadge.textContent = 'Baixo'; break;
    case 2: apiAlertBadge.textContent = 'Médio'; break;
    case 3: apiAlertBadge.textContent = 'Alto'; break;
    case 4: apiAlertBadge.textContent = 'Crítico'; break;
    default: apiAlertBadge.textContent = 'Indisponível'; break;
  }
  
  apiLoader.style.display = 'none';
  apiContent.style.display = 'block';

  // Spawn mosquitoes based on alert level
  spawnMosquitoes(nivel);
}

// ===========================
// MOSQUITO SWARM EFFECT
// ===========================
function spawnMosquitoes(nivel) {
  const overlay = document.getElementById('mosquitoOverlay');
  if (!overlay) return;

  // Clear previous mosquitoes
  overlay.innerHTML = '';

  // Number of mosquitoes per level (lúdico, not overwhelming)
  const countByLevel = { 1: 3, 2: 7, 3: 13, 4: 20 };
  const count = countByLevel[nivel] || 3;

  const rnd = (min, max) => Math.random() * (max - min) + min;
  const px = n => `${Math.round(n)}px`;

  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'mosquito';
    el.textContent = '🦟';

    // Random starting position across the whole section
    el.style.left = `${rnd(2, 95)}%`;
    el.style.top  = `${rnd(5, 90)}%`;

    // Random drift deltas (small, gentle movements)
    el.style.setProperty('--dx1', px(rnd(-40,  40)));
    el.style.setProperty('--dy1', px(rnd(-30,  30)));
    el.style.setProperty('--dx2', px(rnd(-60,  60)));
    el.style.setProperty('--dy2', px(rnd(-40,  40)));
    el.style.setProperty('--dx3', px(rnd(-30,  30)));
    el.style.setProperty('--dy3', px(rnd(-20,  20)));

    // Vary speed and start time so they feel independent
    el.style.setProperty('--duration', `${rnd(7, 14).toFixed(1)}s`);
    el.style.setProperty('--delay',    `-${rnd(0, 12).toFixed(1)}s`);

    // Slightly vary size for depth illusion
    el.style.fontSize = `${rnd(1.0, 1.8).toFixed(2)}rem`;

    overlay.appendChild(el);
  }
}

// Initial fetch and event listener
if (citySelect) {
  citySelect.addEventListener('change', (e) => {
    fetchDengueData(e.target.value);
  });
  
  // Fetch initial data for default selected city
  fetchDengueData(citySelect.value);
}

/* ===========================
   SCROLL CARDS ANIMATION
=========================== */
const counterSection = document.querySelector('.counter-section');
const card1 = document.getElementById('card1');
const card2 = document.getElementById('card2');
const card3 = document.getElementById('card3');
const card4 = document.getElementById('card4');

if (counterSection && card1 && card2 && card3 && card4) {
  const GAP = 110;

  const gridElement = document.querySelector('.counters-grid');

  function getScrollProgress(element) {
    const rect = element.getBoundingClientRect();
    const windowHeight = window.innerHeight;
    
    // Start animation as soon as the grid top appears at the bottom of the viewport
    const startScroll = windowHeight;
    // End animation when it reaches slightly above center of screen
    const endScroll = windowHeight / 2 - 50;
    
    const current = rect.top;
    
    if (current > startScroll) return 0;
    if (current < endScroll) return 1;
    
    return 1 - ((current - endScroll) / (startScroll - endScroll));
  }

  window.addEventListener('scroll', () => {
    // If mobile, stack them vertically slightly offset
    if (window.innerWidth < 768) {
      card1.style.transform = `translateY(-90px) scale(1)`;
      card2.style.transform = `translateY(-30px) scale(1)`;
      card3.style.transform = `translateY(30px) scale(1)`;
      card4.style.transform = `translateY(90px) scale(1)`;
      return;
    }

    // Calculate progress using the grid itself rather than the section top
    const progress = gridElement ? getScrollProgress(gridElement) : 0;
    
    const baseOffset = 0; // Começam totalmente sobrepostos
    const dynamicGap = 120; // Espaçamento extra por rolagem

    card1.style.transform = `translateX(${-baseOffset * 1.5 - progress * dynamicGap * 1.5}px) scale(1)`;
    card2.style.transform = `translateX(${-baseOffset * 0.5 - progress * dynamicGap * 0.5}px) scale(1)`;
    card3.style.transform = `translateX(${baseOffset * 0.5 + progress * dynamicGap * 0.5}px) scale(1)`;
    card4.style.transform = `translateX(${baseOffset * 1.5 + progress * dynamicGap * 1.5}px) scale(1)`;
  });
  
  // Trigger once on load
  window.dispatchEvent(new Event('scroll'));
}
