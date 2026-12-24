// tear.js — a hole cut in time. On the other side of it is this same valley, in another age.
//
// Before: the great ring is whole, the lake is a sea, and the sea pours through. What falls in has been here ever
// since, so it stands where it fell, worn to a statue. A law cast through the tear was cast ages ago: all that's
// left is what ages leave, and it was always there.
// After: nothing lives, and there's no air, so everything near is drawn in. It isn't gone. It has only skipped the
// time between, and comes out again when the valley gets there.
import { TEAR, STONE, CHAOS, clamp, smooth, hash, hexAt } from "./law.js"; import { N, HALF, noise, ridge } from "./land.js"; import { WATER, VOL, MOST } from "./flight.js"; import { Shard } from "./bodies.js";
const { min, max, abs, sin, cos, PI, sqrt, floor, round } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c), STEP = 1 / 30;
// is this inside an open tear?
export function tearAt(world, x, y, z, r = 0) { for (const p of world.patches) { const T = p.tear; if (!T || p.ending || p.w < 0.25 || y < T.y - 3 || y > T.y + T.tall) continue; if (hypot(x - T.x, z - T.z) < max(0.8, T.wide * 0.34 * T.open) + r * 0.5) return p; } return null; }
export function take(world, p, b) {
  const T = p.tear; if (T.past) { if (b.kind) { b.relic = true; b.state = "ancient"; b.v = [0, 0, 0]; b.sunk = b.h * (0.10 + 0.22 * hash(b.id, 51)); const a = hash(b.id, 52) * 2 * PI, l = 0.12 + 0.22 * hash(b.id, 53); b.tip = [cos(a) * l, 1, sin(a) * l]; b.p[1] = world.standing(b.p[0], b.p[2]) - b.sunk; b.o = [...b.p]; world.say({ type: "ancient", at: [...b.p], who: b }); } else { b.gone = true; world.land.heap(b.p[0], b.p[2], b.r * 1.5, b.vol); } return; }
  T.late.push({ b, due: world.t + TEAR.ahead[p.tier], v: [...b.v], y: b.p[1] }); b.inside = p; if (b.kind) { b.state = "away"; world.say({ type: "away", at: [...b.p], who: b }); } else world.say({ type: "gulp", at: [...b.p] });
}
// a parcel goes ahead
export function ahead(world, p, kind) { const T = p.tear, k = round((world.t + TEAR.ahead[p.tier]) / STEP), q = T.water.get(k) || [0, 0, 0, 0]; q[kind]++; T.water.set(k, q); T.wet++; }
export function tears(world, dt) {
  const { land, air } = world; for (const p of world.patches) { const T = p.tear; if (!T) continue; if (p.path || p.follow) T.y += (land.top(T.x, T.z) - T.y) * min(1, dt * 4); const wide = T.wide * 0.36;
    if (T.past) { // the sea
      if (p.w > 0.3 && T.sea > 0 && !p.ending) { T.owed = (T.owed || 0) + (TEAR.sea[p.tier] / (min(12, p.hold === Infinity ? 12 : p.hold) * 0.85)) * p.w * dt; const s0 = floor(world.t * 30) * 53; while (T.owed >= 1 && T.sea > 0) { T.owed--; T.sea--; if (air.n > MOST - 800) continue; const s = s0 + T.sea, a = hash(s, 1, p.id) * 2 * PI, h = hash(s, 2, p.id) ** 1.6 * T.tall * 0.20, r = wide * T.open * (0.5 + 0.5 * hash(s, 3, p.id)), v = (5 + 12 * hash(s, 4, p.id)) * (0.7 + 0.2 * p.tier); air.add(WATER, T.x + cos(a) * r, T.y + 0.8 + h, T.z + sin(a) * r, cos(a) * v, 0.5 - 2 * hash(s, 5, p.id), sin(a) * v); } }
      if (p.old && p.w > 0.2) mark(world, p, dt); continue; }
    // After: what stands at its foot goes in, and what went in comes out
    if (!p.ending && p.w > 0.3) { let n = 0; for (let j = floor(T.z - wide + HALF); j <= T.z + wide + HALF; j++) for (let i = floor(T.x - wide + HALF); i <= T.x + wide + HALF; i++) { if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue; const c = i + j * N; if (hypot(i - HALF + 0.5 - T.x, j - HALF + 0.5 - T.z) > max(1, wide * T.open)) continue; const g = min(land.water[c], dt * 30); land.water[c] -= g; n += g; } T.sip = (T.sip || 0) + n; while (T.sip >= VOL) { T.sip -= VOL; ahead(world, p, WATER); } }
    const now = round(world.t / STEP), q = T.water.get(now); if (q) { for (let kind = 0; kind < 4; kind++) for (let i = 0; i < q[kind]; i++) { const s = now * 31 + i + kind * 7919, a = hash(s, 1, 3) * 2 * PI, v = 5 + 6 * hash(s, 2, 3); if (!air.add(kind, T.x + cos(a) * wide * 0.7, T.y + 1 + hash(s, 3, 3) * T.tall * 0.4, T.z + sin(a) * wide * 0.7, cos(a) * v, 1, sin(a) * v)) land.water[land.cell(T.x, T.z)] += kind === WATER ? VOL : 0; } T.water.delete(now); T.wet -= q[0] + q[1] + q[2] + q[3]; T.flash = 1; }
    for (let i = T.late.length - 1; i >= 0; i--) { const L = T.late[i]; if (world.t < L.due) continue; T.late.splice(i, 1); T.flash = 1; const b = L.b, l = hypot(L.v[0], L.v[2]), a = l > 0.5 ? Math.atan2(L.v[2], L.v[0]) : hash(b.id, 54) * 2 * PI, r = max(0.9, wide * 0.6) + (b.r || 1), v = max(l, 2.5); b.inside = null; b.p = [T.x + cos(a) * r, max(L.y, world.standing(T.x + cos(a) * r, T.z + sin(a) * r)) + 0.1, T.z + sin(a) * r]; b.o = [...b.p]; b.v = [cos(a) * v, max(L.v[1], 1.5), sin(a) * v]; b.immune = world.t + 2.5; if (b.kind) { b.state = "thrown"; world.say({ type: "returned", at: [...b.p], who: b }); } else { b.age = 1; world.shards.push(b); } }
    if (p.ending && T.sip) { land.water[land.cell(T.x, T.z)] += T.sip; T.sip = 0; }
  }
}
// ---------------------------------------------------------------- what ages leave of a law
// Each gives a change in height from how far out it is; some leave more than that. Then weather, grass and trees.
const OLD = {
  lightning: (a, p, q, x, z) => { if (a > 0) return q < 0.22 ? -2.6 * (1 - (q / 0.22) ** 2) : 0; const c = 4.2, i = Math.round(x / c), j = Math.round(z / c), d = hypot(x - i * c, z - j * c) / 1.6; return hash(i, j, p.seed) < 0.45 && d < 1 ? -0.9 * (1 - d * d) : 0; }, // struck again and again for ages: a pit, or a field of small ones
  stone: (a, p, q, x, z) => (a > 0 ? STONE.up[p.tier] * a * 0.72 * (1 - q) ** 1.02 * (0.62 + 0.62 * ridge(x / (p.R * 0.5) + 7, z / (p.R * 0.5), 3, 91)) : -STONE.down[p.tier] * -a * 0.72 * (q < 0.86 ? (1 - (q / 0.86) ** 2) * (0.9 + 0.2 * noise(x / 6, z / 6, 92)) : -0.05 * sin(((q - 0.86) / 0.14) * PI))),
  gravity: (a, p, q, x, z) => (a > 0 ? -0.075 * p.R * (1 - smooth(0.7, 1, q)) : (noise(x / 7, z / 7, 93) - 0.62) * 0.05 * p.R * (1 - smooth(0.7, 1, q))),
  life: () => 0,
  void: (a, p, q) => (a > 0 ? (q > 0.7 ? 0.10 * p.R * sin(((q - 0.7) / 0.3) * PI) : -0.035 * p.R) : q < 0.42 ? -0.42 * p.R * (1 - (q / 0.42) ** 6) : 0),
  pressure: (a, p, q, x, z) => (a > 0 ? STONE.up[p.tier] * a * 0.62 * ((1 - q) ** 1.1 * (0.8 + 0.4 * ridge(x / 14, z / 14, 3, 94)) - 0.62 * Math.exp(-((q / 0.24) ** 4))) : -0.10 * p.R * (1 - q * q) * (0.8 + 0.4 * noise(x / 5, z / 5, 95))),
  chaos: (a, p, q, x, z, land) => { if (a > 0) { const K = p.pieceAt2(x, z); return (hash(K[0], K[1], p.seed + 6) - 0.45) * 2 * CHAOS.jump[p.tier] * (1 - smooth(0.85, 1, q)); } const o = [0, 0, 0, 0], s = CHAOS.step[p.tier]; hexAt(x, z, s, o); const y = land.top(o[0], o[1]), h = land.top(x, z), st = s * 0.42; return q > 0.8 ? 0 : (round(y / st) + (hash(o[2], o[3], 77) - 0.35) * 1.3) * st - h; },
};
function mark(world, p, dt) {
  const { land } = world, f0 = p.marked || 0; if (f0 >= 1) return; const f1 = min(1, f0 + dt / 0.8), first = f0 === 0; p.marked = f1; const [x0, x1, z0, z1] = land.box4(p), L = Object.entries(p.old), nx = x1 - x0; if (first) { p.was = new Float32Array(nx * (z1 - z0)); for (let j = z0, e = 0; j < z1; j++) for (let i = x0; i < x1; i++, e++) { const x = i - HALF + 0.5, z = j - HALF + 0.5, q = p.reach(x, z); if (q >= 1) continue; for (const [k, a] of L) p.was[e] += OLD[k](a, p, q, x, z, land); } world.say({ type: "age", at: [p.x, land.top(p.x, p.z), p.z], r: p.R }); }
  const on = []; for (const b of world.dummies) { if (b.gone || b.inside) continue; const q = p.reach(b.p[0], b.p[2]); if (q >= f0 && q < f1 && b.p[1] < world.standing(b.p[0], b.p[2]) + 0.7) on.push(b); } const c0 = world.caster, cq = p.reach(c0.p[0], c0.p[2]), ride = cq >= f0 && cq < f1 && c0.p[1] < world.standing(c0.p[0], c0.p[2]) + 0.7;
  const life = p.old.life || 0, bare = life < 0, stone = p.old.stone || 0; for (let j = z0, e = 0; j < z1; j++) for (let i = x0; i < x1; i++, e++) { const x = i - HALF + 0.5, z = j - HALF + 0.5, q = p.reach(x, z); if (q < f0 || q >= f1) continue; const c = i + j * N, d = p.was[e]; land.rock[c] += d; if (d > 0) land.roof[c] += d * 0.75; if (p.old.pressure > 0 && q < 0.2) land.roof[c] = max(land.roof[c], land.rock[c] - 5 - 60 * q); land.fresh[c] = 0; land.lava[c] = 0; const e2 = 1 - smooth(0.82, 1, q); if (bare) { land.life[c] *= 1 - e2; land.rock[c] += land.soil[c] * e2; land.soil[c] *= 1 - e2; } else { land.soil[c] += (0.55 - land.soil[c]) * e2 * 0.8; land.life[c] = max(land.life[c], e2 * (life > 0 ? 1 : 0.46 + 0.42 * noise(x / 6, z / 6, 96))); } }
  // rain has had time to fill what was left hollow
  if (f1 >= 1 && (stone < 0 || p.old.pressure > 0 || p.old.void < 0)) { const y = land.top(p.x, p.z), R = p.R * (stone < 0 ? 0.8 : p.old.void < 0 ? 0.4 : 0.22), lip = min(...Array.from({ length: 24 }, (_, i) => land.top(p.x + cos(i * 0.2618) * R, p.z + sin(i * 0.2618) * R))), level = y + (lip - y) * 0.55; if (level > y + 0.5) for (let j = floor(p.z - R + HALF); j <= p.z + R + HALF; j++) for (let i = floor(p.x - R + HALF); i <= p.x + R + HALF; i++) { if (i < 1 || j < 1 || i > N - 2 || j > N - 2 || hypot(i - HALF + 0.5 - p.x, j - HALF + 0.5 - p.z) > R) continue; const c = i + j * N, h = land.rock[c] + land.soil[c]; land.water[c] = max(land.water[c], level - h, 0); } }
  for (const T of world.trees) { const q = p.reach(T.x, T.z); if (T.on || q < f0 || q >= f1) continue; if (bare) { T.g = 0; continue; } const h = hash(floor(T.x * 9), floor(T.z * 9), 97); if (land.water[land.cell(T.x, T.z)] > 0.3 || (life <= 0 && (h > 0.36 || q < 0.22))) continue; T.g = 1; T.dead = 0; T.base = [0, 1, 0]; T.tip = [0, 1, 0]; T.max = min(2.1, T.max * (life > 0 ? 1.7 : 1)); }
  if (p.old.gravity < 0 && f1 >= 1) islands(world, p); for (const b of on) { b.p[1] = world.standing(b.p[0], b.p[2]) - (b.sunk || 0); b.o = [...b.p]; b.v[1] = 0; } if (ride) { c0.p[1] = world.standing(c0.p[0], c0.p[2]); c0.v[1] = 0; } land.rough = 3; land.raw = 30; void x1; void z1;
}
// land that fell upward ages ago, and has hung there ever since
function islands(world, p) {
  const { land } = world, most = [2, 5, 11][p.tier]; let n = 0; for (const s of world.joints) { if (n >= most || world.shards.length > 140) break; if (!s.big && p.tier) continue; const q = p.reach(s.x, s.z); if (q > 0.8 || hash(s.seed, 5) > 0.7) continue; const S = new Shard(world, s.x, s.z, s.r, s.D, s.seed, 0); if (S.vol < 0.3) continue; S.p[1] += p.H * (0.45 + 0.42 * hash(s.seed, 6)); S.o = [...S.p]; S.set = true; S.age = 9; world.shards.push(S); s.used = world.t + 60; n++; for (const T of world.trees) if (!T.on && hypot(T.x - s.x, T.z - s.z) < s.r * 0.8) { T.on = S; T.rx = T.x - s.x; T.rz = T.z - s.z; T.ry = world.topOf(S, T.rx, T.rz); T.g = 1; S.trees.push(T); } }
}
void abs; void clamp;
