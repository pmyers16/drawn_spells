// A headless particle simulation of the chemistry (no browser): a burst-like puff at one point.
// Shared by tests/chemistry.js (training checks) and tests/heldout.js (held-out checks).
import { createChemistry, newState, look, CORES } from "../substance.js";

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// mix: [{core, share}], sign ±1. Returns { kinds: {kind: particle-seconds share}, laws: {law: count} }
export function simulate(mix, sign = 1, { dur = 1.6, emitFor = 0.45, rate = 900, seed = 7, world = null, probe = null } = {}) {
  const rnd = mulberry32(seed);
  const parts = [];
  const emit = (kind, x, y, vx, vy, o = {}) => {
    if (parts.length > 5000) return;
    if (kind === "state") parts.push({ x, y, vx, vy, t: 0, life: o.life ?? 0.6 + rnd() * 0.6, st: o.st });
    else parts.push({ x, y, vx, vy, t: 0, life: 0.4, fixed: kind });
  };
  const chem = createChemistry({ emit, rnd });
  chem.resize(800, 800);
  const ox = 400, oy = 400, dt = 1 / 60;
  const kinds = {};
  let total = 0;
  if (world) world(emit, rnd);
  for (let t = 0; t < dur; t += dt) {
    if (t < emitFor) {
      for (let k = 0; k < rate * dt; k++) {
        let r = rnd(), c = mix[0].core;
        for (const m of mix) { if (r < m.share) { c = m.core; break; } r -= m.share; }
        const a = rnd() * Math.PI * 2, sp = 40 + rnd() * 170;
        const st = newState(c, sign);
        parts.push({ x: ox + (rnd() - 0.5) * 20, y: oy + (rnd() - 0.5) * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.6 + rnd() * 0.7, st, toward: sign < 0 ? [ox, oy] : null });
      }
    }
    chem.step(parts, dt);
    if (probe && !probe.done && t >= probe.t) { probe.done = true; probe.result = probe.fn(parts.filter((p) => p.st), { ox, oy, laws: { ...chem.stats.laws }, images: parts.filter((p) => ["image", "ray", "ghost"].includes(p.fixed)).length }); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      const u = p.t / p.life;
      if (u >= 1) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      if (!p.st) { p.x += p.vx * dt; p.y += p.vy * dt; continue; }
      look(p, u);
      kinds[p.kind] = (kinds[p.kind] || 0) + 1; total++;
      if (p.toward) { const dx = p.toward[0] - p.x, dy = p.toward[1] - p.y, d = Math.hypot(dx, dy) || 1; p.vx += ((dx / d) * 120 - p.vx) * 0.1; p.vy += ((dy / d) * 120 - p.vy) * 0.1; }
      p.vy += p.buoy * dt;
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }
  for (const k in kinds) kinds[k] = kinds[k] / total;
  return { kinds, laws: chem.stats.laws };
}

