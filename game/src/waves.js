// waves.js — the spawn director for VOIDBREAK.
// One job: decide what each wave throws at the player, and drip it in.

// A wave is a list of {type, count, gap} groups. The director releases one
// pack per tick: a cluster of enemies at one edge point, so a wave arrives
// as a visible swarm instead of a trickle. Pack size grows with the wave.
export function compositionForWave(wave) {
  const groups = [];
  const drifters = 4 + wave * 2;
  groups.push({ type: 'drifter', count: drifters, gap: 0.7 });
  if (wave >= 2) groups.push({ type: 'weaver', count: 2 + wave, gap: 0.9 });
  if (wave >= 3) groups.push({ type: 'splitter', count: Math.min(2 + Math.floor(wave / 2), 6), gap: 1.3 });
  if (wave >= 4) groups.push({ type: 'stinger', count: Math.min(wave - 1, 7), gap: 1.0 });
  if (wave >= 6) groups.push({ type: 'drifter', count: wave, gap: 0.5 });
  return groups;
}

function packSize(wave) {
  return 1 + Math.min(Math.floor(wave / 3), 2);
}

export class WaveDirector {
  constructor() {
    this.queue = [];
    this.timer = 0;
    this.active = false;
    this.betweenWaves = 0;
  }

  startWave(wave) {
    this.wave = wave;
    this.queue = [];
    for (const g of compositionForWave(wave)) {
      for (let i = 0; i < g.count; i++) this.queue.push({ type: g.type, gap: g.gap });
    }
    this.timer = 0.4;
    this.active = true;
  }

  // Returns an array of spawns {type, x, y} when a pack is due, else null.
  // A pack clusters around one random edge point, never within 180px of
  // the player.
  update(dt, player) {
    if (!this.active || this.queue.length === 0) return null;
    this.timer -= dt;
    if (this.timer > 0) return null;
    const next = this.queue.shift();
    this.timer = next.gap;
    let bx = 0;
    let by = 0;
    for (let tries = 0; tries < 12; tries++) {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) { bx = 40 + Math.random() * 880; by = 40; }
      if (edge === 1) { bx = 40 + Math.random() * 880; by = 600; }
      if (edge === 2) { bx = 40; by = 40 + Math.random() * 560; }
      if (edge === 3) { bx = 920; by = 40 + Math.random() * 560; }
      const d = Math.hypot(bx - player.x, by - player.y);
      if (d > 180) break;
    }
    const pack = packSize(this.wave);
    const out = [];
    for (let i = 0; i < pack; i++) {
      out.push({
        type: next.type,
        x: Math.min(930, Math.max(30, bx + (Math.random() - 0.5) * 120)),
        y: Math.min(610, Math.max(30, by + (Math.random() - 0.5) * 120)),
      });
    }
    // A pack consumes only one queue slot; the rest of the pack is extra.
    return out;
  }

  get done() {
    return this.queue.length === 0;
  }
}
