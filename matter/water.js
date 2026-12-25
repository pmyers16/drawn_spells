// water.js: anything that pours. A liquid is many small drops, each a fixed amount of stuff that can't be squashed.
//
// Every moment each drop falls as the laws there say, then drops that have come too close push apart. Blocks take up
// room too, so drops are pushed off them, and every push on a drop is given back to the block it came from. Nothing
// here says that wood floats or that a dam gives way. That's only what those pushes add up to.
//
// The method is "position based fluids" (Macklin and Mueller, 2013), with solids filled in as fixed drops.
import { lent } from "./materials.js"; import { fresh } from "./dials.js";
const { max, min, sqrt, floor, ceil, PI, log2, log10 } = Math, here = fresh();
export const GAP = 0.3, REACH = GAP * 2.05, ROOM = GAP ** 3, SPARE = 0.07; // metres between drops, how far one feels another, cubic metres each holds
const H = REACH, H2 = H * H, POLY = 315 / (64 * PI * H ** 9), SPIKY = 45 / (PI * H ** 6);
const near = (r2) => { const k = H2 - r2; return POLY * k * k * k; };
// how full a drop's surroundings are when it's packed as it should be
let FULL = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const r2 = (i * i + j * j + k * k) * GAP * GAP; if (r2 < H2) FULL += near(r2); }
// a flat floor or wall, as if it were solid all the way down: how much it fills, and how fast that changes with distance
const T = 64, fills = new Float64Array(T + 2), leans = new Float64Array(T + 2); for (let q = 0; q <= T; q++) { const d = (q / T) * H; let a = 0; const n = 24, w = H / n; for (let i = 0; i < n; i++) { const z = (i + 0.5) * w; if (z < d) continue; const r2 = H2 - z * z; a += ((PI * POLY * r2 ** 4) / 4) * w; } fills[q] = a / (FULL * ROOM); } for (let q = 0; q <= T; q++) leans[q] = ((fills[min(T, q + 1)] - fills[max(0, q - 1)]) / ((min(T, q + 1) - max(0, q - 1)) / T)) / H;

