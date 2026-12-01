// main.js — VOIDBREAK entrypoint: game loop, state machine, scoring, collisions.
// One job: own the frame — read input, step the world, hand it to render.js.

import { Input, GAME_W, GAME_H } from './input.js';
import { SoundBank } from './audio.js';
import {
  makePlayer,
  makeBullet,
  makeEnemy,
  makeOrb,
  makeParticle,
  makeFloatText,
  updateEnemy,
  clampToArena,
  dist2,
} from './entities.js';
import { WaveDirector } from './waves.js';
import { pilotInput } from './pilot.js';
import {
  makeStars,
  drawBackground,
  drawPlayer,
  drawEnemy,
  drawBullet,
  drawOrb,
  drawParticle,
  drawFloatText,
  drawHUD,
  drawWaveBanner,
  drawTitle,
  drawGameOver,
  drawPaused,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();
const director = new WaveDirector();
const stars = makeStars(130);

const BEST_KEY = 'voidbreak-best';
const params = new URLSearchParams(location.search);
const demoPilot = params.get('pilot') === '1';

function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch (_e) {
    return 0;
  }
}

function saveBest(v) {
  try {
    localStorage.setItem(BEST_KEY, String(v));
  } catch (_e) { /* best score is best-effort */ }
}

// The whole game state in one object, so the HUD and the debug handle read it.
const state = {
  mode: 'title', // 'title' | 'playing' | 'gameover'
  paused: false,
  time: 0,
  score: 0,
  best: loadBest(),
  lives: 3,
  wave: 1,
  multiplier: 1,
  chain: 0,
  salvaged: 0,
  waveState: 'READY',
  deathReason: '',
  shake: 0,
  banner: '',
  bannerSub: '',
  bannerT: 0,
  player: makePlayer(),
  bullets: [],
  enemies: [],
  orbs: [],
  particles: [],
  floats: [],
};

// Test/debug handle: the screenshot driver reads mode/score/wave through it.
// It never writes game state, and the game never reads it back.
window.__voidbreak = {
  get mode() { return state.mode; },
  get score() { return state.score; },
  get wave() { return state.wave; },
  get lives() { return state.lives; },
  get enemies() { return state.enemies.length; },
  start() { startGame(); },
};

