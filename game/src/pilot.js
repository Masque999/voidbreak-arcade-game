// pilot.js — the attract-mode autopilot for VOIDBREAK.
// One job: play the game badly-but-watchably so the title screen is alive,
// and drive demo runs (?pilot=1). Never used for scoring: it only writes
// into the same virtual input the human devices write into.

import { GAME_W, GAME_H } from './input.js';

export function pilotInput(state) {
  const p = state.player;
  const out = { x: 0, y: 0, aimX: p.x, aimY: p.y - 100, firing: false, dash: false };

  // Find the nearest threat and the nearest orb.
  let threat = null;
  let threatD = Infinity;
  for (const e of state.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d < threatD) { threatD = d; threat = e; }
  }
  let orb = null;
  let orbD = Infinity;
  for (const o of state.orbs) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < orbD) { orbD = d; orb = o; }
  }

  if (threat) {
    out.aimX = threat.x;
    out.aimY = threat.y;
    out.firing = true;
    // Flee when something gets close; drift toward the centre otherwise.
    if (threatD < 130) {
      const dx = p.x - threat.x;
      const dy = p.y - threat.y;
      const d = Math.hypot(dx, dy) || 1;
      out.x = dx / d;
      out.y = dy / d;
      if (threatD < 70 && state.player.dashCd <= 0) out.dash = true;
    } else if (orb && orbD < 160) {
      const dx = orb.x - p.x;
      const dy = orb.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      out.x = dx / d;
      out.y = dy / d;
    } else {
      const dx = GAME_W / 2 - p.x;
      const dy = GAME_H / 2 - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > 120) { out.x = dx / d; out.y = dy / d; }
    }
  } else if (orb) {
    const dx = orb.x - p.x;
    const dy = orb.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    out.x = dx / d;
    out.y = dy / d;
  } else {
    // Idle patrol: slow circle around the centre.
    const t = state.time * 0.35;
    const tx = GAME_W / 2 + Math.cos(t) * 220;
    const ty = GAME_H / 2 + Math.sin(t) * 130;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 24) { out.x = dx / d; out.y = dy / d; }
    out.aimX = p.x + Math.cos(t * 2) * 200;
    out.aimY = p.y + Math.sin(t * 2) * 200;
    out.firing = false;
  }
  return out;
}
