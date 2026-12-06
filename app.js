/* Spåren i snön — Kotten lyssnar på ett lägesord och följer rätt spår i snön.
   Två spår lämnar samma stig: ett går över, bakom eller förbi hindret, det andra
   tar en annan väg. Rätt spår leder fram till djuret, fel spår tar slut och Kotten
   vänder tillbaka. Ingen timer, inga minuspoäng — bara spår, djur och en stjärna. */
'use strict';

// Skolappar's snippet (kotten.js from skolappar.org) counts rounds for class mode; nothing else is sent.
const report = (name, value) => window.skolappar?.event(name, value);

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('sr');

const ANTAL = 5;

const MARK = {
  stock: { namn: 'stocken', h: 0.22 },
  sten: { namn: 'stenen', h: 0.26 },
  stubbe: { namn: 'stubben', h: 0.24 },
  gran: { namn: 'granen', h: 0.42 }
};
const TILLATEN = {
  stock: ['over', 'forbi'],
  sten: ['bakom', 'forbi', 'over'],
  stubbe: ['bakom', 'over', 'forbi'],
  gran: ['bakom', 'forbi']
};
const ORD = { over: 'över', bakom: 'bakom', forbi: 'förbi' };

const COL = {
  sky1: '#c9e2f3', sky2: '#e6f3fb', sky3: '#fbfdff',
  hill1: '#dcebf6', hill2: '#eef7fd',
  snow: '#f8fbfe', snowSh: '#e2eef8', snowD: '#c8dbea',
  pine: '#4d8a68', pineD: '#376a4f', pineL: '#6aa583',
  trunk: '#8a5a35', trunkD: '#643c1e',
  log: '#a97a4e', logD: '#7a5230', logL: '#c99a68',
  rock: '#aeb9c1', rockD: '#86929a', rockL: '#e0e9ee',
  track: '#93b1ca', trackD: '#7c9cb6',
  ink: '#3f4b58', dim: '#7d8b98', cream: '#fffdf7',
  mint: '#6cc3ae', mintD: '#419c87',
  star: '#f7c948', starD: '#dfa616',
  hare: '#f6f9fb', hareD: '#ccd9e3', hareIn: '#e7c3c3',
  fox: '#e0894a', foxD: '#bb682c', foxL: '#fdefe0',
  bird: '#7aa8d6', birdD: '#4f7ba6', birdL: '#cfe2f3'
};

let W = 0, H = 0, DPR = 1, U = 1;
const L = {
  gy: 0, kW: 110, forkX: 0, forkY: 0, startX: 0, startY: 0,
  playR: 54, playX: 0, playY: 0, repR: 34, repX: 0, repY: 0,
  againX: 0, againY: 0, friX: 0, friY: 0
};

const G = {
  screen: 'intro',        // intro | spel | walk | solved | klar | fri
  t: 0, last: 0,
  runda: null, p: null,   // spårdata för rundan
  n: 0,                   // klara spår i den här omgången
  done: [],               // 'over' | 'forbi' | ...
  walk: null,
  solvedT: 0, klarT: 0,
  hintT: 0, idle: 0, idleSaid: 0,
  flakes: [], sparks: [], friPrints: [], friDjur: [],
  stars: 0, games: 0, confetti: [],
  miss: false, firstTry: 0, // for Skolappar's round report
  wave: 0, dj: 0
};

/* ---------------- små hjälpmedel ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(cx, cy, rx, ry, col, rot) {
  ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
}
function ci(cx, cy, r, col) { ctx.beginPath(); ctx.arc(cx, cy, Math.abs(r), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
function tri(a, b, c, col) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
function star(cx, cy, r, col, col2) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.strokeStyle = col2 || col; ctx.stroke();
  ctx.restore();
}
function text(str, x, y, size, col, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}
function fitText(str, x, y, size, maxW, col, align, weight) {
  let s = size;
  ctx.font = 'bold ' + Math.round(s) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  while (ctx.measureText(str).width > maxW && s > 11) {
    s -= 1;
    ctx.font = 'bold ' + Math.round(s) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  }
  text(str, x, y, s, col, align, weight);
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol || 0.05, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  step: () => tone(140 + Math.random() * 30, 0.07, 'sine', 0.03, 0, 90),
  wrong: () => { tone(300, 0.16, 'sine', 0.04, 0, 220); tone(220, 0.2, 'sine', 0.035, 0.13, 180); },
  right: () => { tone(660, 0.1, 'triangle', 0.05, 0, 880); tone(990, 0.14, 'sine', 0.04, 0.09); },
  star: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.05, i * 0.09)); },
  dj: () => { tone(520, 0.08, 'square', 0.025, 0, 700); tone(760, 0.1, 'sine', 0.03, 0.07); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.12)); }
};

/* ---------------- röst ---------------- */
let röst = null, tala = true;
function say(str, now) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- layout ---------------- */
function layout() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(300, window.innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  U = clamp(Math.min(W, H) / 760, 0.65, 1.25);
  L.gy = Math.round(H * (H > W ? 0.78 : 0.80));
  L.kW = Math.round(clamp(Math.min(W, H) * 0.15, 56, 132));
  L.forkX = W * 0.31;
  L.forkY = L.gy - 14 * U;
  L.startX = W * 0.085;
  L.startY = L.gy - 4 * U;

  L.playR = clamp(Math.min(W, H) * 0.095, 44, 78);
  L.playX = W * 0.62;
  L.playY = H * (H > W ? 0.62 : 0.64);
  L.repR = clamp(Math.min(W, H) * 0.055, 26, 46);
  L.repX = W - L.repR - 14 * U;
  L.repY = L.repR + 14 * U;
  L.againX = W * 0.30;
  L.againY = H * 0.72;
  L.friX = W * 0.70;
  L.friY = H * 0.72;

  byggSpår();
  byggSnö();
}

/* ---------------- spåren ---------------- */
function topp(kind) { return { over: 0.34, bakom: 0.17, forbi: 0.07 }[kind]; }
function slutX(kind) { return { over: 0.93, bakom: 0.86, forbi: 0.77 }[kind]; }