function fitCanvas() {
  const scale = Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H);
  canvas.style.width = `${Math.floor(GAME_W * scale)}px`;
  canvas.style.height = `${Math.floor(GAME_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function resetWorld() {
  state.score = 0;
  state.lives = 3;
  state.wave = 1;
  state.multiplier = 1;
  state.chain = 0;
  state.salvaged = 0;
  state.waveState = 'READY';
  state.deathReason = '';
  state.shake = 0;
  state.player = makePlayer();
  state.bullets = [];
  state.enemies = [];
  state.orbs = [];
  state.particles = [];
  state.floats = [];
}

function startGame() {
  resetWorld();
  state.mode = 'playing';
  state.paused = false;
  state.banner = 'WAVE 1';
  state.bannerSub = 'Blast the drifters — grab the gold';
  state.bannerT = 2.2;
  director.startWave(1);
  sound.unlock();
  sound.start();
}

function startWave(n) {
  state.wave = n;
  state.waveState = `WAVE ${n} INCOMING`;
  state.banner = `WAVE ${n}`;
  state.bannerSub = n === 2 ? 'Weavers ride a sine — lead your shots'
    : n === 3 ? 'Splitters break apart — mind the minis'
    : n === 4 ? 'Stingers telegraph, then dive'
    : 'The swarm gets thicker';
  state.bannerT = 2.2;
  director.startWave(n);
  sound.waveClear();
}

function addScore(base, x, y, label) {
  const gained = base * state.multiplier;
  state.score += gained;
  state.floats.push(makeFloatText(x, y, `+${gained}${label ? ' ' + label : ''}`, '#ffffff'));
}

function burst(x, y, color, count, speed) {
  state.particles.push(...makeParticle(x, y, color, count, speed));
}

function killEnemy(e, index) {
  const def = e.def;
  addScore(def.score, e.x, e.y - 14, '');
  state.chain += 1;
  state.multiplier = 1 + Math.min(Math.floor(state.chain / 5), 8);
  burst(e.x, e.y, def.color, def.radius >= 20 ? 26 : 16, 260);
  sound.boom(def.radius >= 20);
  // Splitters burst into two minis.
  if (e.type === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const m = makeEnemy('mini', e.x + (i === 0 ? -14 : 14), e.y);
      m.vx = (i === 0 ? -1 : 1) * 90;
      state.enemies.push(m);
    }
  }
  // Most kills drop one salvage orb; splitters always drop two.
  const drops = e.type === 'splitter' ? 2 : 1;
  for (let i = 0; i < drops; i++) {
    state.orbs.push(makeOrb(e.x, e.y, 50));
  }
  state.enemies.splice(index, 1);
}

function hurtPlayer(cause) {
  const p = state.player;
  if (p.invuln > 0 || state.mode !== 'playing') return;
  state.lives -= 1;
  state.chain = 0;
  state.multiplier = 1;
  state.shake = 14;
  burst(p.x, p.y, '#37f5ff', 30, 320);
  sound.hurt();
  if (state.lives <= 0) {
    state.deathReason = cause;
    state.mode = 'gameover';
    if (state.score > state.best) {
      state.best = state.score;
      saveBest(state.best);
    }
    burst(p.x, p.y, '#ff3d5e', 46, 380);
    sound.gameOver();
  } else {
    p.invuln = 2.2;
    p.x = GAME_W / 2;
    p.y = GAME_H - 110;
    p.vx = 0;
    p.vy = 0;
    state.floats.push(makeFloatText(p.x, p.y - 30, cause, '#ff9aa8'));
  }
}

function stepPlayer(dt, virt) {
  const p = state.player;
  const move = virt || input.moveAxis();
  const accel = 2300;
  const maxSpeed = 330;
  p.vx += move.x * accel * dt;
  p.vy += move.y * accel * dt;
  // Drag, so the ship stops crisply when the stick is released.
  const drag = Math.pow(0.0015, dt);
  p.vx *= drag;
  p.vy *= drag;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > maxSpeed) {
    p.vx = (p.vx / sp) * maxSpeed;
    p.vy = (p.vy / sp) * maxSpeed;
  }
  // Dash: a short burst with a 1.5 s cooldown.
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.dashTime > 0) p.dashTime -= dt;
  const wantDash = virt ? virt.dash : input.dashHeld();
  if (wantDash && p.dashCd <= 0 && sp > 40) {
    p.dashCd = 1.5;
    p.dashTime = 0.16;
    p.invuln = Math.max(p.invuln, 0.2);
    sound.dash();
  }
  if (p.dashTime > 0) {
    p.vx *= 1 + 2.4 * dt * 8;
    p.vy *= 1 + 2.4 * dt * 8;
    const sp2 = Math.hypot(p.vx, p.vy);
    const cap = 720;
    if (sp2 > cap) {
      p.vx = (p.vx / sp2) * cap;
      p.vy = (p.vy / sp2) * cap;
    }
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToArena(p, 16);
  p.thrust = Math.min(1, sp / maxSpeed);
  // Aim at the mouse, or at the pilot's target.
  const aimX = virt ? virt.aimX : input.mouse.x;
  const aimY = virt ? virt.aimY : input.mouse.y;
  p.angle = Math.atan2(aimY - p.y, aimX - p.x);
  if (p.fireCd > 0) p.fireCd -= dt;
  if (p.invuln > 0) p.invuln -= dt;
  const firing = virt ? virt.firing : input.firing();
  if (firing && p.fireCd <= 0) {
    p.fireCd = 0.14;
    const bx = p.x + Math.cos(p.angle) * 18;
    const by = p.y + Math.sin(p.angle) * 18;
    state.bullets.push(makeBullet(bx, by, p.angle));
    sound.shoot();
  }
}

function stepBullets(dt) {
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < -20 || b.x > GAME_W + 20 || b.y < -20 || b.y > GAME_H + 20) {
      state.bullets.splice(i, 1);
    }
  }
}

function stepEnemies(dt) {
  const p = state.player;
  for (const e of state.enemies) updateEnemy(e, p, dt);
  // Bullets vs enemies.
  for (let i = state.bullets.length - 1; i >= 0; i--) {
    const b = state.bullets[i];
    let hit = false;
    for (let j = state.enemies.length - 1; j >= 0; j--) {
      const e = state.enemies[j];
      const rr = e.radius + b.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        e.hp -= 1;
        e.flash = 0.09;
        burst(b.x, b.y, '#ffffff', 4, 140);
        state.bullets.splice(i, 1);
        hit = true;
        if (e.hp <= 0) killEnemy(e, j);
        break;
      }
    }
    if (hit) continue;
  }
  // Enemies vs player, plus the graze bonus for a close call.
  // Title mode runs an attract demo: contact never hurts there.
  if (state.mode === 'playing' && p.invuln <= 0) {
    for (const e of state.enemies) {
      const rr = e.radius + p.radius - 2;
      if (dist2(e.x, e.y, p.x, p.y) < rr * rr) {
        hurtPlayer(`SLAMMED BY A ${e.def.name}`);
        break;
      }
      const grazeR = e.radius + p.radius + 26;
      if (!e.grazed && dist2(e.x, e.y, p.x, p.y) < grazeR * grazeR) {
        e.grazed = true;
        addScore(25, p.x, p.y - 24, 'GRAZE');
        sound.graze();
      }
    }
  }
  // Wave cleared when the queue is empty and the arena is empty.
  if (director.done && state.enemies.length === 0 && state.mode === 'playing') {
    const bonus = 250 * state.wave;
    state.score += bonus;
    state.floats.push(makeFloatText(GAME_W / 2, GAME_H / 2 + 30, `WAVE BONUS +${bonus}`, '#ffd94d'));
    startWave(state.wave + 1);
  }
}

function stepOrbs(dt) {
  const p = state.player;
  for (let i = state.orbs.length - 1; i >= 0; i--) {
    const o = state.orbs[i];
    o.ttl -= dt;
    // Orbs drift toward the player when close, so collecting feels magnetic.
    const d = Math.hypot(p.x - o.x, p.y - o.y);
    if (d < 110) {
      const pull = 260 * (1 - d / 110);
      o.vx += ((p.x - o.x) / (d || 1)) * pull * dt;
      o.vy += ((p.y - o.y) / (d || 1)) * pull * dt;
    }
    o.vx *= Math.pow(0.4, dt);
    o.vy *= Math.pow(0.4, dt);
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    if (o.ttl <= 0) {
      state.orbs.splice(i, 1);
      continue;
    }
    const rr = o.radius + p.radius + 4;
    if (dist2(o.x, o.y, p.x, p.y) < rr * rr) {
      state.salvaged += 1;
      addScore(o.value, o.x, o.y - 10, 'SALVAGE');
      burst(o.x, o.y, '#ffd94d', 8, 160);
      sound.pickup(state.chain);
      state.orbs.splice(i, 1);
    }
  }
}

function stepParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= Math.pow(0.2, dt);
    pt.vy *= Math.pow(0.2, dt);
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    const ft = state.floats[i];
    ft.life -= dt;
    ft.y -= 26 * dt;
    if (ft.life <= 0) state.floats.splice(i, 1);
  }
}

function stepTitle(dt) {
  // Attract mode: the pilot flies the ship behind the title.
  const virt = pilotInput(state);
  stepPlayer(dt, virt);
  stepBullets(dt);
  const spawns = director.update(dt, state.player);
  if (spawns) for (const s of spawns) state.enemies.push(makeEnemy(s.type, s.x, s.y));
  stepEnemies(dt);
  stepOrbs(dt);
  stepParticles(dt);
  // Title mode never ends the game: the pilot has infinite lives here.
  if (state.mode !== 'title') return;
  state.lives = 3;
  if (state.player.invuln <= 0) {
    // Keep the demo ship alive by clearing contact instead of dying.
    for (const e of state.enemies) {
      const rr = e.radius + state.player.radius;
      if (dist2(e.x, e.y, state.player.x, state.player.y) < rr * rr) {
        e.x = 40 + Math.random() * 880;
        e.y = 40;
        e.vx = 0;
        e.vy = 0;
      }
    }
  }
  // Keep the demo stocked: restart the wave when it clears.
  if (director.done && state.enemies.length === 0) {
    director.startWave(1 + Math.floor(Math.random() * 3));
  }
}

function update(dt) {
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - 30 * dt);
  if (input.wasPressed('KeyM')) sound.toggleMute();
  if (state.mode === 'title') {
    if (director.queue.length === 0 && state.enemies.length === 0) director.startWave(1);
    stepTitle(dt);
    if (input.wasPressed('Enter') || input.wasMousePressed() || input.wasPressed('Space')) {
      sound.unlock();
      startGame();
    }
    return;
  }
  if (state.mode === 'gameover') {
    stepParticles(dt);
    if (input.wasPressed('KeyR') || input.wasPressed('Enter') || input.wasMousePressed()) {
      sound.unlock();
      startGame();
    }
    return;
  }
  // playing
  if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
    state.paused = !state.paused;
  }
  if (state.paused) return;
  const virt = demoPilot ? pilotInput(state) : null;
  stepPlayer(dt, virt);
  stepBullets(dt);
  const spawns = director.update(dt, state.player);
  if (spawns) for (const s of spawns) state.enemies.push(makeEnemy(s.type, s.x, s.y));
  stepEnemies(dt);
  stepOrbs(dt);
  stepParticles(dt);
  state.waveState = director.done
    ? (state.enemies.length > 0 ? `CLEAR THE FIELD — ${state.enemies.length} LEFT` : 'READY')
    : `HOSTILES INBOUND — WAVE ${state.wave}`;
  if (document.hidden) state.paused = true;
}

function render() {
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackground(ctx, stars, state.time);
  for (const o of state.orbs) drawOrb(ctx, o, state.time);
  for (const e of state.enemies) drawEnemy(ctx, e);
  for (const b of state.bullets) drawBullet(ctx, b);
  if (state.mode !== 'gameover') drawPlayer(ctx, state.player, state.time);
  for (const pt of state.particles) drawParticle(ctx, pt);
  for (const ft of state.floats) drawFloatText(ctx, ft);
  if (state.mode === 'title') {
    drawTitle(ctx, state, state.time);
  } else {
    drawHUD(ctx, state);
    if (state.bannerT > 0 && state.mode === 'playing') {
      drawWaveBanner(ctx, state.banner, state.bannerSub);
    }
    if (state.mode === 'gameover') drawGameOver(ctx, state);
    if (state.paused) drawPaused(ctx);
  }
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  input.consumeFrame();
  requestAnimationFrame(frame);
}

// Title screen opens on a live demo wave, so the first paint already plays.
director.startWave(1);
requestAnimationFrame(frame);
