// world.js — the valley, moving. A sigil comes in, patches of changed law come out, and everything in
// the valley obeys whatever law it finds itself in. There is no code here for any particular spell.
import { Patch, lawAt, ordinary, clamp, smooth, CHANGE, RING, LOOSE, HOLE } from "./law.js"; import { Land, N, HALF, hash, noise, LEDGE, LEVEL } from "./land.js"; import { Flight, WATER, EARTH, VOL, MOST } from "./flight.js"; import { Shard, Dummy, shards } from "./bodies.js";
const { min, max, abs, sin, cos, PI, exp, sqrt, floor } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
export const DT = 1 / 30, HELD = 3; // three standing laws at once; a fourth lets the oldest go
export const LAW_OF = { gravity: "gravity", force: "force", bloom: "bloom", span: "span" };

export class World {
  constructor({ dummies = true } = {}) {
    Patch.reset(); this.t = 0; this.id = 1; this.o = ordinary(); this.q = ordinary(); this.patches = []; this.land = new Land(); this.air = new Flight(this); this.shards = []; this.dummies = []; this.events = []; this.owed = new Float32Array(N * N); this.casts = []; this.standingLaws = []; this.quake = 0;
    this.sites(); this.plant(); if (dummies) this.muster();
    this.caster = { p: [LEDGE.x, this.land.top(LEDGE.x, LEDGE.z), LEDGE.z], o: [LEDGE.x, this.land.top(LEDGE.x, LEDGE.z), LEDGE.z], v: [0, 0, 0], h: 1.7, want: [0, 0], face: PI, law: ordinary(), spent: { gravity: 0, force: 0, bloom: 0, span: 0 }, up: false };
  }
  say(e) { this.events.push(e); if (this.events.length > 400) this.events.shift(); const c = this.casts[this.casts.length - 1]; if (c && e.who) (c.fates[e.type] ||= new Set()).add(e.who.id); }
  law(x, y, z, o = this.q) { return lawAt(this.patches, x, y, z, o); }
  // the law that loosened this is still in force?
  loosens(id) { const p = this.patches.find((q) => q.id === id); return !!p && !(p.ending && 1 + p.w * p.laws.force > LOOSE); }
  looseBy(x, y, z) { let best = 0, m = 0.1; for (const p of this.patches) if (p.laws.force < 0) { const w = p.weight(x, y, z); if (w > m) { m = w; best = p.id; } } return best; }
  standing(x, z) { return this.land.top(x, z); }

