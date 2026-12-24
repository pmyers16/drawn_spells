// pressure.js — what happens when a place pushes outward harder than it's held in, or not at all.
//
// Raised, it builds. When it has built enough it bursts, where you put it and wherever the rock over the magma is thin. What comes out depends on what's there. Water goes up. If magma is near enough, it erupts.
// Lowered, there's no air. Water boils cold, magma froths, and when the law ends the air slams back in.
import { PRESSURE, clamp, hash, ordinary } from "./law.js"; import { N, HALF } from "./land.js"; import { WATER, EARTH, LAVA, VOL, MOST } from "./flight.js";
const { min, max, abs, sin, cos, PI, sqrt, floor } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c), O = ordinary();
export function pressures(world, dt) {
  for (const p of world.patches) { const L = p.laws.pressure; if (!L || p.age <= 0) continue; if (L > 0) raised(world, p, dt, min(1.2, L)); else lowered(world, p, dt, min(1.2, -L)); if (p.jet) jet(world, p, dt); }
}
// the weakest spots: nearest the middle, unless the rock is thinner somewhere else
export function weakest(world, p) {
  const { land } = world, find = (cx, cz, R) => { let best = 1e9, at = [cx, cz], s = max(1, floor(R / 14)); for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const x = cx + i * (s === 1 ? R / 14 : s), z = cz + j * (s === 1 ? R / 14 : s), q = hypot(x - cx, z - cz) / R; if (q > 0.86 || abs(x) > 118 || abs(z) > 118) continue; const v = land.crust(x, z) + q * 3; if (v < best) { best = v; at = [x, z]; } } return { x: at[0], z: at[1], crust: land.crust(...at) }; };
  // It bursts where you put it. And if magma is within reach somewhere else inside the law, it comes up there as well.
  if (!p.long) { const mid = { x: p.x, z: p.z, crust: land.crust(p.x, p.z) }, thin = find(p.x, p.z, p.R), near = hypot(thin.x - p.x, thin.z - p.z) < max(4, p.R * 0.2); if (thin.crust < PRESSURE.reach[p.tier] && thin.crust < mid.crust * 0.75) return near ? [thin] : [thin, mid]; return [mid]; }
  if (p.long) return [0.12, 0.5, 0.88].map((u) => find(p.x + p.seg[0] * u, p.z + p.seg[1] * u, p.R)); return [find(p.x, p.z, p.R)];
}
const dome = (q) => (q < 1 ? (1 - q * q) ** 2 : 0);
function bulge(world, p, d) { const { land } = world, [x0, x1, z0, z1] = land.box4(p); for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const f = dome(p.reach(i - HALF + 0.5, j - HALF + 0.5)) * d; if (!f) continue; const c = i + j * N; land.rock[c] += f; if (f > 0) land.heave[c] = max(land.heave[c], min(1.5, f * 30)); } p.swelled = (p.swelled || 0) + d; land.stir(x0, x1, z0, z1); }
function raised(world, p, dt, amt) {
  const { land } = world, t = p.tier; if (p.path) { // it goes off again and again as it travels
    if (p.age < p.path.T && p.age - (p.last ?? -9) > max(0.32, (p.R * 0.8) / p.path.speed)) { p.last = p.age; burst(world, p, [{ x: p.x, z: p.z, crust: land.crust(p.x, p.z) }], amt * 0.8); } return; }
  p.vents ||= weakest(world, p); const v = p.vents[0], y = land.top(v.x, v.z); if (!p.blown) {
    if (p.ending) { if (p.swelled) bulge(world, p, -p.swelled); return; } world.law(v.x, y + 0.5, v.z, O); if (O.press < 0.35 && p.w > 0.5) return; const add = (dt * max(0.4, O.press)) / PRESSURE.build[t]; p.built += add; bulge(world, p, add * p.R * 0.05 * amt); world.quake = min(1, world.quake + dt * (0.5 + 0.8 * t) * p.built);
    const s = floor(world.t * 30) + p.id * 77, a = hash(s, 1) * 2 * PI, q = p.R * 0.6 * hash(s, 2), x = v.x + cos(a) * q, z = v.z + sin(a) * q; if (hash(s, 3) < 0.6) world.say({ type: land.depth(x, z) > 0.3 ? "splash" : "heave", at: [x, land.top(x, z) + land.depth(x, z), z], r: 1 + p.R * 0.05, k: 14 * p.built }); if (p.built >= 1) { bulge(world, p, -p.swelled); burst(world, p, p.vents, amt); }
  } else if (!p.ending) for (const v of p.vents) if (v.magma) pour(world, p, v, dt, amt);
}
function burst(world, p, vents, amt) {
  const { land } = world, t = p.tier, speed = PRESSURE.v[t] * sqrt(amt); p.blown = 1; p.jet = []; for (const v of vents) {
    const y = land.top(v.x, v.z), wet = land.depth(v.x, v.z), share = p.path ? 0.55 : 1; v.crust = land.crust(v.x, v.z); v.magma = v.crust < PRESSURE.reach[t] * amt; const deep = wet > 1;
    if (!deep || v.magma) { const r = (v.magma ? [1.7, 3.4, 6][t] : p.R * 0.36) * share, d = v.magma ? min(v.crust * 0.6, r * 0.9) : r * 0.30; open(world, v.x, v.z, r, d, speed * (v.magma ? 1 : 0.62)); }
    if (deep) p.jet.push({ x: v.x, z: v.z, r: p.R * 0.62 * share, v: speed, t: 0, T: 0.45 + 0.2 * t });
    blast(world, v.x, y + wet - 1.5, v.z, p.R * 1.1 * share, speed * 0.72, p); world.quake = 1; world.say({ type: v.magma ? "erupt" : deep ? "geyser" : "blast", at: [v.x, y + wet, v.z], r: p.R * share, tier: t });
  }
}
// a hole blown in the ground: what was there is thrown out, and none of it is lost
export function open(world, x, z, r, d, speed) {
  const { land, air } = world; let owed = 0, n = 0; for (let j = floor(z - r + HALF); j <= z + r + HALF; j++) for (let i = floor(x - r + HALF); i <= x + r + HALF; i++) { if (i < 2 || j < 2 || i > N - 3 || j > N - 3) continue; const X = i - HALF + 0.5, Z = j - HALF + 0.5, q = hypot(X - x, Z - z) / r; if (q >= 1) continue; const c = i + j * N, take = d * (1 - q * q) * (0.8 + 0.4 * hash(i, j, 81)), s = min(take, land.soil[c]); let left = take; land.soil[c] -= s; land.rock[c] -= take - s; land.fresh[c] = 1; land.life[c] = 0; owed += take;
    while (owed >= VOL && left > 0) { const h = hash(c, n++, 82), a = Math.atan2(Z - z, X - x) + (hash(c, n, 83) - 0.5) * 0.7, v = speed * (0.45 + 0.75 * h); if (air.n > MOST - 400 || !air.add(EARTH, X, land.top(X, Z) + take + 0.5, Z, cos(a) * v * (0.25 + 0.5 * q), v * (1.05 - 0.45 * q), sin(a) * v * (0.25 + 0.5 * q))) { land.rock[c] += VOL; } owed -= VOL; } }
  if (owed > 0) land.heap(x, z, r, owed); land.raw = 30; land.rough = 3;
}
// magma, as long as the law holds
function pour(world, p, v, dt, amt) {
  const { land, air } = world, t = p.tier, y = land.top(v.x, v.z), beat = 0.62 + 0.38 * sin(world.t * 2.3 + p.id) * sin(world.t * 0.9), S = PRESSURE.v[t] * sqrt(amt) * (0.72 + 0.34 * beat); v.owed = (v.owed || 0) + PRESSURE.pour[t] * amt * dt * (0.5 + beat); while (v.owed >= 1) { v.owed--; if (air.n > MOST - 600) continue; const s = (p.n9 = (p.n9 || 0) + 1), a = hash(s, 1, p.id) * 2 * PI, r = [1, 2, 3.4][t] * sqrt(hash(s, 2, p.id)), k = S * 0.20 * hash(s, 3, p.id) ** 0.7; air.add(LAVA, v.x + cos(a) * r, y + 0.6, v.z + sin(a) * r, cos(a) * k, S * (0.55 + 0.6 * hash(s, 4, p.id)), sin(a) * k); }
  land.spill(v.x, v.z, PRESSURE.pour[t] * 0.10 * amt * dt); if (floor(world.t * 30) % 3 === 0) world.say({ type: "ash", at: [v.x, y + S * 0.6, v.z], r: 2 + t * 3, k: S }); world.quake = min(1, world.quake + dt * 0.5);
}
// a body of water going up all at once, then what still finds its way to the vent
function jet(world, p, dt) {
  const { land } = world; for (const J of p.jet) { J.t += dt; const first = J.t < J.T; if (!first && p.ending) continue; const r = first ? J.r : max(1.6, J.r * 0.16), S = first ? J.v : J.v * (0.5 + 0.12 * sin(world.t * 3)); for (let j = floor(J.z - r + HALF); j <= J.z + r + HALF; j++) for (let i = floor(J.x - r + HALF); i <= J.x + r + HALF; i++) { if (i < 2 || j < 2 || i > N - 3 || j > N - 3) continue; const c = i + j * N, w = land.water[c]; if (w < 0.05) continue; const x = i - HALF + 0.5, z = j - HALF + 0.5, dx = x - J.x, dz = z - J.z, q = hypot(dx, dz) / r; if (q >= 1) continue; const e = 1 - q * q, a = first ? (dt / max(dt, J.T - J.t + dt)) * w * (0.35 + 0.65 * e) : dt * 5 * e, vy = S * (0.30 + 0.72 * e) * (0.72 + 0.4 * hash(c, floor(world.t * 30), 84)), o = first ? S * 0.30 * q : S * 0.05, d = q * r || 1; world.leave(WATER, c, x, z, min(a, w), land.rock[c] + land.soil[c] + w * 0.9, vy, (dx / d) * o, (dz / d) * o); } if (first) land.rough = 3; }
}
function lowered(world, p, dt, amt) {
  const { land, air } = world, t = p.tier; if (p.ending) { if (!p.shut) { p.shut = true; const y = land.top(p.x, p.z) + land.depth(p.x, p.z); blast(world, p.x + p.seg[0] / 2, y + 1, p.z + p.seg[1] / 2, p.far, -PRESSURE.v[t] * 0.62 * sqrt(amt), p); world.quake = 1; world.say({ type: "implode", at: [p.x + p.seg[0] / 2, y + p.H * 0.25, p.z + p.seg[1] / 2], r: p.R, tier: t }); } return; }
  // magma under no pressure froths up
  if (p.age < 1.2 || p.path || p.follow) return; const v = (p.vents ||= weakest(world, p))[0]; if (v.crust >= PRESSURE.reach[t] * amt * 0.95 || (p.froth || 0) > [140, 620, 1500][t]) return; v.owed = (v.owed || 0) + PRESSURE.pour[t] * 0.9 * dt; const y = land.top(v.x, v.z); while (v.owed >= 1) { v.owed--; const s = (p.froth = (p.froth || 0) + 1), a = hash(s, 1, p.id) * 2 * PI, r = [1.4, 3, 5.5][t] * sqrt(hash(s, 2, p.id)), u = hash(s, 5, p.id); if (!air.add(EARTH, v.x + cos(a) * r, y + 0.4, v.z + sin(a) * r, cos(a) * (0.4 + 2.6 * u * u), [3, 6.5, 12][t] * (0.25 + 1.15 * hash(s, 3, p.id)) * (1.1 - 0.75 * hash(s, 2, p.id)), sin(a) * (0.4 + 2.6 * u * u))) break; air.held[air.n - 1] = 2; }
  if (floor(world.t * 30) % 5 === 0) world.say({ type: "heave", at: [v.x, y, v.z], r: 2 + t * 2 });
}
// Everything within R is thrown outward from a point, or inward if v is negative. What's rooted, locked in rank, or refuses Pressure stays.
export function blast(world, x, y, z, R, v, p = null) {
  const { air, land } = world, s = v < 0 ? -1 : 1, V = abs(v); for (let i = 0; i < air.n; i++) { const dx = air.x[i] - x, dy = air.y[i] - y, dz = air.z[i] - z, d = hypot(dx, dy, dz) + 0.1; if (d > R || (air.held[i] && air.kind[i] === EARTH)) continue; const f = ((1 - d / R) * V * 0.8 + V * 0.1) / d; air.vx[i] += dx * f * s; air.vy[i] += (abs(dy) * f * (s > 0 ? 1 : -0.6)) + V * 0.12; air.vz[i] += dz * f * s; }
  for (const b of world.dummies) { if (b.gone || b.inside || b.relic || b.state === "ranked" || (b.bound > 0.9 && b.p[1] < land.top(b.p[0], b.p[2]) + 1) || b.refusing === "pressure") continue; const dx = b.p[0] - x, dz = b.p[2] - z, d = hypot(dx, dz) + 0.05, h = b.p[1] - y; if (d > R || h > R * 0.8) continue; const f = s > 0 ? 0.35 + 0.65 * (1 - d / R) : min(1, 0.35 + d / R), k = V * f * (1 - 0.45 * b.heft); b.v[0] = (dx / d) * k * s * 0.72; b.v[2] = (dz / d) * k * s * 0.72; b.v[1] = max(b.v[1], 0) + k * (s > 0 ? 0.62 : 0.34); b.p[1] += 0.12; b.hurled = 1; if (s > 0) b.struck(k * 1.2, world); }
  for (const b of world.shards) { if (b.set) continue; const dx = b.p[0] - x, dy = b.p[1] - y, dz = b.p[2] - z, d = hypot(dx, dy, dz) + 0.1; if (d > R) continue; const f = ((1 - d / R) * V * 0.7) / d / max(1, b.r * 0.35); b.v[0] += dx * f * s; b.v[1] += abs(dy) * f; b.v[2] += dz * f * s; }
  for (const T of world.trees) { if (T.on || T.g < 0.05) continue; const dx = T.x - x, dz = T.z - z, d = hypot(dx, dz) + 0.1; if (d > R) continue; const f = (1 - d / R) * (V / 20); if (s > 0 && d < R * 0.3) { T.g = 0; world.say({ type: "wither", at: [T.x, land.top(T.x, T.z), T.z] }); continue; } T.tip[0] += (dx / d) * f * 1.6 * s; T.tip[2] += (dz / d) * f * 1.6 * s; const l = hypot(...T.tip) || 1; for (let i = 0; i < 3; i++) T.tip[i] /= l; }
  const r = min(R, 40), c = world.caster, cd = hypot(c.p[0] - x, c.p[2] - z) + 0.1; if (cd < R) { const f = (1 - cd / R) * V * 0.4; c.v[0] += ((c.p[0] - x) / cd) * f * s; c.v[2] += ((c.p[2] - z) / cd) * f * s; c.v[1] += f * 0.5; c.p[1] += 0.06; }
  for (let j = floor(z - r + HALF); j <= z + r + HALF; j++) for (let i = floor(x - r + HALF); i <= x + r + HALF; i++) { if (i < 2 || j < 2 || i > N - 3 || j > N - 3) continue; const q = i + j * N, w = land.water[q]; if (w < 0.05) continue; const dx = i - HALF + 0.5 - x, dz = j - HALF + 0.5 - z, d = hypot(dx, dz) + 0.5; if (d > r) continue; const f = (1 - d / r) * V * 0.35 * min(w, 4) * s; land.fx[q] += (dx / d) * f; land.fz[q] += (dz / d) * f; } land.rough = 3; void p; void clamp;
}