function spårKurva(kind) {
  const gy = L.gy, hL = MARK[G.runda.mark].h * H;
  const p0 = { x: L.forkX, y: L.forkY };
  const p1 = { x: W * slutX(kind), y: gy - 8 * U };
  // önskad höjd mitt på spåret — de tre spåren måste synas som tre olika vägar
  const midY = kind === 'over' ? gy - hL * 0.92
    : kind === 'bakom' ? gy - 0.125 * H
      : gy - 0.035 * H;
  const cy = (midY - 0.125 * (p0.y + p1.y)) / 0.75;
  return {
    p0: p0,
    c1: { x: W * 0.43, y: cy },
    c2: { x: W * 0.62, y: cy },
    p1: p1, kind: kind
  };
}
function bez(p, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p.p0.x + 3 * u * u * t * p.c1.x + 3 * u * t * t * p.c2.x + t * t * t * p.p1.x,
    y: u * u * u * p.p0.y + 3 * u * u * t * p.c1.y + 3 * u * t * t * p.c2.y + t * t * t * p.p1.y
  };
}
function tangent(p, t) {
  const u = 1 - t;
  return {
    x: 3 * u * u * (p.c1.x - p.p0.x) + 6 * u * t * (p.c2.x - p.c1.x) + 3 * t * t * (p.p1.x - p.c2.x),
    y: 3 * u * u * (p.c1.y - p.p0.y) + 6 * u * t * (p.c2.y - p.c1.y) + 3 * t * t * (p.p1.y - p.c2.y)
  };
}

function nyRunda(tyst) {
  let mark, ratt, fel;
  const anvanda = G.done.map(d => d.mark);
  let försök = 0;
  do {
    mark = ['stock', 'sten', 'stubbe', 'gran'][(Math.random() * 4) | 0];
    försök++;
  } while (anvanda.indexOf(mark) >= 0 && försök < 25);
  const möjliga = TILLATEN[mark];
  ratt = möjliga[(Math.random() * möjliga.length) | 0];
  const andra = möjliga.filter(k => k !== ratt);
  fel = andra.length ? andra[(Math.random() * andra.length) | 0] : (ratt === 'over' ? 'forbi' : 'over');

  const djur = ['hare', 'rav', 'fagel'];
  const djR = djur[(Math.random() * 3) | 0];
  const djF = djur[(djur.indexOf(djR) + 1 + ((Math.random() * 2) | 0)) % 3];

  G.runda = { mark: mark, ratt: ratt, fel: fel, djurR: djR, djurF: djF };
  G.p = {};
  G.p[ratt] = spårKurva(ratt);
  G.p[fel] = spårKurva(fel);
  G.walk = null;
  G.miss = false;
  G.hintT = 0;
  G.idle = 0; G.idleSaid = 0;
  G.dj = 0;
  const mening = 'Följ spåret ' + ORD[ratt] + ' ' + MARK[mark].namn + '!';
  G.mening = mening;
  if (!tyst) say(mening, true);
}

function byggSpår() {
  if (!G.runda) return;
  const gammal = G.runda;
  G.p = {};
  G.p[gammal.ratt] = spårKurva(gammal.ratt);
  G.p[gammal.fel] = spårKurva(gammal.fel);
}
function byggSnö() {
  G.flakes = [];
  const n = Math.round(clamp(W * H / 26000, 26, 70));
  for (let i = 0; i < n; i++) G.flakes.push({
    x: Math.random() * W, y: Math.random() * H,
    r: 1 + Math.random() * 2.6, s: 8 + Math.random() * 26, p: Math.random() * 6.28
  });
}

/* ---------------- rundor ---------------- */
function startSpel(första) {
  audio();
  G.n = 0; G.done = []; G.stars = 0; G.solvedT = 0; G.klarT = 0;
  G.firstTry = 0;
  G.sparks = []; G.confetti = [];
  G.friPrints = []; G.friDjur = [];
  G.screen = 'spel';
  nyRunda();
  report('round_start');
  if (!första) say('Nu går vi igen!', true);
}

function kottenPos() {
  if (G.walk) {
    const p = G.p[G.walk.kind];
    if (p) {
      const u = clamp(G.walk.u, 0, 1);
      // hon stannar strax innan djuret, så att djuret syns
      const vis = Math.min(u, 0.84);
      const qv = bez(p, vis);
      return {
        x: qv.x, y: G.walk.kind === 'over' ? qv.y : L.gy - 2,
        u: u, kind: G.walk.kind
      };
    }
  }
  return { x: L.startX, y: L.startY, u: 0, kind: null };
}

function väljSpår(x, y) {
  let bästa = null, bd = 1e9;
  const tröskel = Math.max(40, Math.min(W, H) * 0.052);
  for (const kind in G.p) {
    const p = G.p[kind];
    for (let i = 0; i <= 40; i++) {
      const t = 0.42 + (i / 40) * 0.58;
      const q = bez(p, t);
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < bd) { bd = d; bästa = kind; }
    }
    // djuret vid spårets slut är också en träffyta
    const e = bez(p, 1);
    const de = Math.hypot(e.x - x, e.y - 26 * U - y);
    if (de < Math.max(48, 40 * U) && de < bd) { bd = de; bästa = kind; }
  }
  if (bästa && bd <= tröskel) return bästa;
  return null;
}

function gå(kind) {
  G.walk = { kind: kind, u: 0, dir: 1, ok: kind === G.runda.ratt, pause: 0, steps: 0 };
  G.screen = 'walk';
  G.idle = 0;
  if (!G.walk.ok) sfx.step();
}

function klart() {
  G.screen = 'solved';
  G.solvedT = 0;
  G.stars += 1;
  if (!G.miss) G.firstTry += 1;
  G.done.push({ mark: G.runda.mark, ratt: G.runda.ratt });
  sfx.right();
  const s = 'Rätt! Spåret gick ' + ORD[G.runda.ratt] + ' ' + MARK[G.runda.mark].namn + '.';
  setTimeout(() => say(s, true), 320);
  for (let i = 0; i < 26; i++) G.sparks.push({
    x: L.forkX + Math.random() * W * 0.5, y: L.gy - Math.random() * H * 0.3,
    vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 120,
    r: 2 + Math.random() * 4, life: 1.2, col: [COL.star, COL.cream, COL.mint][i % 3]
  });
}

