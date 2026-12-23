// law.js — the laws of a place, and what a sigil does to them.
//
// Every point in the valley has its own answer to four questions:
//   down     which way is down, and how strongly      (Gravity)   1 is ordinary, -1 is up
//   stone    how high the land stands, and how firmly (Stone)     0 is ordinary
//   life     how readily life spreads                 (Life)      0 is ordinary
//   space    how close together things are            (Space)     pushed apart, or drawn into a hole
//
// A cast makes a Patch: a part of the valley where one or more of those answers is different. A patch
// never touches a thing. Land, water, trees and bodies ask what the law is where they are, and obey.
//
// Where patches overlap: different laws all hold at once, and changes to the same law add up, to a limit.
const { min, max, abs, sin, cos, PI, atan2, exp, sqrt } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
export const clamp = (v, a, b) => max(a, min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// How much each core changes its law, at full strength.
export const CHANGE = { gravity: 2, force: 1.2, bloom: 1, span: 1 };
export const LAWS = Object.keys(CHANGE);
export const LIMIT = { up: 1.6, down: 4, firm: 1.6, life: 1.6 };
// What one, two and three rings reach, in metres and seconds.
export const RING = { R: [9, 28, 80], H: [12, 27, 52], rise: [0.9, 1.8, 3.4], hold: [6, 10, 17], fall: [1, 1.7, 2.8] };
// Stone: how high a mountain stands and how deep a crater goes, in metres, and how long either takes.
export const STONE = { up: [11, 27, 58], down: [6, 15, 31], rim: 0.17, T: [0.9, 2.2, 6] };
// Space: how big a hole is, how high it hangs, and how hard it pulls. Raised, it pushes instead.
export const HOLE = { r: [1.1, 2.9, 7], y: [4.2, 10.5, 24], pull: 3.4, swirl: 0.3, push: 2.4 };
export const EDGE = 0.14, CROWN = 0.2, LIP = 0.05; // how soft the side is, how far the top curves down, how soft the top is

let NEXT = 1;
export class Patch {
  // laws: { gravity: ±, force: ±, … }  amounts already signed and scaled
  constructor(o) {
    Object.assign(this, { x: 0, z: 0, y: 0, R: 9, H: 12, lean: 0, dir: [1, 0], turn: 0, seg: [0, 0], ax: 1, az: 1, rot: 0, rag: 0, seed: 1, rise: 1, hold: 6, fall: 1, wait: 0, again: 0, laws: {}, path: null, follow: null, sill: null, tier: 0, hole: null }, o);
    this.id = NEXT++; this.age = -this.wait; this.w = 0; this.peak = 0; this.done = false; this.ending = false; this.grown = 0; this.dg = 0; this.aim();
    // Space lowered is a hole. `store` is what it has taken; `to` is the hole that gives it back, if there is one.
    if (this.laws.span < 0) { const k = min(1.1, -this.laws.span) * (this.small || 1); this.hole = { x: this.x, y: this.y + HOLE.y[this.tier] * (this.small || 1), z: this.z, r: HOLE.r[this.tier] * k, R: 0, store: [0, 0], bodies: [], to: null, gives: false }; }
  }
  static reset(n = 1) { NEXT = n; } static next() { return NEXT; }
  aim() {
    const c = cos(this.rot), s = sin(this.rot), a = 1 / (this.R * this.ax), b = 1 / (this.R * this.az); this.m = [c * a, s * a, -s * b, c * b]; // world to patch
    this.long = this.seg[0] ** 2 + this.seg[1] ** 2; this.far = this.R * max(this.ax, this.az) * (1 + this.rag) + sqrt(this.long);
    // Gravity's change, as a pull to add to the ordinary one. A lean tips the whole result over, twice as far as the drawing leans.
    const g = this.laws.gravity || 0, v = -1 - g, t = this.lean * 1.15; this.pull = g ? [this.dir[0] * sin(t) * abs(v), v * cos(t) + 1, this.dir[1] * sin(t) * abs(v)] : [0, 0, 0];
  }
  step(dt, bodies) {
    if (this.sill) { if (!bodies.some((b) => !b.gone && hypot(b.p[0] - this.x, b.p[2] - this.z) < this.R)) return; this.age = -this.sill.delay; this.sill = null; }
    this.age += dt; const t = this.age; if (this.path && t > 0) { const u = min(1, t / this.path.T), k = 4 * u * (1 - u); this.x = this.path.a[0] + (this.path.b[0] - this.path.a[0]) * u + this.path.side[0] * k; this.z = this.path.a[1] + (this.path.b[1] - this.path.a[1]) * u + this.path.side[1] * k; }
    if (this.follow && !this.follow.gone) { this.x = this.follow.p[0]; this.z = this.follow.p[2]; }
    const end = this.rise + this.hold; if (t <= 0) this.w = 0; else if (t < end) this.w = max(this.ending ? 0 : 0, smooth(0, this.rise, t)); else { this.ending = true; this.w = 1 - smooth(end, end + this.fall, t); if (t >= end + this.fall && !this.full()) { if (this.again > 0) { this.again--; this.age = -0.6; this.ending = false; this.grown = 0; if (this.hole) this.hole.burst = false; } else this.done = true; } }
    this.peak = max(this.peak, this.w); if (this.hole) this.hole.R = this.hole.r * (this.full() ? max(0.5, this.w) : this.w); if (this.laws.force) this.heave(dt);
  }
  full() { const h = this.hole; return !!h && (h.store[0] > 0 || h.store[1] > 0 || h.bodies.length > 0); }
  // how much of its height the land gains this step. A travelling one spreads it along the way; a square keeps it coming, slowly, to double.
  heave(dt) { const t = this.age, T = STONE.T[this.tier]; if (t <= 0 || this.ending) { this.dg = 0; return; } let g; if (this.path) g = t < this.path.T ? this.grown + (dt * this.path.speed) / this.R : this.grown; else if (this.follow) g = min(2, this.grown + dt * 0.3); else g = t < T ? (t / T) ** 1.35 : this.hold === Infinity ? min(2, 1 + (t - T) * 0.06) : 1; this.dg = max(0, g - this.grown); this.grown = max(this.grown, g); }
  release() { if (this.age < this.rise + this.hold) { this.w = smooth(0, this.rise, this.age); this.hold = max(0, this.age - this.rise); this.again = 0; if (this.age < this.rise) { this.age = this.rise; } } }
  // 0 in the middle, 1 at the edge
  reach(x, z) {
    let dx = x - this.x, dz = z - this.z; if (this.long) { const u = clamp((dx * this.seg[0] + dz * this.seg[1]) / this.long, 0, 1); dx -= this.seg[0] * u; dz -= this.seg[1] * u; }
    const m = this.m, a = m[0] * dx + m[1] * dz, b = m[2] * dx + m[3] * dz; let q = sqrt(a * a + b * b); if (this.rag) { const t = atan2(b, a), s = this.seed; q *= 1 + this.rag * (0.5 * sin(3 * t + s) + 0.3 * sin(7 * t + s * 2.3) + 0.2 * sin(13 * t + s * 4.1)); } return q;
  }
  ceiling(q) { return this.y + this.H * (1 - CROWN * q * q); }
  weight(x, y, z) { if (this.w <= 0 || abs(x - this.x) > this.far || abs(z - this.z) > this.far) return 0; const q = this.reach(x, z); if (q >= 1) return 0; const s = 1 - smooth(1 - EDGE, 1, q), top = this.ceiling(q), l = this.H * LIP; return y >= top + l ? 0 : y <= top - l ? s * this.w : s * this.w * (1 - smooth(top - l, top + l, y)); }
}

// The ordinary law, and the law at a point. `out` is reused so nothing is allocated in the inner loops.
export const ordinary = () => ({ x: 0, y: -1, z: 0, firm: 0, life: 0, any: false, dg: 0, ds: 0 });
export function lawAt(patches, x, y, z, out, without = null) {
  let gx = 0, gy = 0, gz = 0, sx = 0, sy = 0, sz = 0, f = 0, l = 0, any = false;
  for (let i = 0; i < patches.length; i++) {
    const p = patches[i], L = p.laws, h = p.hole; if (p.w <= 0) continue;
    if (h && !h.gives && !p.ending && without !== "span") { // everything in reach is drawn to the hole, and round it
      const dx = h.x - x, dy = h.y - y, dz = h.z - z, d2 = dx * dx + dy * dy + dz * dz, d = d2 < p.R * p.R ? sqrt(d2) : 1e9; if (d < p.R && d > 1e-3) { any = true; const a = (HOLE.pull * -L.span * p.w * (1 - max(d, h.r) / p.R) ** 1.15) / d, c = (a * HOLE.swirl * d) / (hypot(dx, dz) + 1); sx += dx * a - dz * c; sy += dy * a; sz += dz * a + dx * c; } }
    const w = p.weight(x, y, z); if (w <= 0) continue; any = true;
    if (without !== "gravity") { gx += w * p.pull[0]; gy += w * p.pull[1]; gz += w * p.pull[2]; if (p.turn) { const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz) || 1; gx += (-dz / d) * p.turn * 0.7 * w; gz += (dx / d) * p.turn * 0.7 * w; } }
    if (L.span > 0 && without !== "span") { let dx = x - p.x, dz = z - p.z; if (p.long) { const u = clamp((dx * p.seg[0] + dz * p.seg[1]) / p.long, 0, 1); dx -= p.seg[0] * u; dz -= p.seg[1] * u; } const d = hypot(dx, dz) || 1e-3, a = (HOLE.push * L.span * w * min(1, d / (0.1 * p.R))) / d; sx += dx * a; sz += dz * a; }
    if (L.force && without !== "force") f += w * L.force; if (L.bloom && without !== "bloom") l += w * L.bloom;
  }
  out.dg = any ? hypot(gx, gy, gz) : 0; out.ds = any ? hypot(sx, sy, sz) : 0; gx += sx; gy += sy - 1; gz += sz;
  if (any) { const g = hypot(gx, gy, gz), m = gy > 0 ? LIMIT.up : LIMIT.down; if (g > m) { gx *= m / g; gy *= m / g; gz *= m / g; } f = clamp(f, -LIMIT.firm, LIMIT.firm); l = clamp(l, -LIMIT.life, LIMIT.life); }
  out.x = gx; out.y = gy; out.z = gz; out.firm = f; out.life = l; out.any = any; return out;
}
// Which law is pressing hardest here, for the things that can refuse one.
export function strongest(o) { const d = [["gravity", o.dg / CHANGE.gravity], ["span", o.ds / 2], ["force", abs(o.firm) / CHANGE.force], ["bloom", abs(o.life) / CHANGE.bloom]]; d.sort((a, b) => b[1] - a[1]); return d[0][1] > 0.12 ? d[0][0] : null; }
export const LOOSE = 0.35; // land holds until its firmness falls under this
void exp; void PI;
