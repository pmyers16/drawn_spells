// land.js — the valley: bedrock, loose earth, water and life, one square metre to a cell.
//
// The land has no idea what a spell is. Each step it looks up the law in every cell and does what the
// law says: water runs down whichever way down is, land grows or falls away where Stone says so, land that
// weighs three times as much packs down, and what's alive spreads or shrivels.
import { LOOSE, STONE, clamp, smooth } from "./law.js";
const { min, max, abs, sin, cos, exp, sqrt, floor } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
export const N = 256, HALF = N / 2, LEVEL = -1.2; // metres across; how high the lake stands
const hash = (x, z, s = 0) => { let h = (x * 374761393 + z * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export { hash };
export function noise(x, z, s = 0) { const i = floor(x), j = floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), p = hash(i, j, s), q = hash(i + 1, j, s), r = hash(i, j + 1, s), t = hash(i + 1, j + 1, s); return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v; }
export const fbm = (x, z, o = 4, s = 0) => { let v = 0, a = 0.5; for (let i = 0; i < o; i++) { v += a * noise(x, z, s + i); x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; a *= 0.5; } return v; };
export const ridge = (x, z, o = 5, s = 0) => { let v = 0, a = 0.5; for (let i = 0; i < o; i++) { v += a * (1 - abs(2 * noise(x, z, s + i) - 1)); x = x * 2.07 + 3.3; z = z * 2.07 - 5.9; a *= 0.5; } return v; };
export const LEDGE = { x: -4, z: 88, y: 21 }; // where Ravyn stands
// The shape of the valley. It carries on past the grid, so the mountains round it join up.
export function shape(x, z) {
  const r = hypot(x * 0.92, z), rim = smooth(92, 168, r), wild = fbm(x / 34 + 40, z / 34 + 40, 4), fine = fbm(x / 9, z / 9, 3, 9);
  let y = 1.6 + (wild - 0.5) * 5 + (fine - 0.5) * 0.9 + 0.035 * hypot(x + 12, z + 34);
  const lx = x + 12, lz = z + 34, lake = hypot(lx, lz * 1.12) / (36 + 7 * (noise(x / 15, z / 15, 3) - 0.5) + 5 * sin(Math.atan2(lz, lx) * 2 + 0.7)); y -= 9.5 * exp(-(lake ** 3.2) * 0.9); // the lake's bowl
  const hill = hypot(x - 62, (z + 30) * 1.1) / 40; y += 30 * exp(-(hill ** 2) * 2.1) * (0.72 + 0.55 * ridge(x / 26, z / 26, 4, 21)); // the hill
  const step = hypot((x - LEDGE.x) / 15, (z - LEDGE.z - 13) / 18.5) + (noise(x / 5, z / 5, 14) - 0.5) * 0.12, crag = 1 - smooth(0.86, 1.16, step); y = y * (1 - crag) + (LEDGE.y + (fine - 0.5) * 0.5 * smooth(5, 12, hypot(x - LEDGE.x, z - LEDGE.z))) * crag; // the ledge
  const open = z < 0 ? exp(-(((x + 34) / (66 + 0.1 * r)) ** 2)) : 0, high = 16 + 58 * ridge(x / 70 + 9, z / 70 + 2, 5, 33) * smooth(100, 230, r); y += rim * high * (1 - 0.9 * open) - open * rim * 3; return y;
}
const clone = () => new Float32Array(N * N);
export class Land {
  constructor() {
    this.rock = clone(); this.soil = clone(); this.water = clone(); this.fx = clone(); this.fz = clone(); this.life = clone(); this.packed = clone(); this.fresh = clone(); this.heave = clone(); this.loose = clone();
    // the law in every cell, at the surface
    this.k = new Float32Array(N * N).fill(1); this.tx = clone(); this.tz = clone(); this.firm = clone(); this.grow = clone(); this.lawful = null;
    this.swell = clone(); this.rough = 0; this.coarse = {}; this.jog = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - HALF + 0.5, z = j - HALF + 0.5, y = shape(x, z), sl = hypot(shape(x + 1, z) - y, shape(x, z + 1) - y), c = i + j * N, hill = hypot(x - 62, z + 30), bare = smooth(0.2, 0.7, sl) + (1 - smooth(30, 46, hill)) * 0.95, s = max(0, (1 - bare) * (0.6 + 1.7 * noise(x / 13, z / 13, 5)));
      this.soil[c] = s < 0.2 ? 0 : s; this.rock[c] = y - this.soil[c]; this.water[c] = hypot(x + 12, z + 34) < 60 ? max(0, LEVEL - y) : 0; this.life[c] = clamp(0.1 * noise(x / 7, z / 7, 8) + 0.28 * exp(-abs(y - LEVEL - 0.5) * 1.1) * (hypot(x + 12, z + 34) < 62 ? 1 : 0), 0, 1) * (s > 0.2 ? 1 : 0.3);
    }
    this.box = { x0: 0, z0: 0, x1: N, z1: N };
  }
  cell(x, z) { return clamp(floor(x + HALF), 0, N - 1) + clamp(floor(z + HALF), 0, N - 1) * N; }
  // bilinear height of the solid ground
  top(x, z) { const u = clamp(x + HALF - 0.5, 0, N - 1.001), v = clamp(z + HALF - 0.5, 0, N - 1.001), i = floor(u), j = floor(v), a = u - i, b = v - j, c = i + j * N, H = (q) => this.rock[q] + this.soil[q]; return (H(c) * (1 - a) + H(c + 1) * a) * (1 - b) + (H(c + N) * (1 - a) + H(c + N + 1) * a) * b; }
  slope(x, z) { return [(this.top(x + 1, z) - this.top(x - 1, z)) / 2, (this.top(x, z + 1) - this.top(x, z - 1)) / 2]; }
  depth(x, z) { return this.water[this.cell(x, z)]; }
  // add a mound of so many cubic metres
  heap(x, z, r, vol, where = this.rock) { const i0 = clamp(floor(x - r + HALF), 0, N - 1), i1 = clamp(floor(x + r + HALF), 0, N - 1), j0 = clamp(floor(z - r + HALF), 0, N - 1), j1 = clamp(floor(z + r + HALF), 0, N - 1); let t = 0; for (const go of [0, 1]) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = hypot(i - HALF + 0.5 - x, j - HALF + 0.5 - z) / r, w = q < 1 ? (1 - q * q) ** 1.6 : 0; if (!go) t += w; else if (t > 0) where[i + j * N] += (w / t) * vol; } if (t <= 0) where[this.cell(x, z)] += vol; }

  // ---------------------------------------------------------------- what the law is, cell by cell
  read(world) {
    const { patches } = world, o = world.o, dirty = this.lawful; if (dirty) { for (let j = dirty.z0; j < dirty.z1; j++) { const a = dirty.x0 + j * N, b = dirty.x1 + j * N; this.k.fill(1, a, b); this.tx.fill(0, a, b); this.tz.fill(0, a, b); this.firm.fill(0, a, b); this.grow.fill(0, a, b); } this.lawful = null; }
    const on = patches.filter((p) => p.w > 0.002); if (!on.length) return; if (on.some((p) => p.laws.gravity || p.laws.span || p.laws.force)) this.rough = 3; const B = { x0: N, z0: N, x1: 0, z1: 0 }; for (const p of on) { B.x0 = min(B.x0, floor(p.x - p.far + HALF)); B.x1 = max(B.x1, floor(p.x + p.far + HALF) + 2); B.z0 = min(B.z0, floor(p.z - p.far + HALF)); B.z1 = max(B.z1, floor(p.z + p.far + HALF) + 2); } B.x0 = clamp(B.x0, 0, N); B.x1 = clamp(B.x1, 0, N); B.z0 = clamp(B.z0, 0, N); B.z1 = clamp(B.z1, 0, N);
    for (let j = B.z0; j < B.z1; j++) for (let i = B.x0; i < B.x1; i++) { const c = i + j * N; world.law(i - HALF + 0.5, this.rock[c] + this.soil[c] + this.water[c] * 0.5, j - HALF + 0.5, o); if (!o.any) continue; this.k[c] = -o.y; this.tx[c] = o.x; this.tz[c] = o.z; this.firm[c] = o.firm; this.grow[c] = o.life; } this.lawful = B;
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
      if (!(p.dg > 0)) continue; const up = p.laws.force > 0, amt = abs(p.laws.force) / 1.2, size = min(1, (p.R * min(p.ax, p.az)) / [9, 28, 80][p.tier]), top = (up ? STONE.up : STONE.down)[p.tier] * amt * size ** 0.85, x0 = clamp(floor(p.x - p.far + HALF), 1, N - 1), x1 = clamp(floor(p.x + p.far + HALF) + 2, 1, N - 1), z0 = clamp(floor(p.z - p.far + HALF), 1, N - 1), z1 = clamp(floor(p.z + p.far + HALF) + 2, 1, N - 1), nx = x1 - x0, still = !p.path && !p.follow; if (nx < 1 || z1 <= z0) continue;
      let F = still && p.form; if (!F) { F = new Float32Array(nx * (z1 - z0)); const s = max(5, p.R * 0.42); for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const x = i - HALF + 0.5, z = j - HALF + 0.5, q = p.reach(x, z); if (q >= 1) continue; F[i - x0 + (j - z0) * nx] = up ? (1 - q) ** 1.22 * (0.60 + 0.75 * ridge(x / s + 3, z / s - 5, still ? 4 : 2, 71) * smooth(0, 0.3, q) + 0.40 * (1 - smooth(0, 0.3, q))) : q < 0.8 ? -(1 - (q / 0.8) ** 2.6) * (0.88 + 0.24 * noise(x / 4, z / 4, 73)) : STONE.rim * sin(((q - 0.8) / 0.2) * Math.PI) * (0.6 + 0.8 * noise(x / 5, z / 5, 74)); } if (still) p.form = F; }
      for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) { const f = F[i - x0 + (j - z0) * nx]; if (!f) continue; const c = i + j * N, d = f * top * p.dg * (f < 0 ? clamp(k[c], 0, 1) : 1), a = abs(d); rock[c] += d; heave[c] += d / dt; if (a > 0.02) { fresh[c] = min(1, fresh[c] + a * 0.5); const s = soil[c] * min(0.5, a * 0.1); soil[c] -= s; rock[c] += s; if (!up) life[c] *= 1 - min(0.5, a * 0.12); } }
      const m = this.moved; this.moved = m ? { x0: min(m.x0, x0), x1: max(m.x1, x1), z0: min(m.z0, z0), z1: max(m.z1, z1) } : { x0, x1, z0, z1 }; this.raw = 30; this.rough = 3; world.rumble(p, top * p.dg / dt);
    }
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