/* ---------------- uppdatering ---------------- */
function update(dt) {
  G.t += dt;
  G.wave = Math.max(0, G.wave - dt);

  for (let i = G.flakes.length - 1; i >= 0; i--) {
    const f = G.flakes[i];
    f.y += (14 + f.s) * dt;
    f.x += Math.sin(G.t * 0.8 + f.p) * 12 * dt;
    if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
  }
  for (let i = G.sparks.length - 1; i >= 0; i--) {
    const s = G.sparks[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 260 * dt; s.life -= dt;
    if (s.life <= 0) G.sparks.splice(i, 1);
  }

  if (G.screen === 'walk' && G.walk) {
    const w = G.walk;
    if (w.pause > 0) {
      w.pause -= dt;
    } else {
      const fart = w.ok ? 1 / 1.9 : 1 / 1.45;
      w.u += dt * fart * w.dir;
      const steg = Math.floor(w.u * 16);
      if (steg !== w.steps) { w.steps = steg; sfx.step(); }
      if (w.dir > 0 && w.u >= (w.ok ? 1 : 0.68)) {
        if (w.ok) { w.u = 1; klart(); }
        else {
          w.u = 0.68;
          w.pause = 0.75;
          w.dir = -1;
          sfx.wrong();
          G.miss = true;
          report('hint');
          say('Här tar spåret slut.', true);
        }
      }
      if (w.dir < 0 && w.u <= 0) {
        w.u = 0; w.dir = 1; w.pause = 0.35;
        G.walk = null;
        G.screen = 'spel';
        G.hintT = 12;
        say('Titta, det andra spåret går ' + ORD[G.runda.ratt] + ' ' + MARK[G.runda.mark].namn + '.', true);
      }
    }
  } else if (G.screen === 'solved') {
    G.solvedT += dt;
    if (G.solvedT > 2.1) {
      if (G.n + 1 >= ANTAL) {
        G.screen = 'klar'; G.klarT = 0; G.games += 1;
        try { localStorage.setItem('sparen-klara', String(G.games)); } catch (e) { }
        sfx.win();
        report('round_done', Math.round(100 * G.firstTry / ANTAL));
        say('Du hittade alla spåren!', true);
        for (let i = 0; i < 70; i++) G.confetti.push({
          x: Math.random() * W, y: -20 - Math.random() * 140,
          vx: (Math.random() - 0.5) * 70, vy: 40 + Math.random() * 110, dr: (Math.random() - 0.5) * 5,
          rot: Math.random() * 6, life: 6, col: [COL.star, COL.mint, COL.cream, COL.birdL][i % 4]
        });
      } else {
        G.n += 1;
        G.screen = 'spel';
        nyRunda();
      }
    }
  } else if (G.screen === 'klar') {
    G.klarT += dt;
    G.wave = 0.6 + 0.25 * Math.sin(G.t * 5);
    for (let i = G.confetti.length - 1; i >= 0; i--) {
      const c = G.confetti[i];
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.rot += c.dr * dt; c.life -= dt;
      if (c.life <= 0 || c.y > H + 70) G.confetti.splice(i, 1);
    }
  } else if (G.screen === 'spel') {
    G.hintT = Math.max(0, G.hintT - dt);
    G.idle += dt;
    if (G.idle > 6 && G.t - G.idleSaid > 8) {
      G.idleSaid = G.t;
      say(G.mening, true);
    }
  } else if (G.screen === 'fri') {
    G.wave = 0.4 + 0.3 * Math.sin(G.t * 3);
    for (let i = G.friDjur.length - 1; i >= 0; i--) {
      const d = G.friDjur[i];
      d.t += dt;
      if (d.t > 3.2) G.friDjur.splice(i, 1);
    }
  }
}

/* ---------------- ritning: världen ---------------- */
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, L.gy);
  g.addColorStop(0, COL.sky1);
  g.addColorStop(0.6, COL.sky2);
  g.addColorStop(1, COL.sky3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, L.gy + 2);
}
function drawSun() {
  const x = W * 0.80, y = H * 0.13, r = clamp(Math.min(W, H) * 0.055, 22, 52);
  ctx.globalAlpha = 0.30; ci(x, y, r * 1.9, '#ffeec2'); ctx.globalAlpha = 0.55;
  ci(x, y, r * 1.3, '#fff3cf'); ctx.globalAlpha = 1;
  ci(x, y, r, '#fff6dc');
}
function drawHills() {
  ctx.fillStyle = COL.hill1;
  for (let i = 0; i < 6; i++) {
    const x = i * W * 0.30 - W * 0.10, r = H * (0.10 + hash(i * 3.3) * 0.07);
    ctx.beginPath(); ctx.arc(x, L.gy + r * 0.55, r, Math.PI, 0); ctx.fill();
  }
  ctx.fillStyle = COL.hill2;
  for (let i = 0; i < 7; i++) {
    const x = i * W * 0.22 - W * 0.05, r = H * (0.06 + hash(i * 7.7) * 0.05);
    ctx.beginPath(); ctx.arc(x, L.gy + r * 0.5, r, Math.PI, 0); ctx.fill();
  }
}
function drawGran(x, baseY, h, snö) {
  const w = h * 0.56;
  ctx.fillStyle = COL.trunkD;
  ctx.fillRect(x - h * 0.05, baseY - h * 0.26, h * 0.10, h * 0.28);
  for (let k = 0; k < 3; k++) {
    const y = baseY - h * (0.16 + k * 0.24), hw = w * (1 - k * 0.19), hh = h * 0.40;
    tri([x - hw / 2, y], [x + hw / 2, y], [x, y - hh], k % 2 ? COL.pineD : COL.pine);
    if (snö) {
      tri([x - hw * 0.40, y - hh * 0.42], [x + hw * 0.40, y - hh * 0.42], [x, y - hh * 0.98], COL.snow);
      ctx.globalAlpha = 0.55;
      tri([x - hw * 0.16, y - hh * 0.36], [x + hw * 0.16, y - hh * 0.36], [x, y - hh * 0.72], '#eaf4fc');
      ctx.globalAlpha = 1;
    }
  }
  tri([x - w * 0.34, baseY - h * 0.52], [x + w * 0.34, baseY - h * 0.52], [x, baseY - h * 1.00], snö ? COL.pineD : COL.pine);
  if (snö) {
    tri([x - w * 0.24, baseY - h * 0.66], [x + w * 0.24, baseY - h * 0.66], [x, baseY - h * 0.99], COL.snow);
  }
}
function drawSkog() {
  // bakersta raden
  for (let i = 0; i < 11; i++) {
    const x = i * W * 0.105 - W * 0.03 + hash(i * 2.1) * 20;
    drawGran(x, L.gy - 8, H * (0.17 + hash(i * 5.2) * 0.06), true);
  }
  // närmare raden, glesare
  for (let i = 0; i < 7; i++) {
    const x = i * W * 0.17 + hash(i * 4.4) * 40;
    drawGran(x, L.gy + 4, H * (0.24 + hash(i * 8.1) * 0.08), true);
  }
}
function drawSnö() {
  ctx.fillStyle = COL.snow;
  ctx.fillRect(0, L.gy - 12 * U, W, H - L.gy + 12 * U);
  // mjuk skugga under horisonten
  const g = ctx.createLinearGradient(0, L.gy - 12 * U, 0, H);
  g.addColorStop(0, 'rgba(200,219,234,0.55)');
  g.addColorStop(0.35, 'rgba(232,242,250,0.35)');
  g.addColorStop(1, 'rgba(250,253,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, L.gy - 12 * U, W, H - L.gy + 12 * U);
  // drivor
  for (let i = 0; i < 5; i++) {
    const x = (i + 0.4) * W / 5 + hash(i * 3.7) * 40;
    const y = L.gy + (H - L.gy) * (0.16 + hash(i * 6.1) * 0.6);
    el(x, y, W * (0.10 + hash(i * 2.3) * 0.06), 10 * U, 'rgba(214,231,244,0.55)');
  }
  // gnistrande prickar
  for (let i = 0; i < 40; i++) {
    const x = hash(i * 3.9) * W, y = L.gy + hash(i * 7.3) * (H - L.gy);
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(G.t * 2 + i);
    ci(x, y, 1.6 * U, '#ffffff');
  }
  ctx.globalAlpha = 1;
}

/* ---------------- hindren ---------------- */
function drawStock(cx, gy, hL) {
  const w = Math.min(W * 0.30, hL * 3.1), h = hL * 0.86;
  ctx.fillStyle = COL.logD;
  rr(cx - w / 2, gy - h, w, h, h * 0.42); ctx.fill();
  ctx.fillStyle = COL.log;
  rr(cx - w / 2 + 3, gy - h + 3, w - 6, h - 6, h * 0.4); ctx.fill();
  // årsringar på änden
  el(cx + w / 2 - h * 0.34, gy - h / 2, h * 0.30, h * 0.32, COL.logL);
  el(cx + w / 2 - h * 0.34, gy - h / 2, h * 0.18, h * 0.19, COL.log);
  el(cx + w / 2 - h * 0.34, gy - h / 2, h * 0.07, h * 0.08, COL.logL);
  // barkstreck
  ctx.strokeStyle = COL.logD; ctx.lineWidth = 2 * U; ctx.globalAlpha = 0.5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.18 + i * w * 0.16, gy - h * 0.78);
    ctx.lineTo(cx - w * 0.16 + i * w * 0.16, gy - h * 0.26);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // snö på stocken
  ctx.fillStyle = COL.snow;
  rr(cx - w / 2 + 4, gy - h - 4, w - 8, h * 0.34, h * 0.16); ctx.fill();
  el(cx - w * 0.22, gy - h + 2, w * 0.14, h * 0.10, COL.snow);
}
function drawSten(cx, gy, hL) {
  const w = Math.min(W * 0.26, hL * 1.7), h = hL;
  ctx.fillStyle = COL.rockD;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, gy);
  ctx.quadraticCurveTo(cx - w * 0.62, gy - h * 0.55, cx - w * 0.22, gy - h * 0.94);
  ctx.quadraticCurveTo(cx + w * 0.05, gy - h * 1.08, cx + w * 0.34, gy - h * 0.78);
  ctx.quadraticCurveTo(cx + w * 0.58, gy - h * 0.4, cx + w / 2, gy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COL.rock;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.44, gy - h * 0.06);
  ctx.quadraticCurveTo(cx - w * 0.52, gy - h * 0.55, cx - w * 0.16, gy - h * 0.86);
  ctx.quadraticCurveTo(cx + w * 0.08, gy - h * 0.99, cx + w * 0.30, gy - h * 0.70);
  ctx.quadraticCurveTo(cx + w * 0.48, gy - h * 0.36, cx + w * 0.40, gy - h * 0.03);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = COL.rockL; ctx.globalAlpha = 0.7;
  el(cx - w * 0.14, gy - h * 0.62, w * 0.15, h * 0.16, COL.rockL, -0.5);
  el(cx + w * 0.16, gy - h * 0.30, w * 0.09, h * 0.09, COL.rockL, 0.3);
  ctx.globalAlpha = 1;
  // snökappa
  ctx.fillStyle = COL.snow;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.36, gy - h * 0.66);
  ctx.quadraticCurveTo(cx - w * 0.10, gy - h * 1.02, cx + w * 0.22, gy - h * 0.82);
  ctx.quadraticCurveTo(cx + w * 0.02, gy - h * 0.86, cx - w * 0.36, gy - h * 0.66);
  ctx.closePath(); ctx.fill();
}
function drawStubbe(cx, gy, hL) {
  const w = Math.min(W * 0.18, hL * 1.0), h = hL;
  ctx.fillStyle = COL.trunkD;
  rr(cx - w / 2, gy - h, w, h, w * 0.18); ctx.fill();
  ctx.fillStyle = COL.trunk;
  rr(cx - w / 2 + 3, gy - h + 2, w * 0.72, h - 4, w * 0.14); ctx.fill();
  // toppen
  el(cx, gy - h, w / 2, w * 0.20, COL.logL);
  el(cx, gy - h, w * 0.34, w * 0.13, COL.log);
  el(cx, gy - h, w * 0.14, w * 0.06, COL.logL);
  // snö
  ctx.fillStyle = COL.snow;
  ctx.beginPath();
  ctx.ellipse(cx, gy - h - 2, w * 0.50, w * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();
  rr(cx - w * 0.12, gy - h * 0.74, w * 0.22, h * 0.30, w * 0.10); ctx.fill();
}
function drawHinder(cx, gy, hL) {
  const m = G.runda.mark;
  if (m === 'stock') drawStock(cx, gy, hL);
  else if (m === 'sten') drawSten(cx, gy, hL);
  else if (m === 'stubbe') drawStubbe(cx, gy, hL);
  else drawGran(cx, gy + 4, hL, true);
}

/* ---------------- djur ---------------- */
function drawHare(x, y, s, hop) {
  const yy = y - hop;
  ctx.globalAlpha = 0.16; el(x, y + 2, s * 0.42, s * 0.10, '#5a6a78'); ctx.globalAlpha = 1;
  el(x + s * 0.06, yy - s * 0.26, s * 0.34, s * 0.26, COL.hare);
  ci(x - s * 0.20, yy - s * 0.46, s * 0.17, COL.hare);
  // öron
  ctx.save(); ctx.translate(x - s * 0.20, yy - s * 0.58);
  for (let i = 0; i < 2; i++) {
    ctx.save(); ctx.rotate(i ? 0.32 : -0.05);
    el(0, -s * 0.22, s * 0.065, s * 0.26, COL.hare);
    el(0, -s * 0.20, s * 0.032, s * 0.18, COL.hareIn);
    ctx.restore();
  }
  ctx.restore();
  // nos, öga, svans
  ci(x - s * 0.34, yy - s * 0.44, s * 0.035, '#c98a8a');
  ci(x - s * 0.15, yy - s * 0.50, s * 0.032, COL.ink);
  ci(x + s * 0.38, yy - s * 0.34, s * 0.09, COL.cream);
  el(x - s * 0.10, y - s * 0.03, s * 0.13, s * 0.05, COL.hareD);
  el(x + s * 0.20, y - s * 0.02, s * 0.10, s * 0.045, COL.hareD);
}
function drawRav(x, y, s, hop) {
  const yy = y - hop;
  ctx.globalAlpha = 0.16; el(x, y + 2, s * 0.44, s * 0.10, '#5a6a78'); ctx.globalAlpha = 1;
  el(x + s * 0.05, yy - s * 0.26, s * 0.36, s * 0.23, COL.fox);
  ci(x - s * 0.24, yy - s * 0.44, s * 0.16, COL.fox);
  // svans
  ctx.save(); ctx.translate(x + s * 0.38, yy - s * 0.34); ctx.rotate(-0.5);
  el(0, 0, s * 0.26, s * 0.12, COL.fox);
  el(s * 0.20, -s * 0.02, s * 0.09, s * 0.09, COL.foxL);
  ctx.restore();
  // öron
  tri([x - s * 0.34, yy - s * 0.54], [x - s * 0.28, yy - s * 0.80], [x - s * 0.14, yy - s * 0.56], COL.foxD);
  tri([x - s * 0.20, yy - s * 0.56], [x - s * 0.12, yy - s * 0.80], [x - s * 0.02, yy - s * 0.52], COL.fox);
  // nos
  tri([x - s * 0.40, yy - s * 0.44], [x - s * 0.32, yy - s * 0.36], [x - s * 0.30, yy - s * 0.50], COL.foxL);
  ci(x - s * 0.44, yy - s * 0.46, s * 0.035, COL.ink);
  ci(x - s * 0.20, yy - s * 0.50, s * 0.030, COL.ink);
  el(x - s * 0.12, y - s * 0.02, s * 0.10, s * 0.05, COL.foxD);
  el(x + s * 0.22, y - s * 0.02, s * 0.09, s * 0.05, COL.foxD);
}
function drawFagel(x, y, s, hop) {
  const yy = y - s * 0.20 - hop;
  ctx.globalAlpha = 0.16; el(x, y + 2, s * 0.30, s * 0.08, '#5a6a78'); ctx.globalAlpha = 1;
  el(x, yy - s * 0.06, s * 0.26, s * 0.20, COL.bird);
  ci(x - s * 0.22, yy - s * 0.20, s * 0.14, COL.bird);
  // vinge
  el(x + s * 0.02, yy - s * 0.10, s * 0.15, s * 0.09, COL.birdD, -0.3);
  // stjärt
  tri([x + s * 0.20, yy - s * 0.10], [x + s * 0.42, yy - s * 0.26], [x + s * 0.22, yy + s * 0.02], COL.birdD);
  // näbb och öga
  tri([x - s * 0.36, yy - s * 0.22], [x - s * 0.36, yy - s * 0.14], [x - s * 0.50, yy - s * 0.18], COL.star);
  ci(x - s * 0.26, yy - s * 0.25, s * 0.030, COL.ink);
  // ben
  ctx.strokeStyle = COL.star; ctx.lineWidth = Math.max(1.5, s * 0.04);
  ctx.beginPath(); ctx.moveTo(x - s * 0.04, yy + s * 0.12); ctx.lineTo(x - s * 0.04, y - 2);
  ctx.moveTo(x + s * 0.08, yy + s * 0.12); ctx.lineTo(x + s * 0.08, y - 2); ctx.stroke();
}
function drawDjur(kind, x, y, s, hop) {
  if (kind === 'hare') drawHare(x, y, s, hop);
  else if (kind === 'rav') drawRav(x, y, s, hop);
  else drawFagel(x, y, s, hop);
}

/* ---------------- spår ---------------- */
function tass(cx, cy, ang, s, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.55, s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(i * s * 0.34, -s * 0.46, s * 0.14, s * 0.17, i * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawSpår(p, col, glow) {
  if (!p) return;
  if (glow > 0) {
    ctx.save();
    ctx.globalAlpha = glow * (0.30 + 0.14 * Math.sin(G.t * 5));
    ctx.strokeStyle = COL.mint; ctx.lineWidth = 16 * U; ctx.lineCap = 'round';
    ctx.beginPath();
    const a = bez(p, 0.15);
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i <= 26; i++) { const q = bez(p, 0.15 + i / 26 * 0.85); ctx.lineTo(q.x, q.y); }
    ctx.stroke();
    ctx.restore();
  }
  const n = Math.round(clamp(W / 46, 14, 26));
  for (let i = 1; i <= n; i++) {
    const t = 0.06 + (i / (n + 1)) * 0.92;
    const q = bez(p, t), tg = tangent(p, t);
    const ang = Math.atan2(tg.y, tg.x);
    const perp = ang + Math.PI / 2;
    const off = (i % 2 ? 1 : -1) * 4.2 * U;
    tass(q.x + Math.cos(perp) * off, q.y + Math.sin(perp) * off, ang, 9.5 * U * (0.9 + 0.1 * Math.sin(i)), col);
  }
}
function drawStig() {
  // den gemensamma stigen från Kotten fram till gaffeln
  const x0 = L.startX + L.kW * 0.30, y0 = L.startY - 6 * U;
  const n = 5;
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const x = x0 + (L.forkX - x0) * t, y = y0 + (L.forkY - y0) * t;
    ctx.globalAlpha = 0.7;
    tass(x, y + (i % 2 ? 3 * U : -1 * U), -0.12, 8.5 * U, COL.track);
  }
  ctx.globalAlpha = 1;
}

/* ---------------- Kotten ---------------- */
function drawKotten() {
  const pos = kottenPos();
  const w = L.kW;
  const hop = G.screen === 'walk' ? Math.abs(Math.sin(G.t * 12)) * 2.5 * U : 0;
  let flip = false;
  if (G.walk && G.p[G.walk.kind]) {
    const tg = tangent(G.p[G.walk.kind], clamp(G.walk.u, 0.001, 0.999));
    flip = (G.walk.dir > 0 ? tg.x : -tg.x) < 0;
  }
  ctx.globalAlpha = 0.18;
  el(pos.x, Math.min(L.gy, pos.y) + 3, w * 0.30, w * 0.09, '#5a6a78');
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(pos.x, pos.y - hop);
  if (flip) ctx.scale(-1, 1);
  try {
    KOTTEN.drawAtFeet(ctx, 0, 0, w, { wave: G.wave });
  } catch (e) {
    ci(0, -w * 0.4, w * 0.3, COL.trunk);
  }
  ctx.restore();
}

/* ---------------- HUD ---------------- */
function drawTassRad() {
  const r = 10 * U, y = 26 * U, x0 = Math.max(22 * U, 84 + r);   // till höger om Kottens hörn (80 × 80)
  for (let i = 0; i < ANTAL; i++) {
    const x = x0 + i * r * 3.1;
    const färdig = i < G.n || (G.screen === 'solved' && i === G.n);
    tass(x, y, 0, r, färdig ? COL.mintD : 'rgba(63,75,88,0.22)');
  }
}
function drawRep() {
  const r = L.repR;
  ctx.globalAlpha = 0.16; el(L.repX, L.repY + 4, r * 1.02, r * 0.95, '#3f4b58'); ctx.globalAlpha = 1;
  ci(L.repX, L.repY, r, COL.cream);
  ctx.strokeStyle = 'rgba(63,75,88,.22)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(L.repX, L.repY, r, 0, 6.2832); ctx.stroke();
  // högtalare: låda + kon
  ctx.fillStyle = COL.mintD;
  ctx.beginPath();
  ctx.moveTo(L.repX - r * 0.44, L.repY - r * 0.15);
  ctx.lineTo(L.repX - r * 0.20, L.repY - r * 0.15);
  ctx.lineTo(L.repX + r * 0.06, L.repY - r * 0.42);
  ctx.lineTo(L.repX + r * 0.06, L.repY + r * 0.42);
  ctx.lineTo(L.repX - r * 0.20, L.repY + r * 0.15);
  ctx.lineTo(L.repX - r * 0.44, L.repY + r * 0.15);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.mintD; ctx.lineWidth = 3 * U; ctx.lineCap = 'round';
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(L.repX + r * 0.10, L.repY, r * (0.18 + i * 0.17), -0.75, 0.75);
    ctx.stroke();
  }
}
function drawMening() {
  const y = Math.max(66 * U, L.repY + L.repR + 8 * U);
  const maxW = W - 2 * (L.repR * 2 + 34 * U) - 40 * U;
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = COL.cream;
  const fs = clamp(Math.min(W * 0.040, H * 0.042), 17, 34);
  ctx.font = 'bold ' + Math.round(fs) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  const tw = Math.min(maxW, ctx.measureText(G.mening || '').width + 34 * U);
  rr(W * 0.5 - tw / 2, y - fs * 0.95, tw, fs * 1.9, fs * 0.95); ctx.fill();
  ctx.globalAlpha = 1;
  fitText(G.mening || '', W * 0.5, y, fs, tw - 24 * U, COL.ink, 'center');
}

