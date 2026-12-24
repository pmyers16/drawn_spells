// lightning.js — what happens when a place holds more charge than it can bear.
//
// Raised, the sky answers: charge gathers, then one bolt falls exactly where you put it. It doesn't seek. Whatever has moved off isn't hit.
// Lowered, the ground gives its charge back: small bolts leap up all through the place, every other one from whatever stands tallest there.
// Water carries it. A bolt that lands in water reaches three times as far.
import { clamp, hash } from "./law.js"; import { N, HALF } from "./land.js"; import { open } from "./pressure.js"; import { WATER, VOL } from "./flight.js";
const { min, max, abs, sin, cos, PI, floor } = Math, hypot = (a, b) => Math.sqrt(a * a + b * b);
export const BOLT = { r: [2.2, 4.4, 8.5], build: [0.9, 1.1, 1.4], crack: [0.42, 0.6, 0.85], direct: 1.35, every: 3, // raised: how far a bolt reaches, how long it gathers, how much it cracks stone, how much more if it lands on the thing itself, and how often a standing one falls
  leap: 0.45, many: [1, 2, 5], small: 0.09, reach: [2, 2.6, 3.4] }; // lowered: how often, how many at once, how strong next to a bolt from the sky, how far each reaches
export function bolts(world, dt) {
  for (const p of world.patches) { const L = p.laws.lightning; if (!L || p.age <= 0 || p.ending) continue; const amt = 0.5 + 0.5 * min(1.2, abs(L)); if (L > 0 && !p.hummed) { p.hummed = true; world.say({ type: "gather", at: [p.x, p.y, p.z], tier: p.tier }); } if (L > 0) falls(world, p, amt); else leaps(world, p, dt, amt); }
}
// when and where each bolt falls. Chaos raised scatters five; lowered, sets five out evenly. A road is struck along its length.
function plan(p) {
  const t0 = BOLT.build[p.tier] * (p.sudden ? 0.2 : 1), C = p.laws.chaos || 0, five = [0, 1, 2, 3, 4]; if (C) return five.map((i) => { const a = C > 0 ? hash(i, 1, p.seed) * 2 * PI : (i / 5) * 2 * PI + 0.3, q = p.R * (C > 0 ? 0.75 * hash(i, 2, p.seed) : 0.5); return { t: t0 + i * 0.12, x: cos(a) * q, z: sin(a) * q, k: 0.6 }; });
  if (p.long) return five.map((i) => ({ t: t0 + i * 0.12, x: p.seg[0] * (0.1 + 0.2 * i), z: p.seg[1] * (0.1 + 0.2 * i), k: 0.6 })); return [{ t: t0, x: 0, z: 0, k: 1 }];
}
function falls(world, p, amt) {
  const n = p.blown || 0, r = BOLT.r[p.tier] * (p.small || 1); if (p.path) { const T = BOLT.build[0] + n * 0.45; if (p.age >= T && p.age < p.path.T + 0.5) { p.blown = n + 1; strikeAt(world, p.x, p.z, r, amt * 0.5, p.tier); } return; }
  p.bolts ||= plan(p); const L = p.bolts, i = n % L.length, lap = floor(n / L.length); if (lap && p.hold !== Infinity) return; const b = L[i]; p.charge = clamp(1 - (b.t + lap * BOLT.every - p.age) / BOLT.build[p.tier], 0, 1); if (p.age >= b.t + lap * BOLT.every) { p.blown = n + 1; p.charge = 0; strikeAt(world, p.x + b.x, p.z + b.z, r, amt * b.k * (p.small || 1), p.tier); }
}
function leaps(world, p, dt, amt) {
  p.due = (p.due ?? 0.3) - dt; if (p.due > 0) return; p.due += BOLT.leap; p.leapt = (p.leapt || 0) + 1; const tall = world.dummies.filter((b) => !b.gone && !b.inside && !b.relic && p.reach(b.p[0], b.p[2]) < 1).sort((a, b) => b.p[1] + b.h - a.p[1] - a.h);
  for (let i = 0; i < BOLT.many[p.tier]; i++) { const s = p.leapt * 13 + i, b = tall.length && (p.leapt + i) % 2 ? tall[i % tall.length] : null, a = hash(s, 1, p.seed) * 2 * PI, q = 0.92 * Math.sqrt(hash(s, 2, p.seed)), u = p.long ? hash(s, 3, p.seed) : 0; strikeAt(world, b ? b.p[0] : p.x + p.seg[0] * u + cos(a) * q * p.R * p.ax, b ? b.p[2] : p.z + p.seg[1] * u + sin(a) * q * p.R * p.az, BOLT.reach[p.tier], amt * BOLT.small, p.tier, true); }
}
/** One bolt, at one place. Everything standing within r of it takes some; nearest takes all of it. */
export function strikeAt(world, x, z, r, k, tier = 0, up = false) {
  x = clamp(x, -118, 118); z = clamp(z, -118, 118); const { land } = world, into = up ? null : world.patches.find((p) => p.hole && !p.ending && p.hole.R > 0.3 && hypot(p.hole.x - x, p.hole.z - z) < max(r, p.hole.R)), wet = !into && land.depth(x, z) > 0.2, y = into ? into.hole.y : land.top(x, z) + land.depth(x, z), R = wet ? r * 3 : r, share = (d) => (d > R ? 0 : 1 - 0.8 * clamp((d / R - 0.3) / 0.7, 0, 1)); world.say({ type: "bolt", at: [x, y, z], r, k, tier, up, wet, into: !!into }); if (!up) world.quake = min(1, world.quake + 0.35 + 0.2 * tier);
  for (const b of world.dummies) { // a hole hides nothing: a bolt into it finds everything it has swallowed
    const held = into && b.inside === into; if (b.gone || (b.inside && !held) || b.relic) continue; const d = held ? 0 : hypot(b.p[0] - x, b.p[2] - z), square = !up && d < b.r + 0.3, f = share(max(0, d - b.r)) * k; if (f <= 0) continue; if (!held && wet && land.depth(b.p[0], b.p[2]) < 0.1 && hypot(b.p[0] - x, b.p[2] - z) - b.r > r) continue; if (b.refuses && !b.refusing) { b.sparked = world.t; continue; }
    if (b.flesh) { if (f > 0.35) { b.state = "struck"; world.say({ type: "struck", at: [...b.p], who: b, k: f }); b.end(world, 6); if (held) into.hole.bodies = into.hole.bodies.filter((q) => q !== b); } continue; }
    const c = BOLT.crack[tier] * f * (square ? BOLT.direct : 1); b.apart += c; b.jolt = c; world.say({ type: "struck", at: [...b.p], who: b, k: c, direct: square }); if (b.apart >= 1) { b.state = "apart"; world.say({ type: "apart", at: [...b.p], who: b }); b.end(world, 14); }
    if (b.gone && held) into.hole.bodies = into.hole.bodies.filter((q) => q !== b);
  }
  { const c = world.caster, d = hypot(c.p[0] - x, c.p[2] - z), f = share(d) * k; if (f > 0.1 && c.p[1] < y + 6) { const q = d || 1; c.p[1] += 0.3; c.v = [((c.p[0] - x) / q) * 9 * f, 4 * f + 1, ((c.p[2] - z) / q) * 9 * f]; } } // she isn't spared, but it only throws her
  if (up) return; if (into) return; burstOpen(world, x, z, r, k, tier, wet); for (const T of world.trees) if (!T.on && T.g > 0.05 && hypot(T.x - x, T.z - z) < r) { T.g = 0; world.say({ type: "wither", at: [T.x, land.top(T.x, T.z), T.z] }); }
  for (let j = floor(z - r + HALF); j <= z + r + HALF; j++) for (let i = floor(x - r + HALF); i <= x + r + HALF; i++) if (i >= 0 && j >= 0 && i < N && j < N && hypot(i - HALF + 0.5 - x, j - HALF + 0.5 - z) < r * 0.8) land.life[i + j * N] = 0;
}
// the ground is blown open where it lands; water is thrown up instead
function burstOpen(world, x, z, r, k, tier, wet) {
  const { land, air } = world; if (!wet) return open(world, x, z, r * 0.8, [0.7, 1.3, 2.6][tier] * k, [12, 18, 27][tier]);
  let n = [60, 180, 500][tier]; for (let i = 0; i < n * 3 && n > 0; i++) { const a = hash(i, 1, 51) * 2 * PI, q = r * Math.sqrt(hash(i, 2, 51)), X = x + cos(a) * q, Z = z + sin(a) * q, c = land.cell(X, Z); if (land.water[c] < VOL * 1.2) continue; const v = [11, 16, 24][tier] * (0.4 + 0.8 * hash(i, 3, 51)); if (!air.add(WATER, X, land.top(X, Z) + land.water[c] + 0.3, Z, cos(a) * v * 0.3, v, sin(a) * v * 0.3)) break; land.water[c] -= VOL; n--; } land.rough = 3;
}
