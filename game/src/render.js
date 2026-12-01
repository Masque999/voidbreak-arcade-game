// render.js — everything VOIDBREAK draws.
// One job: paint the starfield, the ships, the HUD and the screens, in neon.

import { GAME_W, GAME_H } from './input.js';

const FONT = "'Segoe UI', system-ui, sans-serif";

export function makeStars(count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * GAME_W,
      y: Math.random() * GAME_H,
      z: 0.25 + Math.random() * 0.75,
      r: 0.6 + Math.random() * 1.6,
      tw: Math.random() * Math.PI * 2,
    });
  }
  return stars;
}

export function drawBackground(ctx, stars, time) {
  const g = ctx.createLinearGradient(0, 0, 0, GAME_H);
  g.addColorStop(0, '#070818');
  g.addColorStop(0.55, '#05060f');
  g.addColorStop(1, '#0a0618');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GAME_W, GAME_H);
  // Two dim nebula blobs, fixed so the frame reads the same every run.
  drawNebula(ctx, 190, 150, 260, 'rgba(80, 40, 160, 0.20)');
  drawNebula(ctx, 780, 480, 300, 'rgba(20, 120, 140, 0.16)');
  for (const s of stars) {
    const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * 1.4 + s.tw));
    ctx.globalAlpha = a * s.z;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowBlur = 0;
}

export function drawPlayer(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  glow(ctx, '#37f5ff', 16);
  ctx.fillStyle = '#37f5ff';
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-11, 9);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, -9);
  ctx.closePath();
  ctx.fill();
  noGlow(ctx);
  // Cockpit dot.
  ctx.fillStyle = '#eafcff';
  ctx.beginPath();
  ctx.arc(4, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  // Engine flame while thrusting.
  if (p.thrust > 0.1) {
    const fl = 10 + Math.random() * 8;
    ctx.fillStyle = '#ff9a3d';
    ctx.beginPath();
    ctx.moveTo(-11, 5);
    ctx.lineTo(-11 - fl, 0);
    ctx.lineTo(-11, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  const color = flash ? '#ffffff' : e.def.color;
  glow(ctx, e.def.color, 14);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  const r = e.radius;
  if (e.type === 'drifter') {
    ctx.rotate(e.t * 0.8);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.8, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.8, 0);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'weaver') {
    ctx.rotate(e.t * 1.6);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'splitter') {
    ctx.rotate(e.t * 0.5);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1503';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'stinger') {
    const aiming = e.state === 'aim';
    ctx.rotate(Math.atan2(e.vy, e.vx));
    ctx.beginPath();
    ctx.moveTo(r + 4, 0);
    ctx.lineTo(-r * 0.7, r * 0.75);
    ctx.lineTo(-r * 0.35, 0);
    ctx.lineTo(-r * 0.7, -r * 0.75);
    ctx.closePath();
    ctx.fill();
    if (aiming) {
      ctx.strokeStyle = '#ff3d5e';
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(e.t * 20);
      ctx.beginPath();
      ctx.moveTo(r + 6, 0);
      ctx.lineTo(r + 46, 0);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  } else {
    // mini
    ctx.rotate(e.t * 3);
    ctx.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  }
  noGlow(ctx);
  ctx.restore();
}

export function drawBullet(ctx, b) {
  ctx.save();
  glow(ctx, '#aefcff', 8);
  ctx.fillStyle = '#d8fbff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
}

export function drawOrb(ctx, o, time) {
  ctx.save();
  const pulse = 0.75 + 0.25 * Math.sin(time * 6 + o.x);
  glow(ctx, '#ffd94d', 12);
  ctx.globalAlpha = Math.min(1, o.ttl);
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(o.x, o.y, o.radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6c8';
  ctx.beginPath();
  ctx.arc(o.x, o.y, o.radius * 0.45, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
  ctx.restore();
}

export function drawParticle(ctx, pt) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
  ctx.fillStyle = pt.color;
  ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  ctx.restore();
}

export function drawFloatText(ctx, ft) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = ft.color;
  ctx.fillText(ft.text, ft.x, ft.y);
  ctx.restore();
}

function drawShipIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#37f5ff';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-7, 6);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, -6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The arcade HUD: score across the top, wave at the left, lives at the right.
export function drawHUD(ctx, s) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Wave, top-left.
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b46bff';
  ctx.fillText(`WAVE ${s.wave}`, 18, 12);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#8f8fb0';
  ctx.fillText(s.waveState, 18, 38);
  // Score, top-centre.
  ctx.textAlign = 'center';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(s.score).padStart(6, '0'), GAME_W / 2, 8);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = s.multiplier > 1 ? '#ffd94d' : '#8f8fb0';
  ctx.fillText(s.multiplier > 1 ? `x${s.multiplier} CHAIN` : 'SCORE', GAME_W / 2, 42);
  // Lives, top-right, as ship icons.
  ctx.textAlign = 'right';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = '#8f8fb0';
  ctx.fillText('LIVES', GAME_W - 18, 12);
  for (let i = 0; i < s.lives; i++) {
    drawShipIcon(ctx, GAME_W - 26 - i * 26, 40, 1);
  }
  // Dash cooldown pips, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = '#8f8fb0';
  ctx.fillText('DASH', 18, GAME_H - 24);
  const dashReady = s.player.dashCd <= 0;
  ctx.fillStyle = dashReady ? '#37f5ff' : '#3a3a55';
  ctx.fillRect(64, GAME_H - 22, dashReady ? 46 : 46 * (1 - s.player.dashCd / 1.5), 8);
  // Orbs banked this wave, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText(`SALVAGE ${s.salvaged}`, GAME_W - 18, GAME_H - 24);
  ctx.restore();
}