/* ---------------- knappar ---------------- */
function drawKnapp(x, y, r, typ, etikett) {
  const puls = 1 + 0.04 * Math.sin(G.t * 4.4);
  ctx.globalAlpha = 0.22; el(x, y + 6, r * puls * 1.02, r * puls * 0.98, '#3f4b58'); ctx.globalAlpha = 1;
  ci(x, y, r * puls, COL.mint);
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r * puls - 6, 0, 6.2832); ctx.stroke();
  ctx.fillStyle = COL.cream;
  if (typ === 'play') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.22, y - r * 0.36); ctx.lineTo(x + r * 0.40, y); ctx.lineTo(x - r * 0.22, y + r * 0.36);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = COL.cream; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.38, -0.5, Math.PI * 1.45); ctx.stroke();
    tri([x + r * 0.08, y - r * 0.55], [x + r * 0.62, y - r * 0.46], [x + r * 0.14, y - r * 0.05], COL.cream);
  }
  if (etikett) text(etikett, x, y + r + 20 * U, 15 * U, COL.dim, 'center', 'normal');
}

/* ---------------- skärmar ---------------- */
function drawIntro() {
  ctx.fillStyle = 'rgba(251,253,255,.62)';
  ctx.fillRect(0, 0, W, H);
  text('Spåren i snön', W * 0.5, H * 0.22, clamp(W * 0.072, 30, 60), COL.ink, 'center');
  fitText('Lyssna och följ rätt spår', W * 0.5, H * 0.22 + clamp(W * 0.058, 26, 44), clamp(W * 0.032, 16, 26), W * 0.8, COL.dim, 'center', 'normal');
  // visa två spår som leder till två djur
  const y = H * 0.42;
  const r = clamp(Math.min(W, H) * 0.045, 18, 34);
  tass(W * 0.5 - 96 * U, y, -0.3, r * 0.8, COL.track);
  tass(W * 0.5 - 60 * U, y - 14 * U, -0.3, r * 0.8, COL.track);
  tass(W * 0.5 - 24 * U, y - 26 * U, -0.3, r * 0.8, COL.track);
  drawDjur('hare', W * 0.5 + 30 * U, y - 20 * U, r * 2.2, 0);
  drawKnapp(L.playX, L.playY, L.playR, 'play', 'tryck för att gå');
}
function drawKlar() {
  ctx.fillStyle = 'rgba(251,253,255,.55)';
  ctx.fillRect(0, 0, W, H);
  text('Du hittade alla spåren!', W * 0.5, H * 0.16, clamp(W * 0.050, 24, 46), COL.ink, 'center');
  for (let i = 0; i < 3; i++) {
    const p = clamp((G.klarT - 0.2 - i * 0.25) / 0.4, 0, 1);
    const r = clamp(W * 0.030, 16, 32) * (0.6 + 0.4 * p) * (1 + 0.06 * Math.sin(G.t * 5 + i));
    star(W * 0.5 + (i - 1) * clamp(W * 0.070, 42, 74), H * 0.27, r, COL.star, COL.starD);
  }
  drawKnapp(L.againX, L.againY, L.playR * 0.86, 'again', 'en gång till');
  drawKnapp(L.friX, L.friY, L.playR * 0.86, 'play', 'leka i snön');
  text('Tryck i snön och gör egna tassavtryck', W * 0.5, H * 0.88, 15 * U, COL.dim, 'center', 'normal');
}
function drawFri() {
  drawKnapp(L.repX, L.repY, L.repR * 1.15, 'again');
  ctx.globalAlpha = 0.75;
  text('Leka i snön', W * 0.5, 26 * U, 20 * U, COL.dim, 'center', 'normal');
  ctx.globalAlpha = 1;
}

