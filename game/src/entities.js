// entities.js — every moving thing in VOIDBREAK and how it behaves.
// One job: plain data + update rules for player, shots, enemies, orbs and sparks.

import { GAME_W, GAME_H } from './input.js';

export const ENEMY_DEFS = {
  drifter:  { hp: 1, speed: 80,  radius: 15, score: 100, color: '#ff3df0', name: 'DRIFTER' },
  weaver:   { hp: 1, speed: 102, radius: 13, score: 150, color: '#b46bff', name: 'WEAVER' },
  splitter: { hp: 3, speed: 56,  radius: 20, score: 200, color: '#ff9a3d', name: 'SPLITTER' },
  stinger:  { hp: 1, speed: 150, radius: 11, score: 200, color: '#ff3d5e', name: 'STINGER' },
  mini:     { hp: 1, speed: 132, radius: 8,  score: 50,  color: '#ffe14d', name: 'MINI' },
};

export function makePlayer() {
  return {
    x: GAME_W / 2,
    y: GAME_H - 110,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: 12,
    fireCd: 0,
    dashCd: 0,
    dashTime: 0,
    invuln: 0,
    thrust: 0,
  };
}

export function makeBullet(x, y, angle) {
  const speed = 640;
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life: 0.9,
    radius: 3,
  };
}

export function makeEnemy(type, x, y) {
  const def = ENEMY_DEFS[type];
  return {
    type,
    def,
    x, y,
    vx: 0,
    vy: 0,
    hp: def.hp,
    radius: def.radius,
    t: Math.random() * Math.PI * 2,
    state: 'chase',
    stateT: 0,
    grazed: false,
    flash: 0,
    seed: Math.random() * 1000,
  };
}

export function makeOrb(x, y, value) {
  const a = Math.random() * Math.PI * 2;
  return {
    x, y,
    vx: Math.cos(a) * 40,
    vy: Math.sin(a) * 40,
    ttl: 4,
    value,
    radius: 8,
  };
}

export function makeParticle(x, y, color, count, speed) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    out.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
  return out;
}

export function makeFloatText(x, y, text, color) {
  return { x, y, text, color, life: 0.9, maxLife: 0.9 };
}

export function clampToArena(e, margin) {
  if (e.x < margin) e.x = margin;
  if (e.x > GAME_W - margin) e.x = GAME_W - margin;
  if (e.y < margin) e.y = margin;
  if (e.y > GAME_H - margin) e.y = GAME_H - margin;
}

function steerToward(e, tx, ty, accel, dt, maxSpeed) {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy) || 1;
  e.vx += (dx / d) * accel * dt;
  e.vy += (dy / d) * accel * dt;
  const sp = Math.hypot(e.vx, e.vy);
  if (sp > maxSpeed) {
    e.vx = (e.vx / sp) * maxSpeed;
    e.vy = (e.vy / sp) * maxSpeed;
  }
}

// One enemy step. Returns 'split' when a splitter should burst into minis
// (handled by the caller, which owns the enemy list).
export function updateEnemy(e, player, dt) {
  e.t += dt;
  e.stateT += dt;
  if (e.flash > 0) e.flash -= dt;
  const def = e.def;
  if (e.type === 'drifter') {
    steerToward(e, player.x, player.y, 130, dt, def.speed);
  } else if (e.type === 'weaver') {
    steerToward(e, player.x, player.y, 90, dt, def.speed);
    const px = -e.vy;
    const py = e.vx;
    const pl = Math.hypot(px, py) || 1;
    const sway = Math.sin(e.t * 3.2) * 70;
    e.vx += (px / pl) * sway * dt;
    e.vy += (py / pl) * sway * dt;
  } else if (e.type === 'splitter') {
    steerToward(e, player.x, player.y, 70, dt, def.speed);
  } else if (e.type === 'mini') {
    steerToward(e, player.x, player.y, 200, dt, def.speed);
  } else if (e.type === 'stinger') {
    if (e.state === 'chase') {
      steerToward(e, player.x, player.y, 110, dt, 90);
      if (e.stateT > 1.1) {
        e.state = 'aim';
        e.stateT = 0;
        const dx = player.x - e.x;
        const dy = player.y - e.y;
        const d = Math.hypot(dx, dy) || 1;
        e.vx = (dx / d) * def.speed * 1.5;
        e.vy = (dy / d) * def.speed * 1.5;
      }
    } else if (e.state === 'aim') {
      if (e.stateT > 0.45) {
        e.state = 'dive';
        e.stateT = 0;
      }
    } else {
      // dive: locked velocity, then recover back to chase
      if (e.stateT > 0.9) {
        e.state = 'chase';
        e.stateT = 0;
      }
    }
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Enemies bounce softly off the arena walls instead of leaving.
  if (e.x < e.radius || e.x > GAME_W - e.radius) e.vx *= -0.7;
  if (e.y < e.radius || e.y > GAME_H - e.radius) e.vy *= -0.7;
  clampToArena(e, e.radius);
}

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}
