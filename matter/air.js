// air.js: the air in the room, as a grid of boxes half a metre across, each with a speed.
//
// Air can't be squashed much, so when it meets something it has to go round. The pressure that turns it aside is the
// same pressure that leans on the thing, so whatever the air loses, the thing gains. Nothing here knows what a wind
// spell is. A law may drive the air in a place (`wind`), or make it thicker (`thick`), and the rest follows.
const { floor, abs, max, sqrt } = Math;
export const E = 0.5, NX = 58, NY = 22, NZ = 34, WEIGHS = 1.2; // metres a box, boxes each way, kilograms a cubic metre at ordinary thickness
// one more box all round, so the edges need no special care: open air at the sides and top, the floor below
const SX = NX + 2, SZ = NZ + 2, up = SX * SZ, dz = SX, N = up * (NY + 2), OX = (-NX * E) / 2 - E, OZ = (-NZ * E) / 2 - E, OY = -E, at = (i, j, k) => (j * SZ + k) * SX + i, EVERY = 2, FLOOR = 1;
const box = (x, y, z) => { const i = floor((x - OX) / E), j = floor((y - OY) / E), k = floor((z - OZ) / E); return i < 1 || j < 1 || k < 1 || i > NX || j > NY || k > NZ ? -1 : at(i, j, k); };
export class Air {
  constructor() { this.v = [0, 1, 2].map(() => new Float32Array(N)); this.p = new Float32Array(N); this.awake = false; this.tick = 0; this.pushes = []; }
  /** one moment. Air is worked out every other moment, and its push lasts for both */
  step(dt, world) {
    const { laws, water } = world, stirred = laws.places.some((l) => l.set.wind || l.set.thick !== undefined); if (!stirred && !this.awake) { this.pushes = []; return; }
    if (this.tick++ % EVERY === 0) this.work(dt * EVERY, world, stirred);
    for (const [b, f] of this.pushes) if (b.part) world.push(b, world.where(b), [f[0] * dt, f[1] * dt, f[2] * dt], dt);
    if (this.wet) { const { v, m } = water; for (const [list, f] of this.wet) { let kg = 0; for (const q of list) kg += m[q]; for (const q of list) for (let a = 0; a < 3; a++) v[q * 3 + a] += (f[a] * dt) / kg; } }
  }
  work(dt, world, stirred) {
    const { v, p } = this, [U, V, W] = v, { dial, laws, water } = world, full = new Int32Array(N), who = [null, null], push = [null, null], blow = this.blow || (this.blow = new Float32Array(N * 3)), thick = this.thick || (this.thick = new Float32Array(N).fill(1)); full.fill(FLOOR, 0, up);
    if (laws.version !== this.version) { this.version = laws.version; blow.fill(0); thick.fill(1); this.driven = new Uint8Array(N); if (stirred) for (let j = 1; j <= NY; j++) for (let k = 1; k <= NZ; k++) for (let i = 1; i <= NX; i++) { const q = at(i, j, k); laws.at([OX + (i + 0.5) * E, OY + (j + 0.5) * E, OZ + (k + 0.5) * E], null, dial); if (dial.blown) { this.driven[q] = 1; for (let a = 0; a < 3; a++) blow[q * 3 + a] = dial.wind[a]; } thick[q] = dial.thick; } } const { driven } = this;
    // what's in the way: a box belongs to the block whose middle is in it, or to the water filling it
    for (const part of world.parts) for (const b of part.blocks) { const c = world.where(b), q = box(c[0], c[1], c[2]); if (q < 0) continue; if (full[q]) { const o = who[full[q]]; if (o.b.kg >= b.kg) continue; } full[q] = who.push({ b, u: part.rooted ? [0, 0, 0] : world.speed(part.v, part.w, part.q, b.l, part.com) }) - 1; push.push([0, 0, 0]); }
    if (water.n) { const X = water.x, drops = new Map(); for (let d = 0; d < water.n; d++) { const q = box(X[d * 3], X[d * 3 + 1], X[d * 3 + 2]); if (q < 0 || full[q]) continue; const l = drops.get(q); l ? l.push(d) : drops.set(q, [d]); } for (const [q, l] of drops) if (l.length > 1) { const u = [0, 0, 0]; for (const d of l) for (let a = 0; a < 3; a++) u[a] += water.v[d * 3 + a] / l.length; full[q] = who.push({ drops: l, u }) - 1; push.push([0, 0, 0]); } }
    // carried along by itself: each box takes the speed of the air that has just arrived there. Then the law drives it
    const OU = U.slice(), OV = V.slice(), OW = W.slice(), fine = dt / max(1, ((this.most || 0) * dt) / (E * 1.6)), s = fine / E, // fast air may not jump over whole boxes, so its clock runs finer. It swirls slower than it should, but pushes just as hard
       take = 1 - Math.exp(-dt * 1.4), calm = Math.exp(-dt * 0.35); let most = 0;
    for (let j = 1; j <= NY; j++) for (let k = 1; k <= NZ; k++) for (let i = 1, q = at(1, j, k); i <= NX; i++, q++) {
      const w = full[q]; if (w) { const u = who[w].u; U[q] = u[0]; V[q] = u[1]; W[q] = u[2]; continue; } let x = i - OU[q] * s, y = j - OV[q] * s, z = k - OW[q] * s, a, b, c; if (x < 0.5 || z < 0.5 || y > NY + 0.5 || x > NX + 0.5 || z > NZ + 0.5) { if (driven[q]) { a = blow[q * 3]; b = blow[q * 3 + 1]; c = blow[q * 3 + 2]; } else { a = OU[q] * 0.9; b = OV[q] * 0.9; c = OW[q] * 0.9; } }
      else { if (y < 0.5) y = 0.5; const xi = x | 0, yi = y | 0, zi = z | 0, fx = x - xi, fy = y - yi, fz = z - zi, g = (yi * SZ + zi) * SX + xi, h = g + up, gx = 1 - fx, a0 = (1 - fy) * (1 - fz), a1 = (1 - fy) * fz, a2 = fy * (1 - fz), a3 = fy * fz, w0 = gx * a0, w1 = fx * a0, w2 = gx * a1, w3 = fx * a1, w4 = gx * a2, w5 = fx * a2, w6 = gx * a3, w7 = fx * a3, g2 = g + dz, h2 = h + dz; a = OU[g] * w0 + OU[g + 1] * w1 + OU[g2] * w2 + OU[g2 + 1] * w3 + OU[h] * w4 + OU[h + 1] * w5 + OU[h2] * w6 + OU[h2 + 1] * w7; b = OV[g] * w0 + OV[g + 1] * w1 + OV[g2] * w2 + OV[g2 + 1] * w3 + OV[h] * w4 + OV[h + 1] * w5 + OV[h2] * w6 + OV[h2 + 1] * w7; c = OW[g] * w0 + OW[g + 1] * w1 + OW[g2] * w2 + OW[g2 + 1] * w3 + OW[h] * w4 + OW[h + 1] * w5 + OW[h2] * w6 + OW[h2 + 1] * w7; }
      if (driven[q]) { const t = q * 3; a += (blow[t] - a) * take; b += (blow[t + 1] - b) * take; c += (blow[t + 2] - c) * take; } else { a *= calm; b *= calm; c *= calm; } U[q] = a; V[q] = b; W[q] = c; const m = a * a + b * b + c * c; if (m > most) most = m;
    }
    for (const A of v) { for (let j = 1; j <= NY; j++) { for (let k = 0; k < SZ; k++) { const q = at(0, j, k); A[q] = A[q + 1]; A[q + SX - 1] = A[q + SX - 2]; } for (let i = 0; i < SX; i++) { const q = at(i, j, 0), r = at(i, j, SZ - 1); A[q] = A[q + dz]; A[r] = A[r - dz]; } } for (let i = 0, q = at(0, NY + 1, 0); i < up; i++, q++) A[q] = A[q - up]; for (let i = 0; i < up; i++) A[i] = A === V ? 0 : A[i + up]; }
    // what doesn't fit has to go somewhere: find the pressure that sends it round
    const div = this.div || (this.div = new Float32Array(N)), one = this.one || (this.one = new Float32Array(N)), open = new Float32Array(N).fill(1); for (let q = 0; q < N; q++) if (full[q]) { open[q] = 0; p[q] = 0; }
    for (let j = 1; j <= NY; j++) for (let k = 1; k <= NZ; k++) for (let i = 1, q = at(1, j, k); i <= NX; i++, q++) { if (full[q]) { one[q] = 0; continue; } const a = U[q], b = V[q], c = W[q]; const r = full[q + 1] ? U[q + 1] : 0.5 * (a + U[q + 1]), l = full[q - 1] ? U[q - 1] : 0.5 * (a + U[q - 1]), t = full[q + up] ? V[q + up] : 0.5 * (b + V[q + up]), d = full[q - up] ? V[q - up] : 0.5 * (b + V[q - up]), f = full[q + dz] ? W[q + dz] : 0.5 * (c + W[q + dz]), g = full[q - dz] ? W[q - dz] : 0.5 * (c + W[q - dz]); div[q] = r - l + t - d + f - g; const n = open[q + 1] + open[q - 1] + open[q + up] + open[q - up] + open[q + dz] + open[q - dz]; one[q] = n ? 1.7 / n : 0; }
    for (let r = 0; r < 12; r++) for (let odd = 0; odd < 2; odd++) for (let j = 1; j <= NY; j++) for (let k = 1; k <= NZ; k++) for (let i = 1 + ((j + k + odd) & 1), q = at(i, j, k), e = at(NX, j, k); q <= e; q += 2) { const w = one[q]; if (w !== 0) p[q] = p[q] * -0.7 + (p[q - 1] + p[q + 1] + p[q - dz] + p[q + dz] + p[q - up] + p[q + up] - div[q]) * w; }
    // that pressure turns the air, and leans on whatever it's against. A box that's full hands it to its owner
    const lean = (WEIGHS * E * E * E) / fine; for (let j = 1; j <= NY; j++) for (let k = 1; k <= NZ; k++) for (let i = 1, q = at(1, j, k); i <= NX; i++, q++) { if (full[q]) continue; const P = p[q], L = P * lean * thick[q]; let l = p[q - 1], r = p[q + 1], b = p[q - up], t = p[q + up], g = p[q - dz], f = p[q + dz], w; if ((w = full[q - 1])) { push[w][0] -= L; l = P; } if ((w = full[q + 1])) { push[w][0] += L; r = P; } if ((w = full[q - up])) { if (w > 1) push[w][1] -= L; b = P; } if ((w = full[q + up])) { push[w][1] += L; t = P; } if ((w = full[q - dz])) { push[w][2] -= L; g = P; } if ((w = full[q + dz])) { push[w][2] += L; f = P; } U[q] -= 0.5 * (r - l); V[q] -= 0.5 * (t - b); W[q] -= 0.5 * (f - g); }
    this.pushes = []; this.wet = []; for (let w = 2; w < who.length; w++) { const o = who[w], f = push[w]; if (o.b) { const c = world.where(o.b), d = laws.places.length ? laws.at(c, null, dial) : null; if (d && d.thick > 1) for (let a = 0; a < 3; a++) f[a] -= WEIGHS * d.thick * o.b.s ** 3 * d.down[a]; } if (abs(f[0]) + abs(f[1]) + abs(f[2]) < 0.5) continue; if (o.b) this.pushes.push([o.b, f]); else this.wet.push([o.drops, f]); }
    this.awake = stirred || most > 0.16; if (!this.awake) { v.forEach((a) => a.fill(0)); p.fill(0); this.pushes = []; this.wet = null; } this.most = sqrt(most);
  }
  /** how the air is moving at a point */
  along(x, y, z) { const q = this.awake ? box(x, y, z) : -1; return q < 0 ? [0, 0, 0] : [this.v[0][q], this.v[1][q], this.v[2][q]]; }
  save() { return this.awake ? { most: this.most, v: this.v.map((a) => a.slice()), p: this.p.slice(), tick: this.tick, pushes: [...this.pushes], wet: this.wet } : { tick: this.tick }; }
  restore(s) { this.awake = !!s.v; this.v.forEach((a, i) => (s.v ? a.set(s.v[i]) : a.fill(0))); s.p ? this.p.set(s.p) : this.p.fill(0); this.tick = s.tick; this.most = s.most || 0; this.pushes = s.pushes ? [...s.pushes] : []; this.wet = s.wet || null; this.version = -1; }
}