/* ---------------- rita allt ---------------- */
function drawSpel() {
  const cam = 0;
  drawSky();
  drawSun();
  drawHills();
  drawSkog();
  drawSnö();

  const hL = MARK[G.runda.mark].h * H;
  const cx = W * 0.53;
  const gplats = L.gy + 2;
  const glow = G.hintT > 0 ? clamp(G.hintT / 3, 0, 1) : 0;
  const glowFör = (k) => (k === G.runda.ratt ? glow : 0);

  // spåret som går bakom hindret ritas först
  if (G.p.bakom) drawSpår(G.p.bakom, COL.track, glowFör('bakom'));

  // Kotten syns bakom hindret när hon går det spåret
  const pos = kottenPos();
  const bakomHinder = pos.kind === 'bakom' && pos.u > 0.30 && pos.u < 0.76;
  if (bakomHinder) drawKotten();

  drawHinder(cx, gplats, hL);
  for (const k in G.p) {
    if (k === 'bakom') continue;
    drawSpår(G.p[k], COL.track, glowFör(k));
  }
  drawStig();

  // djur vid spårens slut
  for (const k in G.p) {
    const p = G.p[k];
    const e = bez(p, 1);
    const hop = G.screen === 'solved' && G.walk && G.walk.ok && G.walk.kind === k
      ? Math.abs(Math.sin(G.t * 9)) * 16 * U : 0;
    drawDjur(k === G.runda.ratt ? G.runda.djurR : G.runda.djurF, e.x, e.y, Math.max(34, H * 0.075), hop);
  }

  if (!bakomHinder) drawKotten();
  // gnistor
  for (const s of G.sparks) {
    ctx.globalAlpha = clamp(s.life, 0, 1);
    ci(s.x, s.y, s.r, s.col);
  }
  ctx.globalAlpha = 1;
  drawSnöfall();

  if (G.screen !== 'intro') { drawTassRad(); }
  if ((G.screen === 'spel' || G.screen === 'walk') && G.mening) { drawMening(); drawRep(); }
}
function drawSnöfall() {
  ctx.fillStyle = '#ffffff';
  for (const f of G.flakes) {
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(G.t + f.p);
    ci(f.x, f.y, f.r, '#ffffff');
  }
  ctx.globalAlpha = 1;
}
function draw() {
  if (G.screen === 'intro') {
    drawSky(); drawSun(); drawHills(); drawSkog(); drawSnö();
    if (G.runda && G.p) {
      for (const k in G.p) drawSpår(G.p[k], 'rgba(169,195,216,0.55)', 0);
      drawHinder(W * 0.53, L.gy + 2, MARK[G.runda.mark].h * H);
      for (const k in G.p) {
        const e = bez(G.p[k], 1);
        drawDjur(k === G.runda.ratt ? G.runda.djurR : G.runda.djurF, e.x, e.y, Math.max(34, H * 0.075), 0);
      }
      drawKotten();
    }
    drawSnöfall();
    drawIntro();
    return;
  }
  if (G.screen === 'klar') {
    drawSpel();
    drawKlar();
    for (const c of G.confetti) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.globalAlpha = clamp(c.life / 2, 0, 1);
      ctx.fillStyle = c.col; ctx.fillRect(-4 * U, -7 * U, 8 * U, 14 * U);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    return;
  }
  if (G.screen === 'fri') {
    drawSky(); drawSun(); drawHills(); drawSkog(); drawSnö();
    for (const pr of G.friPrints) tass(pr.x, pr.y, pr.a, 9 * U, COL.trackD);
    for (const d of G.friDjur) {
      const hop = clamp(d.t * 6, 0, 1) < 1 ? Math.abs(Math.sin(d.t * 10)) * 14 * U : 0;
      drawDjur(d.kind, d.x, d.y, Math.max(34, H * 0.075), hop);
    }
    drawKotten();
    drawSnöfall();
    drawFri();
    return;
  }
  drawSpel();
}