export function drawWaveBanner(ctx, text, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glow(ctx, '#b46bff', 18);
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, GAME_W / 2, GAME_H / 2 - 60);
  noGlow(ctx);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#c9c9e0';
  ctx.fillText(sub, GAME_W / 2, GAME_H / 2 - 18);
  ctx.restore();
}

export function drawTitle(ctx, s, time) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 1.6) * 6;
  glow(ctx, '#37f5ff', 26);
  ctx.font = `bold 74px ${FONT}`;
  ctx.fillStyle = '#eafcff';
  ctx.fillText('VOIDBREAK', GAME_W / 2, 150 + bob);
  noGlow(ctx);
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('NEON SALVAGE ARCADE', GAME_W / 2, 205 + bob);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#d5d5ea';
  ctx.fillText('WASD / ARROWS — fly      MOUSE — aim      CLICK / SPACE — fire', GAME_W / 2, 300);
  ctx.fillText('SHIFT / RIGHT-CLICK — dash      M — mute      P — pause', GAME_W / 2, 326);
  ctx.fillStyle = '#9d9dbd';
  ctx.fillText('Blast the swarm. Grab the gold salvage before it fades.', GAME_W / 2, 372);
  ctx.fillText('Graze a bullet-close enemy for bonus. Chain kills to raise the multiplier.', GAME_W / 2, 396);
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CLICK OR PRESS ENTER TO START', GAME_W / 2, 470);
  ctx.globalAlpha = 1;
  if (s.best > 0) {
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = '#8f8fb0';
    ctx.fillText(`BEST ${String(s.best).padStart(6, '0')}`, GAME_W / 2, 512);
  }
  ctx.restore();
}

export function drawGameOver(ctx, s) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 5, 13, 0.72)';
  ctx.fillRect(0, 0, GAME_W, GAME_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  glow(ctx, '#ff3d5e', 24);
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillStyle = '#ff5c73';
  ctx.fillText('GAME OVER', GAME_W / 2, 168);
  noGlow(ctx);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#ff9aa8';
  ctx.fillText(s.deathReason, GAME_W / 2, 218);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#c9c9e0';
  ctx.fillText('FINAL SCORE', GAME_W / 2, 292);
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(s.score).padStart(6, '0'), GAME_W / 2, 340);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#c9c9e0';
  ctx.fillText(`WAVE ${s.wave}   ·   SALVAGE ${s.salvaged}   ·   BEST ${String(Math.max(s.best, s.score)).padStart(6, '0')}`, GAME_W / 2, 402);
  const blink = 0.55 + 0.45 * Math.sin(s.time * 4);
  ctx.globalAlpha = blink;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PRESS R OR ENTER — INSTANT RESTART', GAME_W / 2, 472);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 5, 13, 0.6)';
  ctx.fillRect(0, 0, GAME_W, GAME_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', GAME_W / 2, GAME_H / 2 - 10);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = '#c9c9e0';
  ctx.fillText('Press P to resume', GAME_W / 2, GAME_H / 2 + 32);
  ctx.restore();
}