  // ---------------------------------------------------------------- holes. One alone keeps what it takes, and throws it all back out when it
  // closes. If a second opens, whatever the first takes comes out of the second.
  holeAt(x, y, z, slack = 0) { for (const p of this.patches) { const h = p.hole; if (h && !h.gives && !p.ending && h.R > 0.3 && hypot(x - h.x, y - h.y, z - h.z) < h.R + slack) return p; } return null; }
  swallow(p, thing) { thing.inside = p; thing.v = [0, 0, 0]; thing.p = [p.hole.x, p.hole.y, p.hole.z]; thing.o = [...thing.p]; p.hole.bodies.push(thing); if (thing.kind) { thing.state = "swallowed"; this.say({ type: "swallowed", at: [...thing.p], who: thing }); } else this.say({ type: "gulp", at: [...thing.p] }); }
  joined() { const H = this.patches.filter((p) => p.hole && !p.done); for (const p of H) if (!p.paired && p.age > 0) { p.paired = true; const first = H.find((q) => q !== p && q.paired && !q.hole.gives && !q.hole.to && !q.ending); if (first) { first.hole.to = p; p.hole.gives = true; } } for (const p of H) if (p.hole.to && (p.hole.to.done || p.hole.to.ending)) p.hole.to = null; }
  give(dt) {
    this.joined(); for (const p of this.patches) { const h = p.hole; if (!h) continue; if (p.path || p.follow) { const y = this.land.top(p.x, p.z) + this.land.depth(p.x, p.z) + HOLE.y[p.tier]; h.x = p.x; h.z = p.z; h.y += (y - h.y) * min(1, dt * 3); } if (!h.to && !p.ending) continue;
      const out = h.to ? h.to.hole : h, throwIt = h.to ? 5 : 11, R = max(0.6, out.R); let n = h.to ? 260 : 700; for (const kind of [WATER, EARTH]) while (h.store[kind] > 0 && n-- > 0) { const s = h.store[kind] * 13 + kind * 7 + floor(this.t * 30) * 977, t = hash(s, 1) * 2 * PI, u = h.to ? hash(s, 2) * 1.1 - 0.9 : hash(s, 2) * 1.3 - 0.3, q = sqrt(max(0, 1 - min(1, u * u))), v = throwIt * (0.6 + 0.9 * hash(s, 3)), r = R * (0.75 + 0.3 * hash(s, 4)); if (!this.air.add(kind, out.x + cos(t) * q * r, out.y + u * r, out.z + sin(t) * q * r, cos(t) * q * v, u * v, sin(t) * q * v)) break; h.store[kind]--; }
      if (h.bodies.length && (this.t - (h.last || 0) > (h.to ? 0.3 : 0.07))) { h.last = this.t; const b = h.bodies.shift(), t = hash(b.id, 31) * 2 * PI, v = throwIt * (0.6 + 0.7 * hash(b.id, 32)); b.inside = null; b.p = [out.x + cos(t) * (R + (b.r || 1)), out.y + (h.to ? -0.3 : 0.4) * R, out.z + sin(t) * (R + (b.r || 1))]; b.o = [...b.p]; b.v = [cos(t) * v, h.to ? 0 : v * 0.8, sin(t) * v]; if (b.kind) { b.state = "lifted"; this.say({ type: "through", at: [...b.p], who: b }); } else { b.age = 1; this.shards.push(b); } }
    }
  }
  // the noise a growing mountain makes: shaking, dust round its foot, loose rock thrown off
  rumble(p, speed) { this.quake = min(1, this.quake + 0.02 + 0.006 * p.R * p.dg * 6); const n = p.tier + 1, up = p.laws.force > 0; for (let i = 0; i < n; i++) { const s = floor(this.t * 30) * 17 + i * 131 + p.id, t = hash(s, 41) * 2 * PI, q = up ? 0.25 + 0.7 * hash(s, 42) : 0.7 + 0.3 * hash(s, 42), u = p.long ? hash(s, 43) : 0, x = p.x + p.seg[0] * u + cos(t) * p.R * q, z = p.z + p.seg[1] * u + sin(t) * p.R * q; if (abs(x) > 118 || abs(z) > 118) continue; const y = this.land.top(x, z); if (hash(s, 44) < 0.5) this.say({ type: "heave", at: [x, y, z], r: p.R * 0.12 }); if (up && hash(s, 45) < 0.55 && this.air.n < MOST * 0.9 && this.air.add(EARTH, x, y + 0.6, z, cos(t) * (2 + 5 * hash(s, 46)), min(16, speed * 0.7) * (0.6 + 0.6 * hash(s, 47)) + 3, sin(t) * (2 + 5 * hash(s, 46)))) this.land.rock[this.land.cell(x, z)] -= VOL; } }