/* ---------------- pek ---------------- */
function pt(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
cv.addEventListener('pointerdown', (e) => {
  audio();
  const p = pt(e);
  if (G.screen === 'intro') {
    if (Math.hypot(p.x - L.playX, p.y - L.playY) <= L.playR * 1.25) startSpel(true);
    return;
  }
  if (G.screen === 'klar') {
    if (Math.hypot(p.x - L.againX, p.y - L.againY) <= L.playR * 1.1) { startSpel(false); return; }
    if (Math.hypot(p.x - L.friX, p.y - L.friY) <= L.playR * 1.1) {
      G.screen = 'fri'; G.friPrints = []; G.friDjur = [];
      say('Leka i snön!', true);
      return;
    }
    return;
  }
  if (G.screen === 'fri') {
    if (Math.hypot(p.x - L.repX, p.y - L.repY) <= L.repR * 1.5) { startSpel(false); return; }
    if (p.y > L.gy - 10 * U) {
      G.friPrints.push({ x: p.x, y: p.y, a: (Math.random() - 0.5) * 0.8 });
      G.friPrints.push({ x: p.x + 16 * U, y: p.y - 26 * U, a: (Math.random() - 0.5) * 0.8 });
      if (G.friPrints.length > 120) G.friPrints.splice(0, 2);
      sfx.step();
      if (G.friDjur.length < 3) {
        G.friDjur.push({ x: p.x, y: p.y, kind: ['hare', 'rav', 'fagel'][(Math.random() * 3) | 0], t: 0 });
        sfx.dj();
      }
    }
    return;
  }
  if (G.screen !== 'spel') return;
  // upprepa meningen
  if (Math.hypot(p.x - L.repX, p.y - L.repY) <= L.repR * 1.35) {
    say(G.mening, true);
    G.idle = 0;
    return;
  }
  const kind = väljSpår(p.x, p.y);
  if (kind) { gå(kind); G.wave = 0.8; }
}, { passive: true });

/* ---------------- start ---------------- */
window.addEventListener('resize', () => layout());
window.addEventListener('orientationchange', () => setTimeout(layout, 140));

G.games = (() => { try { return parseInt(localStorage.getItem('sparen-klara') || '0', 10) || 0; } catch (e) { return 0; } })();

layout();
G.runda = null;
nyRunda(true);
G.screen = 'intro';

function frame(ts) {
  const now = ts / 1000;
  let dt = G.last ? now - G.last : 0;
  G.last = now;
  dt = Math.min(0.05, Math.max(0, dt));
  if (Math.abs(window.innerWidth - W) > 1 || Math.abs(window.innerHeight - H) > 1) layout();
  try { update(dt); draw(); } catch (err) { (window.__errs = window.__errs || []).push(String(err)); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}

/* ---------------- testkrok ---------------- */
function tryck(x, y) {
  cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: x, clientY: y, pointerId: 1, bubbles: true }));
  cv.dispatchEvent(new PointerEvent('pointerup', { clientX: x, clientY: y, pointerId: 1, bubbles: true }));
}
window.__sp = {
  state: () => ({
    screen: G.screen, n: G.n, stars: G.stars,
    runda: G.runda ? { mark: G.runda.mark, ratt: G.runda.ratt, fel: G.runda.fel, djurR: G.runda.djurR, djurF: G.runda.djurF } : null,
    mening: G.mening, u: G.walk ? +G.walk.u.toFixed(2) : 0,
    errs: window.__errs || [],
    layout: {
      w: W, h: H, gy: Math.round(L.gy), forkX: Math.round(L.forkX), forkY: Math.round(L.forkY),
      startX: Math.round(L.startX), kW: L.kW, repX: Math.round(L.repX), repY: Math.round(L.repY),
      playX: Math.round(L.playX), playY: Math.round(L.playY), playR: Math.round(L.playR)
    }
  }),
  play: () => { startSpel(true); return window.__sp.state(); },
  tapKind: (kind) => {
    const p = G.p[kind];
    if (!p) return { ok: false };
    const q = bez(p, 0.62);
    tryck(q.x, q.y);
    return { ok: true, screen: G.screen, kind: kind, u: G.walk ? G.walk.u : null };
  },
  tapAt: (x, y) => { tryck(x, y); return window.__sp.state(); },
  tapRep: () => tryck(L.repX, L.repY),
  tapPlay: () => tryck(L.playX, L.playY),
  tapAgain: () => tryck(L.againX, L.againY),
  tapFri: () => tryck(L.friX, L.friY),
  step: (ms) => { const n = Math.max(1, Math.round(ms / 16)); for (let i = 0; i < n; i++) update(0.016); return window.__sp.state(); },
  auto: () => {
    const log = [];
    startSpel(true);
    for (let runda = 0; runda < ANTAL; runda++) {
      let guard = 0;
      while (G.screen === 'spel' && guard++ < 3000) update(0.016);
      const s = window.__sp.state();
      log.push({ runda: runda + 1, ratt: s.runda.ratt, mark: s.runda.mark });
      window.__sp.tapKind(G.runda.ratt);
      guard = 0;
      while ((G.screen === 'walk' || G.screen === 'solved') && guard++ < 3000) update(0.016);
    }
    return { log, state: window.__sp.state() };
  },
  layout: () => { layout(); return window.__sp.state().layout; },
  force: (mark, ratt, fel, djurR, djurF) => {
    G.runda = { mark: mark, ratt: ratt, fel: fel, djurR: djurR || 'hare', djurF: djurF || 'rav' };
    G.p = {}; G.p[ratt] = spårKurva(ratt); G.p[fel] = spårKurva(fel);
    G.walk = null; G.screen = 'spel'; G.mening = 'Följ spåret ' + ORD[ratt] + ' ' + MARK[mark].namn + '!';
    return window.__sp.state();
  },
  paths: () => {
    const out = {};
    for (const k in G.p) {
      const p = G.p[k];
      out[k] = [0, 0.25, 0.5, 0.75, 1].map(t => { const q = bez(p, t); return [Math.round(q.x), Math.round(q.y)]; });
    }
    out.sep = (() => {
      const ks = Object.keys(G.p);
      if (ks.length < 2) return null;
      let min = 1e9;
      for (let i = 0; i <= 60; i++) {
        const a = bez(G.p[ks[0]], 0.42 + i / 60 * 0.58);
        for (let j = 0; j <= 60; j++) {
          const b = bez(G.p[ks[1]], 0.42 + j / 60 * 0.58);
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < min) min = d;
        }
      }
      return Math.round(min);
    })();
    return out;
  }
};