// where a block of one size keeps its fixed drops, and how much each stands for
const sizes = new Map(), filling = (s) => { let f = sizes.get(s); if (f) return f; const c = max(2, ceil(s / 0.3)), e = s / c; f = []; for (let i = 0; i < c; i++) for (let j = 0; j < c; j++) for (let k = 0; k < c; k++) if (c < 3 || !i || !j || !k || i === c - 1 || j === c - 1 || k === c - 1) f.push((i + 0.5) * e - s / 2, (j + 0.5) * e - s / 2, (k + 0.5) * e - s / 2); f.vol = e ** 3 / (FULL * ROOM); sizes.set(s, f); return f; };
/** One pass: how crowded is every drop, and which way out? `pad` holds four numbers a pair, so the second half needn't work them out again */
function squeeze(n, x, m, A, from, sx, room, side, by, full, D, J, perdt, pad, same, firm) {
  const W = 1 / FULL, PW = POLY * W, SW = SPIKY * W, gx = D, g2 = new Float64Array(n), L = new Float64Array(n), self = near(0) * W, wall = (i3, a, d, e, l) => { if (d >= H) return 0; const t = max(0, d / H) * T, q = floor(t), f = t - q; if (l) { D[i3 + a] += e * l * (leans[q] + (leans[q + 1] - leans[q]) * f); return 0; } gx[i3 + a] += e * (leans[q] + (leans[q + 1] - leans[q]) * f); return fills[q] + (fills[q + 1] - fills[q]) * f; };
  full.fill(self); gx.fill(0);
  for (let i = 0; i < n; i++) {
    const i3 = i * 3, X = x[i3], Y = x[i3 + 1], Z = x[i3 + 2]; let c = 0, ax = 0, ay = 0, az = 0, sq = 0; for (let q = from[i], e = from[i + 1], z = q * 4; q < e; q++, z += 4) {
      const o = A[q]; if (o < n) { const o3 = o * 3, dx = X - x[o3], dy = Y - x[o3 + 1], dz = Z - x[o3 + 2], r2 = dx * dx + dy * dy + dz * dz; if (r2 >= H2) { pad[z] = 0; continue; } const r = sqrt(r2) + 1e-7, k = H2 - r2, f = PW * k * k * k, g = H - r, s = (SW * g * g) / r, sx = s * dx, sy = s * dy, sz = s * dz, sr = s * s * r2; pad[z] = s; pad[z + 1] = dx; pad[z + 2] = dy; pad[z + 3] = dz; c += f; full[o] += f; sq += sr; g2[o] += sr; ax -= sx; ay -= sy; az -= sz; gx[o3] += sx; gx[o3 + 1] += sy; gx[o3 + 2] += sz; }
      else { const w = (o - n) * 3, v = room[o - n], dx = X - sx[w], dy = Y - sx[w + 1], dz = Z - sx[w + 2], r2 = dx * dx + dy * dy + dz * dz; if (r2 >= H2) { pad[z] = 0; continue; } const r = sqrt(r2) + 1e-7, k = H2 - r2, g = H - r, s = (SPIKY * v * g * g) / r; pad[z] = s; pad[z + 1] = dx; pad[z + 2] = dy; pad[z + 3] = dz; c += POLY * v * k * k * k; ax -= s * dx; ay -= s * dy; az -= s * dz; }
    }
    full[i] += c; g2[i] += sq; gx[i3] += ax; gx[i3 + 1] += ay; gx[i3 + 2] += az; if (by[i] & 1) full[i] += wall(i3, 1, Y, 1, 0); if (by[i] & 2) full[i] += wall(i3, 0, side + X, 1, 0) + wall(i3, 0, side - X, -1, 0) + wall(i3, 2, side + Z, 1, 0) + wall(i3, 2, side - Z, -1, 0);
  }
  for (let i = 0; i < n; i++) { const c = full[i] - 1, i3 = i * 3; L[i] = c > 0 ? -c / (gx[i3] * gx[i3] + gx[i3 + 1] * gx[i3 + 1] + gx[i3 + 2] * gx[i3 + 2] + g2[i] + 0.4) : 0; } D.fill(0);
  for (let i = 0; i < n; i++) {
    const i3 = i * 3, l = L[i], k = m[i] * perdt * (1 - firm[i]); let ax = 0, ay = 0, az = 0; for (let q = from[i], e = from[i + 1], z = q * 4; q < e; q++, z += 4) {
      const s0 = pad[z]; if (s0 === 0) continue; const o = A[q]; if (o < n) { const u = l + L[o]; if (u === 0) continue; const s = -u * s0, wi = same ? 1 : (2 * m[o]) / (m[i] + m[o]), wo = 2 - wi, dx = s * pad[z + 1], dy = s * pad[z + 2], dz = s * pad[z + 3], o3 = o * 3; ax += dx * wi; ay += dy * wi; az += dz * wi; D[o3] -= dx * wo; D[o3 + 1] -= dy * wo; D[o3 + 2] -= dz * wo; }
      else if (l !== 0) { const w = (o - n) * 3, s = -l * s0, dx = s * pad[z + 1], dy = s * pad[z + 2], dz = s * pad[z + 3]; ax += dx; ay += dy; az += dz; J[w] -= dx * k; J[w + 1] -= dy * k; J[w + 2] -= dz * k; }
    }
    D[i3] += ax; D[i3 + 1] += ay; D[i3 + 2] += az; if (l !== 0) { if (by[i] & 1) wall(i3, 1, x[i3 + 1], 1, l); if (by[i] & 2) { wall(i3, 0, side + x[i3], 1, l); wall(i3, 0, side - x[i3], -1, l); wall(i3, 2, side + x[i3 + 2], 1, l); wall(i3, 2, side - x[i3 + 2], -1, l); } }
  }
  for (let i = 0; i < n * 3; i++) x[i] += D[i];
}
export class Water {
  constructor() { this.n = 0; this.grow(1024); this.kg = 0; this.quiet = 0; this.of = []; }
  grow(m) { for (const [k, c] of [["x", 3], ["v", 3], ["m", 1], ["kind", 1], ["T", 1], ["f", 1]]) { const a = new Float64Array(m * c); if (this[k]) a.set(this[k].subarray(0, this.n * c)); this[k] = a; } this.most = m; }
  /** fill a box with drops: [x0, y0, z0] to [x1, y1, z1] */
  pour(m, lo, hi, v = [0, 0, 0], name = "", full = null, warm = null) {
    let kind = this.of.findIndex((o) => o.name === name); if (kind < 0) kind = this.of.push({ name, m }) - 1; const c = [0, 1, 2].map((a) => max(1, floor((hi[a] - lo[a]) / GAP + 1e-6))); let made = 0;
    for (let j = 0; j < c[1]; j++) for (let k = 0; k < c[2]; k++) for (let i = 0; i < c[0]; i++) { const at = [i, j, k]; if (full?.(at.map((g, a) => lo[a] + ((g + 0.5) * (hi[a] - lo[a])) / c[a]))) continue; if (this.n >= this.most) this.grow(this.most * 2); const q = this.n++; for (let a = 0; a < 3; a++) { this.x[q * 3 + a] = lo[a] + ((at[a] + 0.5) * (hi[a] - lo[a])) / c[a]; this.v[q * 3 + a] = v[a]; } this.m[q] = m.heavy * ROOM; this.kind[q] = kind; this.T[q] = warm ?? m.born ?? 15; this.f[q] = 0; this.kg += this.m[q]; made++; } this.quiet = 0; return made;
  }
  size(m) { return m.heavy * ROOM; }
  /** is any law lending here? If so a drop's numbers depend on where it is */
  lends(world) { return world.laws.places.some((l) => l.set.lend); }
  row(i, world) { const m = this.of[this.kind[i]].m; return this.lends(world) ? lent(m, world.laws.at([this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]], null, here).lend) : m; }
  whole(i) { return this.of[this.kind[i]].m.heavy * ROOM; }
  /** one more drop, of a given weight and warmth */
  add(m, name, at, v, kg, T) { let kind = this.of.findIndex((o) => o.name === name); if (kind < 0) kind = this.of.push({ name, m }) - 1; if (this.n >= this.most) this.grow(this.most * 2); const q = this.n++; for (let a = 0; a < 3; a++) { this.x[q * 3 + a] = at[a]; this.v[q * 3 + a] = v[a]; } this.m[q] = kg; this.kind[q] = kind; this.T[q] = T; this.f[q] = 0; this.kg += kg; this.quiet = 0; this.was = null; }
  /** drops that have lost more than half of themselves join whichever whole one is nearest, so none is lost */
  /** some drops are taken away, whole. Whoever takes them has to remember them */
  take(gone) { let n = 0; for (let i = 0; i < this.n; i++) { if (gone.has(i)) { this.kg -= this.m[i]; continue; } if (n !== i) { for (let a = 0; a < 3; a++) { this.x[n * 3 + a] = this.x[i * 3 + a]; this.v[n * 3 + a] = this.v[i * 3 + a]; } this.m[n] = this.m[i]; this.kind[n] = this.kind[i]; this.T[n] = this.T[i]; this.f[n] = this.f[i]; } n++; } this.n = n; this.quiet = 0; this.was = null; }
  merge(small) { let lost = 0; for (const i of [...small].sort((a, b) => b - a)) { let best = -1, far = 4; for (let o = 0; o < this.n; o++) { if (o === i || small.has(o) || this.m[o] > 1.5 * this.whole(o) || this.kind[o] !== this.kind[i]) continue; const r = (this.x[o * 3] - this.x[i * 3]) ** 2 + (this.x[o * 3 + 1] - this.x[i * 3 + 1]) ** 2 + (this.x[o * 3 + 2] - this.x[i * 3 + 2]) ** 2; if (r < far) { far = r; best = o; } } const kg = this.m[i]; if (best >= 0) { const k = this.m[best] + kg; for (let a = 0; a < 3; a++) this.v[best * 3 + a] = (this.v[best * 3 + a] * this.m[best] + this.v[i * 3 + a] * kg) / k; this.T[best] = (this.T[best] * this.m[best] + this.T[i] * kg) / k; this.f[best] = (this.f[best] * this.m[best] + this.f[i] * kg) / k; this.m[best] = k; } else if (kg > 0.5) { small.delete(i); continue; } else { this.kg -= kg; lost += kg; } const z = --this.n; for (const [k, c] of [["x", 3], ["v", 3], ["m", 1], ["kind", 1], ["T", 1], ["f", 1]]) for (let a = 0; a < c; a++) this[k][i * c + a] = this[k][z * c + a]; } this.quiet = 0; this.was = null; return lost; }
  /** one moment. solids: [{ b, s, at: corner-to-world function }]. push(b, point, impulse) hands a block what it's owed */
  step(dt, world) {
    if (!this.n) return; // still water needn't be worked out again. It keeps leaning just as it did until something stirs
    const stir = world.parts.reduce((c, p) => c + (p.rooted || p.still ? 1 : 1e6 + p.id), 0) + world.laws.version * 1e9 + (world.cracked || 0) * 1e3 + this.n * 0.01 + (world.air.awake ? this.quiet + 1 : 0); this.quiet = stir === this.stir && this.mean < 0.16 && !this.busy ? this.quiet + 1 : 0; this.stir = stir;
    if (this.quiet > 40) { for (const [b, f] of this.held) if (b.part) world.push(b, world.where(b), [f[0] * dt, f[1] * dt, f[2] * dt], dt); return; }
    this.flow(dt, world); if (this.quiet > 20) { if (this.quiet === 21) this.held = new Map(); for (const p of world.parts) for (const b of p.blocks) if (b.flow) { const h = this.held.get(b) || [0, 0, 0]; for (let a = 0; a < 3; a++) h[a] += b.flow[a] / 20; this.held.set(b, h); } }
  }
  flow(dt, world) {
    const n = this.n; const { x, v } = this; let m = this.m, gum = null, rows = null; const N3 = n * 3, old = x.slice(0, N3), { dial, laws, floor: wide } = world;
    if (laws.places.length) { m = this.m.slice(0, n); gum = new Float64Array(n); rows = []; for (let i = 0, d = 0; i < N3; i += 3, d++) { laws.at([x[i], x[i + 1], x[i + 2]], null, dial); for (let a = 0; a < 3; a++) v[i + a] += dial.down[a] * dt; if (dial.still) { const s = Math.exp(-dial.still * dt); v[i] *= s; v[i + 1] *= s; v[i + 2] *= s; }
      // a liquid under laws: heft is how hard it is to shift, and what holds a solid together makes a liquid clot
      const o = this.of[this.kind[d]].m, M = (rows[d] = lent(o, dial.lend)); m[d] *= (dial.heft * M.heavy) / o.heavy; gum[d] = 0.25 * log2(max(0.02, dial.hold)) + 0.5 * max(0, dial.grow) + (M.pull ? max(0, (log10(M.pull) - 4) / 4) : 0); } } else { const g = world.ordinary; for (let i = 0; i < N3; i += 3) for (let a = 0; a < 3; a++) v[i + a] += g[a] * dt; }
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < N3; i += 3) { const s2 = v[i] ** 2 + v[i + 1] ** 2 + v[i + 2] ** 2; if (s2 > 1600) { const k = 40 / sqrt(s2); v[i] *= k; v[i + 1] *= k; v[i + 2] *= k; } for (let a = 0; a < 3; a++) { const q = (x[i + a] += v[i + a] * dt); if (q < lo[a]) lo[a] = q; if (q > hi[a]) hi[a] = q; } }
    // the blocks nearby, as fixed drops filling the same room
    let sx = this.sx || (this.sx = new Float64Array(24000)), ns = 0; const owner = [], room = [], boxes = [], which = []; this.boxes = boxes; this.which = which; this.busy = false; for (const p of world.parts) { const q = p.q, idle = p.rooted || p.still; for (const b of p.blocks) {
      if (b.joints.length > 5) continue; const r = b.s, at = idle && b.stand ? b.stand : world.where(b); b.stand = idle ? at : null; if (at[0] + r < lo[0] - H || at[0] - r > hi[0] + H || at[1] + r < lo[1] - H || at[1] - r > hi[1] + H || at[2] + r < lo[2] - H || at[2] - r > hi[2] + H) continue;
      const u = idle ? null : world.speed(p.v, p.w, p.q, b.l, p.com); if (u) for (let a = 0; a < 3; a++) at[a] += u[a] * dt; if (u) this.busy = true; const k = boxes.push(b, at, q) - 3, f = filling(b.s), X = world.turn(q, [1, 0, 0]), Y = world.turn(q, [0, 1, 0]), Z = world.turn(q, [0, 0, 1]); if (sx.length < ns * 3 + f.length * 3) { const g = new Float64Array(sx.length * 2); g.set(sx); sx = this.sx = g; }
      for (let i = 0; i < f.length; i += 3) { for (let a = 0; a < 3; a++) sx[ns * 3 + a] = at[a] + X[a] * f[i] + Y[a] * f[i + 1] + Z[a] * f[i + 2]; ns++; owner.push(b); room.push(b.born === undefined ? f.vol : f.vol * min(1, (world.t - b.born) / 1.2)); which.push(k); }
    } }
    // who is near whom. In calm water that hardly changes, so the list is kept until some drop has gone far enough to matter
    let far = 0; const was = this.was; if (was && was.n === n && was.ns === ns && !this.busy && was.stir === this.stir) { for (let i = 0; i < N3 && far < SPARE; i++) { const d = Math.abs(x[i] - was.x[i]); if (d > far) far = d; } } else far = 1;
    if (far * 3.47 >= SPARE) this.meet(n, ns, sx, lo, hi); const { A, from, np } = this.was;
    // push apart what's too close, a few times over
    const D = new Float64Array(N3), full = new Float64Array(n), J = new Float64Array(ns * 3), side = wide - 0.02, by = new Uint8Array(n); for (let i = 0; i < n; i++) by[i] = (x[i * 3 + 1] < H * 1.3 ? 1 : 0) | (max(Math.abs(x[i * 3]), Math.abs(x[i * 3 + 2])) > side - H * 1.3 ? 2 : 0);
    if (!this.pad || this.pad.length < np * 4) this.pad = new Float64Array(floor(np * 5.2)); this.eff = gum && m; const same = this.of.length < 2 && !this.mixed && !gum; for (let pass = 0; pass < 4; pass++) squeeze(n, x, m, A, from, sx, room, side, by, full, D, J, 1 / dt, this.pad, same, this.f);
    for (let i = 0; i < ns; i++) if (J[i * 3] || J[i * 3 + 1] || J[i * 3 + 2]) world.push(owner[i], [sx[i * 3], sx[i * 3 + 1], sx[i * 3 + 2]], [J[i * 3], J[i * 3 + 1], J[i * 3 + 2]], dt);
    // nothing may end up inside a block or under the floor. If a drop did, it's put back, and the block feels that too
    if (boxes.length) { for (let i = 0; i < n; i++) { const i3 = i * 3; for (let q = from[i], last = -1; q < from[i + 1]; q++) { if (A[q] < n) continue; const k = which[A[q] - n]; if (k === last) continue; last = k; const b = boxes[k], at = boxes[k + 1], h = b.s / 2, d = [x[i3] - at[0], x[i3 + 1] - at[1], x[i3 + 2] - at[2]]; if (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] > 3 * h * h) continue; const l = world.back(boxes[k + 2], d); let a = 0, deep = Infinity; for (let e = 0; e < 3; e++) { const g = h - Math.abs(l[e]); if (g < deep) { deep = g; a = e; } } if (deep <= 0) continue; const young = b.born !== undefined && world.t - b.born < 1.5; if (young) deep = min(deep, 0.02); const o = [0, 0, 0]; o[a] = (l[a] < 0 ? -1 : 1) * deep; const w = world.turn(boxes[k + 2], o), f = (m[i] * (1 - this.f[i])) / dt; for (let e = 0; e < 3; e++) x[i3 + e] += w[e]; if (young) { for (let e = 0; e < 3; e++) old[i3 + e] += w[e]; continue; } const ease = min(1, 0.07 / deep); for (let e = 0; e < 3; e++) old[i3 + e] += w[e] * (1 - ease); const g = f * ease; world.push(b, [x[i3], x[i3 + 1], x[i3 + 2]], [-w[0] * g, -w[1] * g, -w[2] * g], dt); } } }
    let fast = 0; for (let i = 0; i < n; i++) { const i3 = i * 3; if (x[i3 + 1] < 0.02) x[i3 + 1] = 0.02; for (const a of [0, 2]) x[i3 + a] = max(-side, min(side, x[i3 + a])); for (let a = 0; a < 3; a++) v[i3 + a] = (x[i3 + a] - old[i3 + a]) / dt; fast = max(fast, v[i3] ** 2 + v[i3 + 1] ** 2 + v[i3 + 2] ** 2); }
    // neighbours drag each other along a little. A thick liquid does it more
    const U = D, mates = new Uint8Array(n); U.fill(0); const thick = new Float64Array(n); let gluey = false; for (let i = 0; i < n; i++) { const M = rows ? rows[i] : this.of[this.kind[i]].m, cool = M.sets && M.syrup > 0.2 ? min(1, max(0, 1 - (this.T[i] - M.sets.at) / 400)) : 0; thick[i] = max(0, min(0.9, M.syrup + 0.3 * cool + 0.7 * this.f[i] + (gum ? gum[i] : 0))); if (M.grip) gluey = true; if (thick[i] > 0.2) gluey = true; }
    for (let i = 0; i < n; i++) { const c0 = thick[i]; for (let q = from[i]; q < from[i + 1]; q++) { const o = A[q]; if (o >= n) continue; const dx = x[i * 3] - x[o * 3], dy = x[i * 3 + 1] - x[o * 3 + 1], dz = x[i * 3 + 2] - x[o * 3 + 2], r2 = dx * dx + dy * dy + dz * dz; if (r2 >= H2) continue; mates[i]++; mates[o]++; const c = c0 > thick[o] ? c0 : thick[o], k = (c * near(r2)) / FULL, wi = (2 * m[o]) / (m[i] + m[o]); for (let a = 0; a < 3; a++) { const d = (v[o * 3 + a] - v[i * 3 + a]) * k; U[i * 3 + a] += d * wi; U[o * 3 + a] -= d * (2 - wi); } } } for (let i = 0; i < N3; i++) v[i] += U[i];
    // thick stuff also clings to whatever it lies against
    if (gluey) for (let i = 0; i < n; i++) { const grip = rows?.[i].grip || 0; if (thick[i] < 0.2 && !grip) continue; let near0 = x[i * 3 + 1] < 0.4; for (let q = from[i]; !near0 && q < from[i + 1]; q++) if (A[q] >= n) near0 = true; if (!near0 && this.f[i] < 0.5) continue; const k = 1 - min(0.6, 0.035 * thick[i] + 0.4 * this.f[i] + 0.25 * grip); for (let a = 0; a < 3; a++) v[i * 3 + a] *= k; }
    let sum = 0; for (let i = 0; i < N3; i++) sum += v[i] * v[i]; this.mean = sqrt(sum / n); this.fast = sqrt(fast); this.full = full; this.mates = mates; // how much water each has round it
  }
  meet(n, ns, sx, lo, hi) {
    // sort everything into boxes, so each drop only looks at its neighbours
    for (let a = 0; a < 3; a++) { lo[a] = max(lo[a], a === 1 ? -1 : -24) - H; hi[a] = max(lo[a] + H, min(hi[a], a === 1 ? 15 : 24)) + H; } const x = this.x, cx = floor((hi[0] - lo[0]) / H) + 2, cy = floor((hi[1] - lo[1]) / H) + 2, cz = floor((hi[2] - lo[2]) / H) + 2, cells = cx * cy * cz, all = n + ns, cell = new Int32Array(all), start = new Int32Array(cells + 1), list = new Int32Array(all);
    const box = (X, i) => { const a = floor((X[i] - lo[0]) / H), b = floor((X[i + 1] - lo[1]) / H), c = floor((X[i + 2] - lo[2]) / H); return a < 0 || b < 0 || c < 0 || a >= cx || b >= cy || c >= cz ? -1 : (b * cz + c) * cx + a; }; for (let i = 0; i < n; i++) cell[i] = box(x, i * 3); for (let i = 0; i < ns; i++) cell[n + i] = box(sx, i * 3); for (let i = 0; i < all; i++) if (cell[i] >= 0) start[cell[i] + 1]++; for (let i = 0; i < cells; i++) start[i + 1] += start[i]; const put = start.slice(0, cells); for (let i = 0; i < all; i++) if (cell[i] >= 0) list[put[cell[i]]++] = i;
    const wide2 = (H + SPARE) ** 2; let most = this.pairs || n * 40, A = new Int32Array(most), np = 0; const from = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) { from[i] = np; const c = cell[i]; if (c < 0) continue; const a = c % cx, r = (c - a) / cx, k = r % cz, j = (r - k) / cz, X = x[i * 3], Y = x[i * 3 + 1], Z = x[i * 3 + 2]; for (let dj = max(0, j - 1); dj <= min(cy - 1, j + 1); dj++) for (let dk = max(0, k - 1); dk <= min(cz - 1, k + 1); dk++) { const row = (dj * cz + dk) * cx, e = start[row + min(cx - 1, a + 1) + 1]; for (let q = start[row + max(0, a - 1)]; q < e; q++) { const o = list[q]; if (o <= i) continue; let dx, dy, dz; if (o < n) { dx = X - x[o * 3]; dy = Y - x[o * 3 + 1]; dz = Z - x[o * 3 + 2]; } else { const w = (o - n) * 3; dx = X - sx[w]; dy = Y - sx[w + 1]; dz = Z - sx[w + 2]; } if (dx * dx + dy * dy + dz * dz < wide2) { if (np >= most) { most *= 2; const A2 = new Int32Array(most); A2.set(A); A = A2; } A[np++] = o; } } } } from[n] = np; this.was = { n, ns, x: x.slice(0, n * 3), stir: this.stir, A, from, np }; this.pairs = max(1024, floor(np * 1.3));
  }
  save() { return { quiet: 0, n: this.n, kg: this.kg, of: [...this.of], mixed: this.mixed, a: ["x", "v", "m", "kind", "T", "f"].map((k) => this[k].slice(0, this.n * (k === "x" || k === "v" ? 3 : 1))) }; }
  restore(s) { this.n = 0; this.of = [...s.of]; this.kg = s.kg; if (this.most < s.n) this.grow(s.n + 256); ["x", "v", "m", "kind", "T", "f"].forEach((k, i) => this[k].set(s.a[i])); this.n = s.n; this.quiet = 0; this.was = null; this.mixed = s.mixed; }
}