  // ---------------------------------------------------------------- where the land would break, if it broke
  sites() { this.joints = []; const put = (gap, lo, hi, deep, share, s) => { for (let j = 0; j * gap < 232; j++) for (let i = 0; i * gap < 232; i++) { if (hash(i, j, s + 5) > share) continue; const x = -116 + (i + (j % 2 ? 0.5 : 0) + (hash(i, j, s) - 0.5) * 0.5) * gap, z = -116 + (j + (hash(i, j, s + 1) - 0.5) * 0.5) * gap, r = lo + (hi - lo) * hash(i, j, s + 2) ** 1.6; this.joints.push({ x, z, r, D: r * (deep + 0.5 * hash(i, j, s + 3)), big: gap > 8, wait: hash(i, j, s + 4), t: 0, seed: floor(hash(i, j, s + 6) * 9999) + 1, used: 0 }); } }; put(12.5, 4.4, 9.2, 0.8, 1, 40); put(5.2, 0.8, 2.3, 0.65, 0.42, 60); }
  tearUp(dt) {
    const on = this.patches.filter((p) => p.w > 0.05 && (p.laws.gravity < 0 || (p.hole && !p.hole.gives && !p.ending))); if (!on.length) return; const { land, o } = this; let left = 3; for (const s of this.joints) {
      if (!left || this.shards.length > 150) return; if (!on.some((p) => abs(s.x - p.x) < p.far && abs(s.z - p.z) < p.far)) continue; if (hypot(s.x - this.caster.p[0], s.z - this.caster.p[2]) < 9 + s.r) continue; const y = land.top(s.x, s.z); this.law(s.x, y + 0.5, s.z, o); if (o.y <= 0.05) { s.t = 0; continue; }
      // it comes away when the pull upward is more than what holds it. Loose earth is held by half its weight, bedrock by one and four tenths of it.
      const firm = max(0, 1 + o.firm), soft = firm < LOOSE, c = land.cell(s.x, s.z), hold = s.big ? 1.4 * firm : 0.5 * firm; if (o.y <= hold || (!s.big && (land.soil[c] < 0.3 || land.water[c] > 0.3))) { s.t = 0; continue; } if (this.t < s.used) continue; s.t += dt * (0.6 + 0.4 * o.y); if (s.t < 0.35 + s.wait * (s.big ? 4.6 : 6.5)) continue;
      left--; s.used = this.t + 14; s.t = 0; const S = new Shard(this, s.x, s.z, s.r, s.D, s.seed, s.big ? (soft ? this.looseBy(s.x, y, s.z) : 0) : soft ? this.looseBy(s.x, y, s.z) : null); if (S.by === null) S.by = 0; if (S.vol < 0.3) continue; this.shards.push(S); for (const T of this.trees) if (!T.on && T.g > 0.05 && hypot(T.x - s.x, T.z - s.z) < s.r * 0.8) { T.on = S; T.rx = T.x - s.x; T.rz = T.z - s.z; T.ry = land.top(T.x, T.z); S.trees.push(T); } for (const T of S.trees) T.ry = this.topOf(S, T.rx, T.rz); this.say({ type: "rip", at: [s.x, y, s.z], r: s.r }); this.quake = min(1, this.quake + s.r * 0.03);
    }
  }
  topOf(S, x, z) { const t = Math.atan2(z, x), q = clamp(hypot(x, z) / S.edge(t), 0, 1) * S.R, i = ((Math.round((t / (2 * PI)) * S.A) % S.A) + S.A) % S.A, j = Math.round(q); return S.top[(j * S.A + i) * 2]; }

