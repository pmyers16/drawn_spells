// law.js — the laws of a place, and what a sigil does to them.
//
// Every point in the valley has its own answer to eight questions:
//   gravity    which way is down, and how strongly      1 is ordinary, -1 is up
//   stone      how high the land stands, how firmly     0 is ordinary
//   life       how readily life spreads                 0 is ordinary
//   pressure   how hard everything pushes outward       0 is ordinary, -1 is no air at all
//   void       how much nothing lies between things     pushed apart, or drawn into a hole
//   space      which age the place belongs to           a tear, into Before or After
//   chaos      how far things are from order            every piece its own law, or a perfect lattice
//   lightning  how much charge lies between sky and ground   a bolt down, or many small ones up
//
// A cast makes a Patch: a part of the valley where one or more of those answers is different. A patch
// never touches a thing. Land, water, trees and bodies ask what the law is where they are, and obey.
//
// Where patches overlap: different laws all hold at once, and changes to the same law add up, to a limit.
const { min, max, abs, sin, cos, PI, atan2, sqrt, floor } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
export const clamp = (v, a, b) => max(a, min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = (x, z, s = 0) => { let h = (x * 374761393 + z * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// How much each core changes its law, at full strength.
export const CHANGE = { gravity: 2, stone: 1.2, life: 1, pressure: 1, void: 1, space: 1, chaos: 1, lightning: 1 };
export const LAWS = Object.keys(CHANGE);
export const LIMIT = { up: 1.6, down: 4, firm: 1.6, life: 1.6 };
// What one, two and three rings reach, in metres and seconds.
export const RING = { R: [9, 28, 80], H: [12, 27, 52], rise: [0.9, 1.8, 3.4], hold: [6, 10, 17], fall: [1, 1.7, 2.8] };
// Stone: how high a mountain stands and how deep a crater goes, in metres, and how long either takes.
export const STONE = { up: [11, 27, 58], down: [6, 15, 31], rim: 0.17, T: [0.9, 2.2, 6] };
// Void: how big a hole is, how high it hangs, and how hard it pulls. Raised, it pushes instead.
// One law and then another: how long the first has to take hold before the second begins, and what each more line adds.
export const THEN = { after: [2.8, 4.6, 7.8], more: 2 };
export const HOLE = { r: [1.1, 2.9, 7], y: [4.2, 10.5, 24], pull: 3.4, swirl: 0.3, push: 3.4 };
// Pressure: how long it builds, how deep it reaches for magma, how fast it throws things (m/s), and what keeps coming (parcels a second).
export const PRESSURE = { build: [1.1, 2.1, 3.6], reach: [9, 24, 60], v: [15, 30, 44], pour: [40, 160, 420] };
// Space: how tall and wide a tear stands, how far ahead After is (seconds), and how much of the old sea there is (parcels).
export const TEAR = { tall: [12, 32, 60], wide: [3.4, 12, 25], ahead: [6, 9, 12], sea: [420, 3600, 9500], pull: 1.9 };
// Chaos: how big a piece is, how long it keeps one law, how far it can jump. Lowered: how far apart the columns stand.
export const CHAOS = { piece: [3.4, 7, 13], keep: 2.7, jump: [1.6, 4, 8], pull: 2.1, step: [2.4, 4.2, 7], calm: 0.76 };
export const EDGE = 0.14, CROWN = 0.2, LIP = 0.05; // how soft the side is, how far the top curves down, how soft the top is

// The six-sided lattice everything falls into where Chaos is lowered. The nearest place in it, `a` metres between places.
export function hexAt(x, z, a, out) { const h = a * 0.8660254, j = Math.round(z / h); let best = 1e9, bi = 0, bj = 0; for (let e = -1; e <= 1; e++) { const J = j + e, off = J & 1 ? 0.5 : 0, i = Math.round(x / a - off), dx = x - (i + off) * a, dz = z - J * h, d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; bj = J; } } out[0] = (bi + (bj & 1 ? 0.5 : 0)) * a; out[1] = bj * h; out[2] = bi; out[3] = bj; return out; }

export const GRID = 256; // cells across the valley, a metre each
let NEXT = 1;
export class Patch {
  // laws: { gravity: ±, stone: ±, … }  amounts already signed and scaled
  constructor(o) {
    Object.assign(this, { x: 0, z: 0, y: 0, R: 9, H: 12, lean: 0, dir: [1, 0], turn: 0, seg: [0, 0], ax: 1, az: 1, rot: 0, rag: 0, seed: 1, rise: 1, hold: 6, fall: 1, wait: 0, again: 0, laws: {}, path: null, follow: null, sill: null, tier: 0, hole: null, tear: null, old: null, sudden: false }, o);
    this.id = NEXT++; this.age = -this.wait; this.w = 0; this.peak = 0; this.done = false; this.ending = false; this.grown = 0; this.dg = 0; this.built = 0; this.aim(); const { laws: L, tier } = this, small = this.small || 1;
    // Void lowered is a hole. `store` is what it has taken, by kind; `to` is the hole that gives it back, if there is one.
    if (L.void < 0) { const k = min(1.1, -L.void) * small; this.hole = { x: this.x, y: this.y + HOLE.y[tier] * small, z: this.z, r: HOLE.r[tier] * k, R: 0, store: [0, 0, 0, 0], bodies: [], to: null, gives: false }; }
    // Space is a tear. Lowered, it opens on Before and `sea` pours out. Raised, it opens on After, and `late` holds what's on its way.
    if (L.space) this.tear = { past: L.space < 0, x: this.x, z: this.z, y: this.y, tall: TEAR.tall[tier] * small, wide: TEAR.wide[tier] * min(1.1, abs(L.space)) * small, open: 0, sea: L.space < 0 ? floor(TEAR.sea[tier] * abs(L.space) * small * small) : 0, late: [], water: new Map(), wet: 0, flash: 0 };
    if (L.chaos || this.old?.chaos) { this.piece = CHAOS.piece[tier] * max(0.6, small); this.step6 = CHAOS.step[tier]; this.cells = new Map(); }
    this.alone = Object.keys(L).length === 1;
  }
  static reset(n = 1) { NEXT = n; } static next() { return NEXT; }
  aim() {
    const c = cos(this.rot), s = sin(this.rot), a = 1 / (this.R * this.ax), b = 1 / (this.R * this.az); this.m = [c * a, s * a, -s * b, c * b]; // world to patch
    this.long = this.seg[0] ** 2 + this.seg[1] ** 2; this.far = this.R * max(this.ax, this.az) * (1 + this.rag) + sqrt(this.long);
    // Gravity's change, as a pull to add to the ordinary one. A lean tips the whole result over, twice as far as the drawing leans.
    const g = this.laws.gravity || 0, v = -1 - g, t = this.lean * 1.15; this.pull = g ? [this.dir[0] * sin(t) * abs(v), v * cos(t) + 1, this.dir[1] * sin(t) * abs(v)] : [0, 0, 0];
  }
  step(dt, bodies) {
    if (this.sill) { if (!bodies.some((b) => !b.gone && !b.inside && hypot(b.p[0] - this.x, b.p[2] - this.z) < this.R)) return; this.age = -this.sill.delay; this.sill = null; }
    this.age += dt; const t = this.age; if (this.path && t > 0) { const u = min(1, t / this.path.T), k = 4 * u * (1 - u); this.x = this.path.a[0] + (this.path.b[0] - this.path.a[0]) * u + this.path.side[0] * k; this.z = this.path.a[1] + (this.path.b[1] - this.path.a[1]) * u + this.path.side[1] * k; }
    if (this.follow && !this.follow.gone && !this.follow.inside) { this.x = this.follow.p[0]; this.z = this.follow.p[2]; }
    const end = this.rise + this.hold; if (t <= 0) this.w = 0; else if (t < end) this.w = smooth(0, this.rise, t); else { this.ending = true; this.w = 1 - smooth(end, end + this.fall, t); if (t >= end + this.fall && !this.full()) { if (this.again > 0) { this.again--; this.age = -0.6; this.ending = false; this.grown = 0; this.built = 0; this.blown = 0; this.shut = false; this.marked = 0; if (this.hole) this.hole.burst = false; if (this.tear?.past) this.tear.sea = floor(TEAR.sea[this.tier] * 0.6); } else this.done = true; } }
    this.peak = max(this.peak, this.w); if (this.hole) this.hole.R = this.hole.r * (this.full() ? max(0.5, this.w) : this.w); if (this.laws.stone) this.heave(dt);
    const T = this.tear; if (T) { T.flash = max(0, T.flash - dt * 1.4); T.open = max(this.w, T.flash * 0.6); if (this.path || this.follow) { T.x = this.x; T.z = this.z; } }
  }
  full() { const h = this.hole, T = this.tear; return (!!h && (h.store.some((n) => n > 0) || h.bodies.length > 0)) || (!!T && (T.late.length > 0 || T.wet > 0)); }
  // how much of its height the land gains this step. A travelling one spreads it along the way; a square keeps it coming, slowly, to double.
  heave(dt) { const t = this.age, T = this.sudden ? 0.3 : STONE.T[this.tier]; if (t <= 0 || this.ending) { this.dg = 0; return; } let g; if (this.path) g = t < this.path.T ? this.grown + (dt * this.path.speed) / this.R : this.grown; else if (this.follow) g = min(2, this.grown + dt * 0.3); else g = t < T ? (t / T) ** 1.35 : this.hold === Infinity ? min(2, 1 + (t - T) * 0.06) : 1; this.dg = max(0, g - this.grown); this.grown = max(this.grown, g); }
  release() { if (this.age < this.rise + this.hold) { this.w = smooth(0, this.rise, this.age); this.hold = max(0, this.age - this.rise); this.again = 0; if (this.age < this.rise) { this.age = this.rise; } } }
  // A law that stays put remembers how far every cell is from its middle, and which piece it's in.
  settleIn() { if (this.path || this.follow || this.grid) return this.grid; const h = GRID / 2, x0 = clamp(floor(this.x - this.far + h), 0, GRID), x1 = clamp(floor(this.x + this.far + h) + 2, 0, GRID), z0 = clamp(floor(this.z - this.far + h), 0, GRID), z1 = clamp(floor(this.z + this.far + h) + 2, 0, GRID), nx = max(0, x1 - x0), nz = max(0, z1 - z0), q = new Float32Array(nx * nz), K = this.laws.chaos ? new Array(nx * nz).fill(null) : null; for (let j = 0, e = 0; j < nz; j++) for (let i = 0; i < nx; i++, e++) { const x = i + x0 - h + 0.5, z = j + z0 - h + 0.5; q[e] = this.reach(x, z); if (K && q[e] < 1) K[e] = this.pieceAt(x, z); } return (this.grid = { x0, z0, nx, nz, q, K }); }
  // 0 in the middle, 1 at the edge
  reach(x, z) {
    let dx = x - this.x, dz = z - this.z; if (this.long) { const u = clamp((dx * this.seg[0] + dz * this.seg[1]) / this.long, 0, 1); dx -= this.seg[0] * u; dz -= this.seg[1] * u; }
    const m = this.m, a = m[0] * dx + m[1] * dz, b = m[2] * dx + m[3] * dz; let q = sqrt(a * a + b * b); if (this.rag) { const t = atan2(b, a), s = this.seed; q *= 1 + this.rag * (0.5 * sin(3 * t + s) + 0.3 * sin(7 * t + s * 2.3) + 0.2 * sin(13 * t + s * 4.1)); } return q;
  }
  ceiling(q) { return this.y + this.H * (1 - CROWN * q * q); }
  weight(x, y, z) { if (this.w <= 0 || abs(x - this.x) > this.far || abs(z - this.z) > this.far) return 0; const q = (this.q = this.reach(x, z)); return this.height(q, y); }
  height(q, y) { if (q >= 1) return 0; const s = 1 - smooth(1 - EDGE, 1, q), top = this.ceiling(q), l = this.H * LIP; return y >= top + l ? 0 : y <= top - l ? s * this.w : s * this.w * (1 - smooth(top - l, top + l, y)); }
  pieceAt2(x, z) { const c = this.piece, s = this.seed * 0.7; return [floor(x / c + 0.42 * sin((z / c) * 1.7 + s)), floor(z / c + 0.42 * sin((x / c) * 1.9 + s * 1.3))]; }
  // ---- Chaos. The place comes apart into pieces with crooked edges. Which piece is this, and what has it been dealt? The
  // deal comes from the drawing, so the same drawing always deals the same hands, and a slightly different one doesn't.
  pieceAt(x, z) { const c = this.piece, s = this.seed * 0.7, u = x / c + 0.42 * sin((z / c) * 1.7 + s), v = z / c + 0.42 * sin((x / c) * 1.9 + s * 1.3), i = floor(u), j = floor(v), key = (i + 512) * 1024 + j + 512, t = max(0, this.age) / CHAOS.keep; let K = this.cells.get(key); if (!K) { const off = hash(i, j, this.seed + 9); K = { i, j, off, deal: -1, dir: [0, -1, 0], k: 0, up: 0, h: 0 }; this.cells.set(key, K); } return this.dealt(K, t); }
  dealt(K, t = max(0, this.age) / CHAOS.keep) { const { i, j } = K, deal = floor(t + K.off); if (deal !== K.deal) { K.deal = deal; const S = this.seed * 31 + deal * 7, a = hash(i, j, S + 1) * 2 * PI, y = hash(i, j, S + 2) * 2 - 1, q = sqrt(1 - y * y), g = CHAOS.pull * (0.55 + 0.6 * hash(i, j, S + 3)); K.dir[0] = cos(a) * q * g; K.dir[1] = y * g; K.dir[2] = sin(a) * q * g; const r = hash(i, j, S + 4); K.k = r < 0.5 ? -1.5 + r : 0.5 + r; K.life = hash(i, j, S + 5); K.turn = hash(i, j, S + 6); K.up = hash(i, j, S + 7) * 2 - 1; } return K; }
}

// The ordinary law, and the law at a point. `out` is reused so nothing is allocated in the inner loops.
export const ordinary = () => ({ x: 0, y: -1, z: 0, firm: 0, life: 0, press: 0, order: 0, wild: 0, a: 1, by: null, any: false, dg: 0, ds: 0, dt: 0, grip: 0 });
export function lawAt(patches, x, y, z, out, without = null, cell = -1) {
  let gx = 0, gy = 0, gz = 0, sx = 0, sy = 0, sz = 0, grip = 0, tx = 0, tz = 0, ty = 0, cx = 0, cy = 0, cz = 0, f = 0, l = 0, pr = 0, ord = 0, wild = 0, any = false; out.by = null;
  for (let i = 0; i < patches.length; i++) {
    const p = patches[i], L = p.laws, h = p.hole, T = p.tear; if (p.w <= 0) continue;
    if (h && !h.gives && !p.ending && without !== "void") { // everything in reach is drawn to the hole, and round it
      const dx = h.x - x, dy = h.y - y, dz = h.z - z, d2 = dx * dx + dy * dy + dz * dz, d = d2 < p.R * p.R ? sqrt(d2) : 1e9; if (d < p.R && d > 1e-3) { any = true; const a = (HOLE.pull * -L.void * p.w * (1 - max(d, h.r) / p.R) ** 1.15) / d, c = (a * HOLE.swirl * d) / (hypot(dx, dz) + 1); sx += dx * a - dz * c; sy += dy * a; sz += dz * a + dx * c; grip += a * d; } }
    if (T && !T.past && !p.ending && without !== "space") { // After has no air. Whatever is near is drawn to the tear
      const dx = T.x - x, dz = T.z - z, over = max(0, y - T.y - T.tall), d2 = dx * dx + dz * dz + over * over, r = p.R; if (d2 < r * r && d2 > 0.04) { any = true; const d = sqrt(d2), a = (TEAR.pull * L.space * p.w * (1 - d / r) ** 0.8) / d; tx += dx * a; tz += dz * a; ty -= over * a; } }
    const G = cell < 0 ? null : p.grid; let w = 0, q = 1, e9 = 0; if (G) { const i = (cell % GRID) - G.x0, j = ((cell / GRID) | 0) - G.z0; if (i < 0 || j < 0 || i >= G.nx || j >= G.nz) continue; e9 = j * G.nx + i; q = G.q[e9]; if (q >= 1) continue; w = p.height(q, y); } else { w = p.weight(x, y, z); q = p.q; } if (w <= 0) continue; any = true;
    // Chaos: each piece deals its own hand. On its own it deals a pull. With another law, it deals out that one, more or less of it, or the other way up.
    let g = 1, c = L.chaos ? (L.chaos > 0 ? L.chaos : -L.chaos * smooth(CHAOS.calm, CHAOS.calm + 0.08, q) * 0.8) : 0, K = null; if (without === "chaos") c = 0; else if (L.chaos) { if (L.chaos < 0) { const o = -L.chaos * w * (1 - smooth(CHAOS.calm - 0.05, CHAOS.calm + 0.02, q)); if (o > ord) { ord = o; out.a = p.step6; out.by = p; } } if (c > 0.02) { K = G ? p.dealt(G.K[e9]) : p.pieceAt(x, z); const v = w * min(1, c); wild = max(wild, v); if (p.alone || L.chaos < 0) { cx += K.dir[0] * v; cy += (K.dir[1] + 1) * v; cz += K.dir[2] * v; if (p.alone && L.chaos > 0) l += (K.life > 0.8 ? 1.2 : K.life < 0.14 ? -1.2 : 0) * v; } else g = K.k; } }
    if (L.gravity && without !== "gravity") { const e = K && g !== 1 ? 1 : 0, P = p.pull; if (e) { gx += w * K.dir[0]; gy += w * (K.dir[1] + 1); gz += w * K.dir[2]; } else { gx += w * P[0]; gy += w * P[1]; gz += w * P[2]; } } if (p.turn && L.gravity && without !== "gravity") { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz) || 1; gx += (-dz / d) * p.turn * 0.7 * w; gz += (dx / d) * p.turn * 0.7 * w; }
    if (L.void > 0 && without !== "void") { let dx = x - p.x, dz = z - p.z; if (p.long) { const u = clamp((dx * p.seg[0] + dz * p.seg[1]) / p.long, 0, 1); dx -= p.seg[0] * u; dz -= p.seg[1] * u; } const d = hypot(dx, dz) || 1e-3, a = (HOLE.push * L.void * g * w * min(1, d / (0.1 * p.R))) / d; sx += dx * a; sz += dz * a; }
    if (L.stone && without !== "stone") f += w * L.stone * g; if (L.life && without !== "life") l += w * L.life * g; if (L.pressure && without !== "pressure") pr += w * L.pressure;
  }
  out.dg = any ? hypot(gx, gy, gz) : 0; out.ds = any ? hypot(sx, sy, sz) : 0; out.dt = any ? hypot(tx, ty, tz) : 0; gx += sx + tx + cx; gy += sy + ty + cy - 1; gz += sz + tz + cz;
  if (any) { gy = min(gy, LIMIT.up); const g = hypot(gx, gy, gz), m = LIMIT.down; if (g > m) { gx *= m / g; gy *= m / g; gz *= m / g; } f = clamp(f, -LIMIT.firm, LIMIT.firm); l = clamp(l, -LIMIT.life, LIMIT.life); pr = clamp(pr, -1.4, 1.4); }
  out.grip = grip; out.x = gx; out.y = gy; out.z = gz; out.firm = f; out.life = l; out.press = pr; out.order = ord; out.wild = wild; out.any = any; return out;
}
// Which law is pressing hardest here, for the things that can refuse one.
export function strongest(o) { const d = [["gravity", o.dg / CHANGE.gravity], ["void", o.ds / 2], ["space", o.dt / 1.5], ["stone", abs(o.firm) / CHANGE.stone], ["life", abs(o.life) / CHANGE.life], ["pressure", abs(o.press)], ["chaos", max(o.order, o.wild) * 1.1]]; d.sort((a, b) => b[1] - a[1]); return d[0][1] > 0.12 ? d[0][0] : null; }
export const LOOSE = 0.35; // land holds until its firmness falls under this
