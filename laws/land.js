// land.js — the valley: bedrock, loose earth, water and life, one square metre to a cell.
//
// The land has no idea what a spell is. Each step it looks up the law in every cell and does what the
// law says: water runs down whichever way down is, land grows or falls away where Stone says so, land that
// weighs three times as much packs down, and what's alive spreads or shrivels.
import { LOOSE, STONE, CHAOS, clamp, smooth, hash, hexAt, GRID } from "./law.js";
const { min, max, abs, sin, cos, exp, sqrt, floor } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
export const N = GRID, HALF = N / 2, LEVEL = -1.2; // metres across; how high the lake stands
export { hash };
export function noise(x, z, s = 0) { const i = floor(x), j = floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s), t = hash(i + 1, j + 1, s); return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v; }
export const fbm = (x, z, o = 4, s = 0) => { let v = 0, a = 0.5; for (let i = 0; i < o; i++) { v += a * noise(x, z, s + i); x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; a *= 0.5; } return v; };
export const ridge = (x, z, o = 5, s = 0) => { let v = 0, a = 0.5; for (let i = 0; i < o; i++) { v += a * (1 - abs(2 * noise(x, z, s + i) - 1)); x = x * 2.07 + 3.3; z = z * 2.07 - 5.9; a *= 0.5; } return v; };
export const VENT = [61, -29]; // the old volcano's mouth. It hasn't stirred in ages
export const LEDGE = { x: -4, z: 88, y: 21 }; // where Ravyn stands
// The shape of the valley. It carries on past the grid, so the mountains round it join up.
export function shape(x, z) {
  const r = hypot(x * 0.92, z), rim = smooth(92, 168, r), wild = fbm(x / 34 + 40, z / 34 + 40, 4), fine = fbm(x / 9, z / 9, 3, 9);
  let y = 1.6 + (wild - 0.5) * 5 + (fine - 0.5) * 0.9 + 0.035 * hypot(x + 12, z + 34);
  const lx = x + 12, lz = z + 34, lake = hypot(lx, lz * 1.12) / (36 + 7 * (noise(x / 15, z / 15, 3) - 0.5) + 5 * sin(Math.atan2(lz, lx) * 2 + 0.7)); y -= 9.5 * exp(-(lake ** 3.2) * 0.9); // the lake's bowl
  const hill = hypot(x - 62, (z + 30) * 1.1) / 40; y += 30 * exp(-(hill ** 2) * 2.1) * (0.72 + 0.55 * ridge(x / 26, z / 26, 4, 21)); // the hill
  const mouth = hypot(x - VENT[0], z - VENT[1]) + (noise(x / 4, z / 4, 17) - 0.5) * 2.4; y += 4.5 * exp(-(((mouth - 11) / 5) ** 2)) - 11 * exp(-((mouth / 7.6) ** 4)); // its crater
  const step = hypot((x - LEDGE.x) / 15, (z - LEDGE.z - 13) / 18.5) + (noise(x / 5, z / 5, 14) - 0.5) * 0.12, crag = 1 - smooth(0.86, 1.16, step); y = y * (1 - crag) + (LEDGE.y + (fine - 0.5) * 0.5 * smooth(5, 12, hypot(x - LEDGE.x, z - LEDGE.z))) * crag; // the ledge
  const open = z < 0 ? exp(-(((x + 34) / (66 + 0.1 * r)) ** 2)) : 0, high = 16 + 58 * ridge(x / 70 + 9, z / 70 + 2, 5, 33) * smooth(100, 230, r); y += rim * high * (1 - 0.9 * open) - open * rim * 3; return y;
}
const clone = () => new Float32Array(N * N);
export class Land {
  constructor() {
    this.rock = clone(); this.soil = clone(); this.water = clone(); this.fx = clone(); this.fz = clone(); this.life = clone(); this.packed = clone(); this.fresh = clone(); this.heave = clone(); this.loose = clone(); this.lava = clone(); this.hot = clone(); this.roof = clone(); this.press = clone(); this.ord = clone(); this.fire = null;
    // the law in every cell, at the surface
    this.k = new Float32Array(N * N).fill(1); this.tx = clone(); this.tz = clone(); this.firm = clone(); this.grow = clone(); this.lawful = null;
    this.swell = clone(); this.rough = 0; this.coarse = {}; this.jog = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - HALF + 0.5, z = j - HALF + 0.5, y = shape(x, z), sl = hypot(shape(x + 1, z) - y, shape(x, z + 1) - y), c = i + j * N, hill = hypot(x - 62, z + 30), bare = smooth(0.2, 0.7, sl) + (1 - smooth(30, 46, hill)) * 0.95, s = max(0, (1 - bare) * (0.6 + 1.7 * noise(x / 13, z / 13, 5)));
      this.soil[c] = s < 0.2 ? 0 : s; this.rock[c] = y - this.soil[c]; this.roof[c] = y - (46 - 40 * exp(-((hypot(x - VENT[0], z - VENT[1]) / 13) ** 2))); /* where the magma starts */ this.water[c] = hypot(x + 12, z + 34) < 60 ? max(0, LEVEL - y) : 0; this.life[c] = clamp(0.1 * noise(x / 7, z / 7, 8) + 0.28 * exp(-abs(y - LEVEL - 0.5) * 1.1) * (hypot(x + 12, z + 34) < 62 ? 1 : 0), 0, 1) * (s > 0.2 ? 1 : 0.3);
    }
    this.box = { x0: 0, z0: 0, x1: N, z1: N };
  }
  cell(x, z) { return clamp(floor(x + HALF), 0, N - 1) + clamp(floor(z + HALF), 0, N - 1) * N; }
  // bilinear height of the solid ground
  top(x, z) { const u = clamp(x + HALF - 0.5, 0, N - 1.001), v = clamp(z + HALF - 0.5, 0, N - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j, c = i + j * N, H = (q) => this.rock[q] + this.soil[q] + this.lava[q]; return (H(c) * (1 - a) + H(c + 1) * a) * (1 - b) + (H(c + N) * (1 - a) + H(c + N + 1) * a) * b; }
  slope(x, z) { return [(this.top(x + 1, z) - this.top(x - 1, z)) / 2, (this.top(x, z + 1) - this.top(x, z - 1)) / 2]; }
  crust(x, z) { const c = this.cell(x, z); return this.rock[c] + this.soil[c] - this.roof[c]; } // how much rock lies over the magma
  depth(x, z) { return this.water[this.cell(x, z)]; }
  // add a mound of so many cubic metres
  heap(x, z, r, vol, where = this.rock) { const i0 = clamp(floor(x - r + HALF), 0, N - 1), i1 = clamp(floor(x + r + HALF), 0, N - 1), j0 = clamp(floor(z - r + HALF), 0, N - 1), j1 = clamp(floor(z + r + HALF), 0, N - 1); let t = 0; for (const go of [0, 1]) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = hypot(i - HALF + 0.5 - x, j - HALF + 0.5 - z) / r, w = q < 1 ? (1 - q * q) ** 1.6 : 0; if (!go) t += w; else if (t > 0) where[i + j * N] += (w / t) * vol; } if (t <= 0) where[this.cell(x, z)] += vol; }

  // ---------------------------------------------------------------- what the law is, cell by cell
  read(world) {
    const { patches } = world, o = world.o, dirty = this.lawful; if (dirty) { for (let j = dirty.z0; j < dirty.z1; j++) { const a = dirty.x0 + j * N, b = dirty.x1 + j * N; this.k.fill(1, a, b); this.tx.fill(0, a, b); this.tz.fill(0, a, b); this.firm.fill(0, a, b); this.grow.fill(0, a, b); this.press.fill(0, a, b); this.ord.fill(0, a, b); } this.lawful = null; }
    const on = patches.filter((p) => p.w > 0.002); if (!on.length) return; for (const p of on) p.settleIn(); if (on.some((p) => !p.laws.life)) this.rough = 3; const B = { x0: N, z0: N, x1: 0, z1: 0 }; for (const p of on) { B.x0 = min(B.x0, floor(p.x - p.far + HALF)); B.x1 = max(B.x1, floor(p.x + p.far + HALF) + 2); B.z0 = min(B.z0, floor(p.z - p.far + HALF)); B.z1 = max(B.z1, floor(p.z + p.far + HALF) + 2); } B.x0 = clamp(B.x0, 0, N); B.x1 = clamp(B.x1, 0, N); B.z0 = clamp(B.z0, 0, N); B.z1 = clamp(B.z1, 0, N);
    for (let j = B.z0; j < B.z1; j++) for (let i = B.x0; i < B.x1; i++) { const c = i + j * N; world.law(i - HALF + 0.5, this.rock[c] + this.soil[c] + this.water[c] * 0.5, j - HALF + 0.5, o, c); if (!o.any) continue; this.k[c] = -o.y; this.tx[c] = o.x; this.tz[c] = o.z; this.firm[c] = o.firm; this.grow[c] = o.life; this.press[c] = o.press; this.ord[c] = o.order; } this.lawful = B;
  }
  // ---------------------------------------------------------------- water: runs down, whichever way down is
  flow(dt) {
    const { rock, soil, water: W, fx, fz, k, tx, tz, swell } = this, G = 9.81, B = this.wet || (this.wet = {}); // only where there's water, and a cell or two round it
    B.x0 = B.z0 = N; B.x1 = B.z1 = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (W[i + j * N] > 1e-4) { if (i < B.x0) B.x0 = i; if (i > B.x1) B.x1 = i; if (j < B.z0) B.z0 = j; if (j > B.z1) B.z1 = j; } if (B.x1 < B.x0) return; const X0 = max(2, B.x0 - 2), X1 = min(N - 2, B.x1 + 3), Z0 = max(2, B.z0 - 2), Z1 = min(N - 2, B.z1 + 3);
    for (let j = Z0 - 1; j < Z1; j++) for (let i = X0 - 1; i < X1; i++) {
      const c = i + j * N, w = W[c], h = rock[c] + soil[c]; for (let d = 0; d < 2; d++) {
        const e = d ? c + N : c + 1, F = d ? fz : fx, v = W[e]; if (w + v < 1e-4) { F[c] = 0; continue; } const he = rock[e] + soil[e], kk = (k[c] + k[e]) / 2; let drive = kk * (h - he) + (k[c] > 0 && k[e] > 0 ? k[c] * w - k[e] * v : 0.45 * (w - v) + (kk > 0 ? k[c] * w - k[e] * v : 2.4 * (swell[e] - swell[c]) - kk * (h - he))) + (d ? tz[c] + tz[e] : tx[c] + tx[e]) / 2;
        if (w < 1e-4 && drive > 0) drive = 0; if (v < 1e-4 && drive < 0) drive = 0; const deep = drive > 0 ? min(w, 9) : min(v, 9); let q = F[c] * (1 - dt * (0.12 + 1.6 / (1 + deep * 14))) + dt * G * deep * drive; const cap = deep * 11; F[c] = q > cap ? cap : q < -cap ? -cap : q;
      }
    }
    for (let j = Z0 - 1; j < Z1; j++) for (let i = X0 - 1; i < X1; i++) { const c = i + j * N, out = max(0, fx[c]) + max(0, -fx[c - 1]) + max(0, fz[c]) + max(0, -fz[c - N]); if (out * dt > W[c]) { const s = W[c] / (out * dt); if (fx[c] > 0) fx[c] *= s; if (fx[c - 1] < 0) fx[c - 1] *= s; if (fz[c] > 0) fz[c] *= s; if (fz[c - N] < 0) fz[c - N] *= s; } }
    for (let j = Z0 - 1; j < Z1; j++) for (let i = X0 - 1; i < X1; i++) { const c = i + j * N; W[c] = max(0, W[c] + dt * (fx[c - 1] - fx[c] + fz[c - N] - fz[c])); }
    // ripples a metre across die quickly; without this, water falling hard on water stands up in spikes
    if (this.rough > 0) { this.rough -= dt; for (const F of [fx, fz]) for (let j = Z0; j < Z1; j++) for (let i = X0; i < X1; i++) { const c = i + j * N; if (F[c]) F[c] += 0.12 * ((F[c - 1] + F[c + 1] + F[c - N] + F[c + N]) / 4 - F[c]); } for (let j = Z0; j < Z1; j++) for (let i = X0; i < X1; i++) { const c = i + j * N, w = W[c]; if (w < 0.02) continue; for (const e of [c + 1, c + N]) { const v = W[e]; if (v < 0.02) continue; const d = rock[c] + soil[c] + w - rock[e] - soil[e] - v, q = max(-v * 0.2, min(w * 0.2, d * 0.21)); W[c] -= q; W[e] += q; } } }
  }
  // ---------------------------------------------------------------- land grows, or falls away
  // Each patch of changed Stone adds its share of a mountain, or takes its share of a crater, on top of whatever is
  // already there. So a crater in a mountain is a volcano, and an arrow leaves a range behind it.
  heaveUp(world, dt) {
    const { rock, soil, life, fresh, heave, k } = this, was = this.moved; if (was) for (let j = was.z0; j < was.z1; j++) heave.fill(0, was.x0 + j * N, was.x1 + j * N); this.moved = null; if (this.raw > 0) { this.raw -= dt; const f = 1 - dt * 0.22; for (let c = 0; c < N * N; c++) if (fresh[c] > 0) fresh[c] = fresh[c] < 0.01 ? 0 : fresh[c] * f; }
    for (const p of world.patches) {
      if (!(p.dg > 0)) continue; const up = p.laws.stone > 0, amt = abs(p.laws.stone) / 1.2, wild = p.laws.chaos > 0, size = min(1, (p.R * min(p.ax, p.az)) / [9, 28, 80][p.tier]), top = (up ? STONE.up : STONE.down)[p.tier] * amt * size ** 0.85, x0 = clamp(floor(p.x - p.far + HALF), 1, N - 1), x1 = clamp(floor(p.x + p.far + HALF) + 2, 1, N - 1), z0 = clamp(floor(p.z - p.far + HALF), 1, N - 1), z1 = clamp(floor(p.z + p.far + HALF) + 2, 1, N - 1), nx = x1 - x0, still = !p.path && !p.follow; if (nx < 1 || z1 <= z0) continue;
      let F = still && p.form; if (!F) { F = new Float32Array(nx * (z1 - z0)); const s = max(5, p.R * 0.42); for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const x = i - HALF + 0.5, z = j - HALF + 0.5, q = p.reach(x, z); if (q >= 1) continue; F[i - x0 + (j - z0) * nx] = up ? (1 - q) ** 1.22 * (0.60 + 0.75 * ridge(x / s + 3, z / s - 5, still ? 4 : 2, 71) * smooth(0, 0.3, q) + 0.40 * (1 - smooth(0, 0.3, q))) : q < 0.8 ? -(1 - (q / 0.8) ** 2.6) * (0.88 + 0.24 * noise(x / 4, z / 4, 73)) : STONE.rim * sin(((q - 0.8) / 0.2) * Math.PI) * (0.6 + 0.8 * noise(x / 5, z / 5, 74)); } if (still) p.form = F; }
      for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const f = F[i - x0 + (j - z0) * nx]; if (!f) continue; const c = i + j * N; let d = f * top * p.dg; if (wild) d *= p.pieceAt(i - HALF + 0.5, j - HALF + 0.5).k; if (d < 0) d *= clamp(k[c], 0, 1); else this.roof[c] += d * 0.75; const a = abs(d); rock[c] += d; heave[c] += p.sudden ? clamp(d / dt, -26, 26) : d / dt; if (a > 0.02) { fresh[c] = min(1, fresh[c] + a * 0.5); const s = soil[c] * min(0.5, a * 0.1); soil[c] -= s; rock[c] += s; if (!up) life[c] *= 1 - min(0.5, a * 0.12); } }
      const m = this.moved; this.moved = m ? { x0: min(m.x0, x0), x1: max(m.x1, x1), z0: min(m.z0, z0), z1: max(m.z1, z1) } : { x0, x1, z0, z1 }; this.raw = 30; this.rough = 3; world.rumble(p, top * p.dg / dt);
    }
  }
  // ---------------------------------------------------------------- Chaos: the ground comes apart, or falls into step
  box4(p) { return [clamp(floor(p.x - p.far + HALF), 1, N - 1), clamp(floor(p.x + p.far + HALF) + 2, 1, N - 1), clamp(floor(p.z - p.far + HALF), 1, N - 1), clamp(floor(p.z + p.far + HALF) + 2, 1, N - 1)]; }
  stir(x0, x1, z0, z1) { const m = this.moved; this.moved = m ? { x0: min(m.x0, x0), x1: max(m.x1, x1), z0: min(m.z0, z0), z1: max(m.z1, z1) } : { x0, x1, z0, z1 }; this.raw = 30; this.rough = 3; }
  unmake(world, dt) {
    const { rock, soil, water, fresh, heave, life, ord } = this, o = [0, 0, 0, 0]; for (const p of world.patches) {
      const C = p.laws.chaos; if (!C || p.w < 0.03 || p.age <= 0) continue; const [x0, x1, z0, z1] = this.box4(p), nx = x1 - x0, nz = z1 - z0, G = p.settleIn(), far = (i, j) => (G ? G.q[(j - G.z0) * G.nx + i - G.x0] : p.reach(i - HALF + 0.5, j - HALF + 0.5)); if (nx < 1 || nz < 1) continue; const jump = CHAOS.jump[p.tier] * abs(C), size = min(1, p.R / [9, 28, 80][p.tier]);
      // out of order: each piece jumps up or drops when it's dealt a new law, and now and then forgets what it's made of
      if (p.alone || C < 0) for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) {
        const q = far(i, j); if (q >= 0.99) continue; const x = i - HALF + 0.5, z = j - HALF + 0.5, s = p.w * (1 - smooth(0.88, 0.99, q)) * (C > 0 ? 1 : 0.55 * smooth(CHAOS.calm, CHAOS.calm + 0.06, q)); if (s < 0.05) continue; const K = G ? p.dealt(G.K[(j - G.z0) * G.nx + i - G.x0]) : p.pieceAt(x, z), t = ((p.age / CHAOS.keep + K.off) % 1) * CHAOS.keep; if (t > 0.6) continue; const c = i + j * N, d = K.up * jump * size * s * (dt / 0.6); rock[c] += d; if (d > 0) this.roof[c] += d * 0.75; heave[c] += d / dt; fresh[c] = min(0.8, fresh[c] + abs(d) * 0.25);
        if (C > 0 && t < dt && s > 0.5 && K.turn < 0.24) { if (water[c] > 0.2) { rock[c] += water[c]; water[c] = 0; fresh[c] = 1; world.flips = (world.flips || 0) + 1; } else if (rock[c] > -20) { const v = min(2.4, soil[c] + 2.4); rock[c] -= v; water[c] += v; life[c] *= 0.3; } if ((i + j) % 9 === 0) world.say({ type: "turn", at: [x, this.top(x, z) + 0.5, z] }); }
      }
      // in order: the ground settles into flat-topped, six-sided columns
      if (C < 0) { const a = p.step6 * max(0.7, size), st = a * 0.42, still = !p.path && !p.follow; let H = still && p.hex; if (!H) { H = { id: new Int32Array(nx * nz).fill(-1), goal: [], j: [] }; const m = new Map(); for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const x = i - HALF + 0.5, z = j - HALF + 0.5; if (far(i, j) > CHAOS.calm + 0.02) continue; hexAt(x, z, a, o); const key = o[2] * 4096 + o[3]; let n = m.get(key); if (n === undefined) { n = m.size; m.set(key, n); H.goal.push(null); H.j.push((hash(o[2], o[3], 77) - 0.5) * 1.7); } H.id[i - x0 + (j - z0) * nx] = n; } H.n = m.size; H.s = new Float64Array(H.n); H.c = new Float64Array(H.n); if (still) p.hex = H; }
        H.s.fill(0); H.c.fill(0); for (let j = z0, e = 0; j < z1; j++) for (let i = x0; i < x1; i++, e++) { const n = H.id[e]; if (n < 0) continue; const c = i + j * N; H.s[n] += rock[c] + soil[c]; H.c[n]++; } for (let n = 0; n < H.n; n++) { const v = H.s[n] / H.c[n]; if (H.goal[n] === null || abs(v - H.goal[n]) > st * 1.1) H.goal[n] = (Math.round(v / st) + H.j[n]) * st; }
        const k = min(1, dt * 2.6) * p.w; for (let j = z0, e = 0; j < z1; j++) for (let i = x0; i < x1; i++, e++) { const n = H.id[e]; if (n < 0) continue; const c = i + j * N, d = clamp((H.goal[n] - rock[c] - soil[c]) * k, -14 * dt, 14 * dt); if (abs(d) < 1e-5) continue; rock[c] += d; if (d > 0) heave[c] = max(heave[c], min(2.5, d / dt)); fresh[c] = min(0.35, fresh[c] + abs(d) * 0.06); } }
      this.stir(x0, x1, z0, z1); if (p.w > 0.5 && C > 0) world.quake = min(1, world.quake + dt * 0.35 * (p.tier + 1)); } void ord;
  }
  // ---------------------------------------------------------------- lava: runs slowly downhill, burns what it covers, and turns to rock
  spill(x, z, v) { const c = this.cell(x, z), i = c % N, j = floor(c / N); this.lava[c] += v; this.hot[c] = 1; const F = this.fire; this.fire = F ? { x0: min(F.x0, i), x1: max(F.x1, i), z0: min(F.z0, j), z1: max(F.z1, j) } : { x0: i, x1: i, z0: j, z1: j }; }
  molten(world, dt) {
    const F = this.fire; if (!F) return; const { lava, rock, soil, water, life, fresh, hot, k } = this, x0 = max(1, F.x0 - 1), x1 = min(N - 2, F.x1 + 1), z0 = max(1, F.z0 - 1), z1 = min(N - 2, F.z1 + 1); let a = N, b = -1, e = N, f = -1; for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const c = i + j * N; let v = lava[c]; if (v < 0.004) { if (v > 0) { rock[c] += v; lava[c] = 0; } continue; } if (i < a) a = i; if (i > b) b = i; if (j < e) e = j; if (j > f) f = j;
      const run = min(1, 0.25 + v * 0.7) * clamp(k[c], 0, 1.5); for (const q of [c + 1, c - 1, c + N, c - N]) { const d = rock[c] + soil[c] + v - rock[q] - soil[q] - lava[q]; if (d <= 0.05) continue; const m = min(v * 0.2, d * 0.10 * run); lava[q] += m; v -= m; if (hot[q] < hot[c]) hot[q] = hot[c]; }
      life[c] = 0; if (soil[c] > 0) { rock[c] += soil[c]; soil[c] = 0; } let set = dt * (0.03 + 0.03 * v); const w = water[c]; if (w > 0.01) { const g = min(w, dt * 1.6); set += g * 0.8; world.steamOff(c, g); } set = min(v, set); rock[c] += set; lava[c] = v - set; fresh[c] = 1; this.raw = 30; hot[c] = min(1, hot[c] + 0.02); }
    this.fire = b < 0 ? null : { x0: a, x1: b, z0: e, z1: f };
  }
  // ---------------------------------------------------------------- loosened land slides, if down leans
  settle(dt) {
    const B = this.lawful; if (!B) { if (this.anyLoose) { this.loose.fill(0); this.anyLoose = false; } return; } const { loose, firm, k } = this; let any = false; for (let j = B.z0; j < B.z1; j++) for (let i = B.x0; i < B.x1; i++) { const c = i + j * N, v = 1 - smooth(LOOSE - 0.35, LOOSE, 1 + firm[c]); loose[c] = v; if (v > 0.01) any = true; } if (!any && !this.anyLoose) { this.pack(dt, B); return; } this.anyLoose = any;
    if (any && this.leaning(B)) { this.jog = (this.jog + 1) % 7; this.creep(dt, B, 8, 21); this.creep(dt, B, 4, 9); this.creep(dt, B, 1, 1.6); } this.pack(dt, B); void k;
  }
  leaning(B) { const { loose, tx, tz } = this; for (let j = B.z0; j < B.z1; j += 4) for (let i = B.x0; i < B.x1; i += 4) { const c = i + j * N; if (loose[c] > 0.5 && hypot(tx[c], tz[c]) > 0.2) return true; } return false; }
  // One scale at a time: hillsides move in big slow steps, bumps in small quick ones. What leaves one block enters the next, so nothing is lost.
  creep(dt, B, s, D) {
    const { rock, soil, loose, k, tx, tz } = this, off = s > 1 ? (this.jog * 3) % s : 0, x0 = max(1, B.x0 - off), z0 = max(1, B.z0 - off), nx = floor((min(B.x1 + s, N - 1) - x0) / s), nz = floor((min(B.z1 + s, N - 1) - z0) / s); if (nx < 2 || nz < 2) return; const C = (this.coarse[s] ||= {}), n = nx * nz; if (!C.h || C.h.length < n) for (const q of ["h", "l", "kk", "x", "z", "d"]) C[q] = new Float32Array(n); C.d.fill(0); const a = s * s;
    for (let v = 0; v < nz; v++) for (let u = 0; u < nx; u++) { let h = 0, l = 0, g = 0, x = 0, z = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const c = x0 + u * s + i + (z0 + v * s + j) * N; h += rock[c] + soil[c]; l += loose[c]; g += k[c]; x += tx[c]; z += tz[c]; } const e = u + v * nx; C.h[e] = h / a; C.l[e] = l / a; C.kk[e] = g / a; C.x[e] = x / a; C.z[e] = z / a; }
    const m = min(0.23, (D * dt) / a); for (let v = 0; v < nz; v++) for (let u = 0; u < nx; u++) { const e = u + v * nx; for (let d = 0; d < 2; d++) { if (d ? v === nz - 1 : u === nx - 1) continue; const f = d ? e + nx : e + 1, L = min(C.l[e], C.l[f]); if (L < 0.02) continue; const g = clamp((C.kk[e] + C.kk[f]) / 2, -1, 1.6), t = (d ? C.z[e] + C.z[f] : C.x[e] + C.x[f]) / 2; let q = m * L * (max(0, g) * (C.h[e] - C.h[f]) + t * s * 0.55); q = clamp(q, -0.35 * s * dt * 9, 0.35 * s * dt * 9); C.d[e] -= q; C.d[f] += q; } }
    for (let v = 0; v < nz; v++) for (let u = 0; u < nx; u++) { const e = u + v * nx, q = C.d[e]; if (!q) continue; if (s === 1) { rock[x0 + u + (z0 + v) * N] += q; continue; } let t = 0; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) t += loose[x0 + u * s + i + (z0 + v * s + j) * N] + 0.02; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const c = x0 + u * s + i + (z0 + v * s + j) * N; rock[c] += (q * a * (loose[c] + 0.02)) / t; } }
  }
  // land that weighs more packs down, once
  pack(dt, B) { const { k, packed, rock, patchR } = this; if (!patchR) return; const lim = 0.05 * patchR; for (let j = B.z0; j < B.z1; j++) for (let i = B.x0; i < B.x1; i++) { const c = i + j * N, over = k[c] - 1.25; if (over <= 0) continue; const goal = over * lim * (0.75 + 0.5 * noise(i / 6, j / 6, 4)); if (packed[c] < goal) { const d = min(goal - packed[c], dt * (0.12 + 0.35 * (goal - packed[c]))); packed[c] += d; rock[c] -= d; } } }
  // ---------------------------------------------------------------- life
  live(dt) {
    const B = this.lawful; if (!B) return; const { life, grow, soil, water } = this; for (let j = max(1, B.z0); j < min(N - 1, B.z1); j++) for (let i = max(1, B.x0); i < min(N - 1, B.x1); i++) {
      const c = i + j * N, g = grow[c]; if (abs(g) < 0.02) continue; if (g > 0) { const near = (life[c - 1] + life[c + 1] + life[c - N] + life[c + N]) / 4, fit = water[c] > 0.4 ? 0.35 : 0.75 + 0.25 * min(1, soil[c] * 2), v = life[c]; life[c] = clamp(v + dt * g * (1.5 * v * (1 - v / fit) + 1.6 * max(0, near - v) + 0.05 * hash(i, j, 3) ** 4 * 6 * (v < fit ? 1 : 0)), 0, 1); } else life[c] = max(0, life[c] + dt * g * (0.16 + 0.55 * life[c]));
    }
  }
}
void cos; void sqrt;