  // ---------------------------------------------------------------- trees that could be
  plant() { this.trees = []; const g = 4.6; for (let j = 0; j < 46; j++) for (let i = 0; i < 46; i++) { const x = -104 + (i + (hash(i, j, 70) - 0.5) * 0.85) * g, z = -104 + (j + (hash(i, j, 71) - 0.5) * 0.85) * g, y = this.land.top(x, z), [a, b] = this.land.slope(x, z); if (hypot(a, b) > 0.8 || y < LEVEL + 0.4 || hypot(x - LEDGE.x, z - LEDGE.z) < 9 || hypot(x, z) > 112) continue; const c = this.land.cell(x, z), rich = min(1, 0.35 + this.land.soil[c]); if (hash(i, j, 72) > 0.42 + 0.5 * rich) continue; this.trees.push({ x, z, g: 0, max: 0.55 + 0.45 * hash(i, j, 73) * rich + 0.15, kind: floor(hash(i, j, 74) * 3), spin: hash(i, j, 75) * 6.28, base: [0, 1, 0], tip: [0, 1, 0], on: null, late: hash(i, j, 76) * 0.45 }); } }
  forest(dt) {
    const { land, o } = this; for (const T of this.trees) {
      if (!this.patches.some((p) => p.laws.bloom && p.w > 0.02)) return; const at = this.treeAt(T); this.law(at[0], at[1] + 1.5, at[2], o); if (abs(o.life) < 0.05) continue; const c = land.cell(T.x, T.z), v = T.on ? 1 : land.life[c]; if (o.life < 0) { if (T.g > 0) { T.g = max(0, T.g - dt * 0.3 * -o.life); T.dead = min(1, (T.dead || 0) + dt * 0.8); if (T.g === 0) this.say({ type: "wither", at }); } continue; } T.dead = 0; if (T.on && T.g < 0.05) continue; if (v < 0.3 + T.late || (!T.on && land.water[c] > 0.35)) continue; const g = hypot(o.x, o.y, o.z) || 1, up = [-o.x / g, -o.y / g, -o.z / g]; if (up[1] < 0.1) continue; if (T.g === 0) this.say({ type: "sprout", at });
      const was = T.g; T.g = min(1, T.g + dt * o.life * 0.3 * (1.06 - T.g)); const k = min(1, dt * 1.1) * (T.g < 0.99 ? 1 : 0); if (was < 0.2) for (let i = 0; i < 3; i++) T.base[i] += (up[i] - T.base[i]) * (was === 0 ? 1 : k * 2); for (let i = 0; i < 3; i++) T.tip[i] += (up[i] - T.tip[i]) * (was === 0 ? 1 : k);
    }
  }
  treeAt(T) { if (!T.on) return [T.x, this.land.top(T.x, T.z), T.z]; const S = T.on; return [S.p[0] + T.rx, S.p[1] + T.ry, S.p[2] + T.rz]; }

  // ---------------------------------------------------------------- water and mud leave the ground where up is down
  rise(dt) {
    const { land, air, owed } = this, B = land.lawful, begin = 0.84 - 0.22 * smooth(0, 6, max(0, ...this.patches.filter((p) => p.laws.gravity < 0 || p.hole).map((p) => p.age))), spout = this.patches.some((p) => p.hole && !p.hole.gives && !p.ending) && !this.patches.some((p) => p.laws.gravity < 0); if (B) for (let j = max(2, B.z0); j < min(N - 2, B.z1); j++) for (let i = max(2, B.x0); i < min(N - 2, B.x1); i++) {
      const c = i + j * N, up = -land.k[c]; if (up <= 0.02) { if (land.swell[c]) land.swell[c] = max(0, land.swell[c] - dt * 1.6); continue; } const w = land.water[c]; if (w > 0.02) { // it comes up in columns that wander, fed by the water round them; the last of it lifts off everywhere
        const x = i - HALF + 0.5, z = j - HALF + 0.5, n = noise(x / 11 + this.t * 0.05, z / 11 - this.t * 0.04, 12) + 0.16 * (noise(x / 3.5, z / 3.5 + this.t * 0.3, 15) - 0.5), rope = max(smooth(begin, begin + 0.15, n), smooth(0.35, 0.9, up - 1.02) , spout ? smooth(0.25, 0.75, up) : 0), thin = w < 1.2 ? 0.55 : 0.05; land.swell[c] += (rope - land.swell[c]) * min(1, dt * 2.2); const s = land.swell[c]; this.leave(WATER, c, x, z, min(w * 0.6, dt * up * (7.5 * s * s + thin)), land.rock[c] + land.soil[c] + w + s * s * 5 * hash(c, floor(this.t * 30), 4), 2 + 5 * up * s); }
      else if (land.loose[c] > 0.5) { const x = i - HALF + 0.5, z = j - HALF + 0.5, rope = noise(x / 5 + 9, z / 5 + this.t * 0.1, 13) ** 4 * 2.2; if (this.air.n < MOST * 0.8) this.leave(EARTH, c, x, z, dt * up * rope * 0.22, land.rock[c] + land.soil[c], 1 + 2 * up); }
    }
    void air; void owed;
  }
  leave(kind, c, x, z, amount, y, vy) { const { land, owed, air } = this; if (amount <= 0) return; if (kind === WATER) { owed[c] += amount; if (owed[c] < VOL) { return; } const from = [c, c - 1, c + 1, c - N, c + N, c - N - 1, c - N + 1, c + N - 1, c + N + 1]; let need = VOL; for (const q of from) need -= min(need, land.water[q]); if (need > 0.001) { owed[c] = VOL * 0.9; return; } if (!this.jot(kind, x, y, z, vy)) { owed[c] = VOL; return; } need = VOL; const all = from.reduce((s, q) => s + land.water[q], 0), take = min(land.water[c], VOL); land.water[c] -= take; need -= take; const rest = all - take; if (need > 0) for (const q of from) if (q !== c) land.water[q] -= (land.water[q] / rest) * need; owed[c] -= VOL; } else { owed[c] += amount; if (owed[c] < VOL) return; if (!this.jot(kind, x, y, z, vy, this.looseBy((c % N) - HALF + 0.5, land.rock[c], floor(c / N) - HALF + 0.5))) return; for (const q of [c, c - 1, c + 1, c - N, c + N]) land.rock[q] -= VOL / 5; owed[c] -= VOL; } void air; }
  jot(kind, x, y, z, vy, by = 0) { const s = this.air.n * 7 + floor(this.t * 30) * 131; return this.air.add(kind, x + hash(s, 1) - 0.5, y, z + hash(s, 2) - 0.5, (hash(s, 3) - 0.5) * 1.2, vy * (0.8 + 0.4 * hash(s, 4)), (hash(s, 5) - 0.5) * 1.2, by); }
  landed(kind, x, y, z, speed) { if (speed > 5) { this.splashes = (this.splashes || 0) + 1; if (this.splashes % 5 === 0) this.say({ type: kind === WATER ? "splash" : "dust", at: [x, y, z], k: speed }); } }

  // ---------------------------------------------------------------- the dummies on the plain
  add(kind, x, z, way = null) { const d = new Dummy(this, kind, x, z, way && hypot(...way) ? way : null); if (way && !hypot(...way)) d.home.still = true; this.dummies.push(d); return d; }
  muster() { this.dummies = []; const P = [["walker", 8, 34, [1, 0]], ["walker", 11, 36.5, [1, 0]], ["walker", 8, 39, [1, 0]], ["walker", 26, 20, [-0.8, 0.6]], ["walker", 29, 18, [-0.8, 0.6]], ["walker", 33, 30, [0.3, 1]], ["walker", -34, 34, [1, 0.2]], ["walker", -37, 31, [1, 0.2]], ["brute", 20, 30, [0.7, 0.7]], ["brute", -22, 40, [1, 0]], ["flyer", 4, 14, [1, 0.3]], ["flyer", 14, 8, [1, 0]], ["flyer", -26, 16, [0.4, 1]], ["warden", 36, 8, [0, 0]]]; for (const [k, x, z, w] of P) this.add(k, x, z, w); }

  // ---------------------------------------------------------------- a sigil becomes law
  // S: the reading. spots: where it was tapped ([x, z]). eye: which way the caster faces.
  // where a sigil would change the law, without changing it: for aiming
  preview(S, spots, eye) { const keep = [this.patches, this.standingLaws, this.casts], spent = { ...this.caster.spent }, id = Patch.next(); this.patches = []; this.standingLaws = []; this.casts = []; const c = this.cast(S, spots, eye); [this.patches, this.standingLaws, this.casts] = keep; this.caster.spent = spent; Patch.reset(id); return c; }
  cast(S, spots, eye = { right: [1, 0], fwd: [0, -1] }) {
    const F = S.flaw || {}, tier = clamp(S.tiers, 1, 3) - 1, strong = clamp(S.power / 1.5 ** (S.tiers - 1), 0.45, 1.25), sign = S.take ? -1 : 1, cores = S.cores.map((c) => c.core).filter((c) => LAW_OF[c]), laws = {}, seed = S.seed || 1, shake = F.shake || 0, leak = S.gap?.leak || F.gap?.leak || 0, [cx, cz] = this.caster.p.filter((_, i) => i !== 1); if (!cores.length) return null;
    const hole = S.take && cores.includes("span"); for (const c of cores) laws[c] = sign * CHANGE[c] * strong; const right = eye.right, fwd = eye.fwd, n = S.count, wide = exp(0.35 * (F.wide || 0)), R0 = (RING.R[tier] * (0.86 + 0.14 * strong)) / sqrt(n), H = RING.H[tier] / sqrt(n) ** 0.5;
    const quick = F.pace > 1.1 ? 0.7 : 1, long = (1 + 0.8 * S.linger) * (F.pace < 0.9 ? 1.35 : 1), hold = S.hold ? Infinity : RING.hold[tier] * long, made = [], cast = { S, t: this.t, patches: made, fates: {}, water: this.wateriness(), n: 0 };
    // drawn off to one side: it lands off to that side. Drawn with a shake: it misses, always the same way for the same shake.
    const a = seed * 1.7, off = [(F.off?.x || 0) * R0 * 0.45 + cos(a) * shake * R0 * 0.35, (F.off?.y || 0) * R0 * 0.45 + sin(a) * shake * R0 * 0.35], place = (q, k = 1) => [q[0] + (right[0] * off[0] + fwd[0] * off[1]) * k, q[1] + (right[1] * off[0] + fwd[1] * off[1]) * k], to = place(spots[0]);
    const put = (x, z, o = {}) => { const c = this.land.cell(x, z), p = new Patch({ x, z, y: this.land.top(x, z) + this.land.water[c], R: R0, H, laws, lean: F.lean || 0, dir: right, turn: F.turn || 0, rag: shake * 0.45, seed, ax: wide * (S.wide ? 1.9 : 1), az: (S.wide ? 0.55 : 1) / wide, rot: Math.atan2(right[1], right[0]), rise: RING.rise[tier] * quick, hold, fall: RING.fall[tier], wait: 0.35 + (o.late || 0), again: S.echo, tier, ...o }); if (S.wait) { p.sill = { delay: S.wait.delay }; p.R = R0; } this.patches.push(p); made.push(p); return p; };
    if (Object.keys(laws).length) for (let i = 0; i < n; i++) {
      const s = (i - (n - 1) / 2) * 2.05 * R0 * (S.wide ? 1.9 : 1), x = to[0] + right[0] * s, z = to[1] + right[1] * s; if (S.form === "lance") { const d = hypot(x - cx, z - cz) || 1, w = R0 * 0.42, k = max(0, 1 - (w + 5) / d), sx = (x - cx) * k, sz = (z - cz) * k; if (hole) { put(x, z); put(cx + (x - cx) * max(0.3, min(0.8, 26 / d)), cz + (z - cz) * max(0.3, min(0.8, 26 / d)), { late: 0.4, small: 0.6, R: R0 * 0.6 }); continue; } // a line joins two holes: one where you tap, one on the way
        put(x - sx, z - sz, { seg: [sx, sz], R: w, ax: 1, az: 1 }); continue; }
      if (S.form === "barb" && !S.hold) { const d = hypot(x - cx, z - cz) || 1, k = min(1, (R0 * 0.6 + 6) / d), A = [cx + (x - cx) * k, cz + (z - cz) * k], T = max(0.8, (d * (1 - k)) / 17), side = S.tail?.x ? [right[0] * S.tail.x * d * 0.3, right[1] * S.tail.x * d * 0.3] : [0, 0]; put(A[0], A[1], { R: R0 * 0.72, path: { a: A, b: [x, z], T, side, speed: (d * (1 - k)) / T }, rise: 0.4, hold: hold + T }); continue; }
      const p = put(x, z); if (S.form === "barb") { let best = null, m = R0 * 1.6; for (const b of this.dummies) if (!b.gone) { const d = hypot(b.p[0] - x, b.p[2] - z); if (d < m) { m = d; best = b; } } p.follow = best; } // arrow and square: it stays with whatever is nearest
    }
    if (leak && made.length) { const g = S.gap || F.gap, d = [right[0] * g.x + fwd[0] * g.y, right[1] * g.x + fwd[1] * g.y]; put(to[0] + d[0] * R0 * 1.35, to[1] + d[1] * R0 * 1.35, { R: R0 * 0.6, small: 0.6, laws: Object.fromEntries(Object.entries(laws).map(([k, v]) => [k, v * min(1, leak * 1.7)])) }); }
    if (!hole) for (const [i, s] of (F.spurs || []).entries()) put(to[0] + (right[0] * s.x + fwd[0] * s.y) * R0 * 1.35, to[1] + (right[1] * s.x + fwd[1] * s.y) * R0 * 1.35, { R: R0 * 0.28, H: H * 0.5, hold: 2.5, late: 0.3 * i, again: 0 });
    if (S.hold) { this.standingLaws.push(cast); if (this.standingLaws.length > HELD) this.standingLaws.shift().patches.forEach((p) => p.release()); }
    // a part of every law she rewrites stays in her
    for (const c of cores) this.caster.spent[c] = min(1, this.caster.spent[c] + [0.02, 0.07, 0.24][tier] * (S.hold ? 1.4 : 1)); this.casts.push(cast); if (this.casts.length > 12) this.casts.shift(); return cast;
  }
  let(cast) { for (const p of cast.patches) p.release(); this.standingLaws = this.standingLaws.filter((c) => c !== cast); }
  wateriness() { return this.air.up; }

  // ---------------------------------------------------------------- the caster obeys too
  walk(dt) { const c = this.caster, { land } = this; c.o = [...c.p]; const o = lawAt(this.patches, c.p[0], c.p[1] + 1, c.p[2], c.law), g = this.standing(c.p[0], c.p[2]), light = c.spent.gravity, up = o.y > 0.05, on = c.p[1] <= g + 0.05 && !up; for (const i of [0, 1]) { const k = i * 2; c.v[k] += (c.want[i] * 5.2 / max(1, -o.y * 0.8) + (abs([o.x, 0, o.z][k]) > 0.3 ? [o.x, 0, o.z][k] * 6 : 0) - c.v[k]) * min(1, dt * (on ? 7 : 1.2)); } c.v[1] += 9.81 * o.y * dt; c.v[1] *= 1 - dt * (up ? 0.9 : 0.15); if (hypot(o.x, o.y, o.z) < 0.5 && o.any) c.v[1] *= 1 - dt * 2; c.v[1] = max(c.v[1], -11 + 6 * light); for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; const n = this.standing(clamp(c.p[0], -100, 100), clamp(c.p[2], -100, 108)); c.p[0] = clamp(c.p[0], -100, 100); c.p[2] = clamp(c.p[2], -100, 108); if (c.p[1] <= n || (on && c.p[1] < n + 0.7)) { c.p[1] = n; c.v[1] = max(0, c.v[1]); } c.up = c.p[1] > n + 0.4; if (hypot(...c.want) > 0.1) { const f = Math.atan2(c.want[0], c.want[1]); let d = f - c.face; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; c.face += d * min(1, dt * 8); } void land; }

  step() {
    const dt = DT; this.t += dt; this.quake *= 1 - dt * 1.4; for (const p of this.patches) p.step(dt, this.dummies); if (this.patches.some((p) => p.done)) this.patches = this.patches.filter((p) => !p.done);
    this.land.patchR = max(0, ...this.patches.filter((p) => p.laws.gravity > 0).map((p) => p.R)); this.land.heaveUp(this, dt); this.land.read(this); this.give(dt); this.tearUp(dt); shards(dt, this); for (const d of this.dummies) d.step(dt, this); this.forest(dt); this.land.live(dt); this.land.settle(dt); this.rise(dt); this.land.flow(dt); this.air.step(dt); this.walk(dt);
  }
}
void PI; void abs; void smooth;
