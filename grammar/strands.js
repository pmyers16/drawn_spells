// strands.js — silk and vine. Both are points joined by links, solved together with the solid
// bodies they hold (XPBD: every link knows the force it carries, and parts when that's too much).
//   silk   pulls but never pushes, stretches, and sticks to whatever it meets
//   vine   grows out from its root along the lines you drew, holds that shape springily, bears weight
// Both burn, and both don't when wet.
import { DT, G, turn } from "./sim.js";
const { hypot, max, min, abs, PI, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v));
const STUFF = { silk: { m: 0.1, EA: 5600, hold: 3900, lasts: 0.45, creep: 0.06 }, root: { m: 0.2, EA: 9000, hold: 4600, lasts: 3, creep: 0.4 }, vine: { m: 0.35, EA: 26000, hold: 2600, lasts: 4.2, creep: 0.5 } };

export class Strand {
  // P: points in the world. links: [a, b]. full: how long each link should be when open.
  constructor(sim, { kind, P, links, full, V, cast, eye, pins = [], hot = 0, wet = 0, flight = null, roots = null, frame = null, tough = 1 }) {
    this.sim = sim; this.kind = kind; Object.assign(this, STUFF[kind]); this.hold *= tough; const n = (this.n = P.length); this.cast = cast; this.eye = eye; this.age = 0; this.flight = flight; this.id = sim.id++; this.fed = hot; this.landed = false; this.open = flight ? 0.2 : 1; this.seed = (this.id * 0.618) % 1;
    this.x = new Float64Array(n * 3); this.o = new Float64Array(n * 3); this.v = new Float64Array(n * 3); this.w = new Float64Array(n); P.forEach((q, i) => { for (let k = 0; k < 3; k++) { this.x[i * 3 + k] = this.o[i * 3 + k] = q[k]; this.v[i * 3 + k] = V ? V[i][k] : 0; } });
    this.wrap = !!flight; this.thick = 1; this.pin = Array(n).fill(null); this.heat = new Float32Array(n); this.lit = new Float32Array(n); this.wet = new Float32Array(n).fill(wet); this.links = links.map(([a, b], i) => ({ a, b, L: full[i], on: true, f: 0 })); this.near = Array.from({ length: n }, () => []); for (const l of this.links) { this.near[l.a].push(l); this.near[l.b].push(l); }
    for (const [i, T, at] of pins) this.stick(i, T, at); this.scale = 1; this.drunk = 0; if (kind === "vine") this.root(roots, frame); this.box = [0, 0, 0, 0, 0, 0];
  }
  // pose: where each point wants to be, seen from the root
  root(roots, frame) {
    const n = this.n; this.roots = roots; this.pose = new Float64Array(this.x); this.g = new Float64Array(n).fill(1e9); this.up = new Int32Array(n).fill(-1); const Q = [...roots]; for (const i of roots) this.g[i] = 0; while (Q.length) { Q.sort((a, b) => this.g[a] - this.g[b]); const i = Q.shift(); for (const l of this.near[i]) { const j = l.a === i ? l.b : l.a, d = this.g[i] + l.L; if (d < this.g[j] - 1e-9) { this.g[j] = d; this.up[j] = i; Q.push(j); } } }
    this.front = 0; this.base = [0, 1, 2].map((k) => roots.reduce((t, i) => t + this.x[i * 3 + k], 0) / roots.length); this.hosts = frame; const host = frame; this.held = new Uint8Array(n).fill(1); if (host) this.pose = Float64Array.from({ length: n * 3 }, (_, k) => k % 3 === 0 ? 0 : 0); if (host) for (let i = 0; i < n; i++) { const l = local(host, [this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]]); this.pose.set(l, i * 3); } if (host) this.base = local(host, this.base);
    for (const i of roots) this.stick(i, host || null, [this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]]); for (let i = 0; i < n; i++) if (!roots.includes(i)) for (let k = 0; k < 3; k++) this.x[i * 3 + k] = this.o[i * 3 + k] = this.x[roots[0] * 3 + k];
  }
  at(i) { return [this.x[i * 3], this.x[i * 3 + 1], this.x[i * 3 + 2]]; }
  grown(i) { return !this.g || this.up[i] < 0 || this.g[this.up[i]] <= this.front; }
  out(i) { const u = this.up[i]; return u < 0 ? 1 : clamp((this.front - this.g[u]) / max(1e-6, this.g[i] - this.g[u]), 0, 1); } // how far this tip has grown out of the last
  stick(i, T, p) { this.pin[i] = T ? { T, l: local(T, p) } : { p: [...p] }; }
  want(i) { const s = this.scale, b = this.base, u = this.up[i], f = this.out(i), q = [0, 1, 2].map((k) => { const t = this.pose[i * 3 + k], a = u < 0 ? t : this.pose[u * 3 + k]; return b[k] + (a + (t - a) * f - b[k]) * s; }); return this.hosts ? world(this.hosts, q) : q; }
  step(live, hots, wells) {
    const { x, o, v, w, n, pin, sim } = this, dt = DT; this.age += dt; const vine = this.kind === "vine", hangs = new Map(); let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; this.open = min(1, this.open + dt / 0.42); this.fed = max(0, this.fed - dt);
    if (vine) { this.front += dt * (2.2 + min(2, this.drunk * 0.1)); const to = 1 + min(0.75, this.drunk / 26); this.scale += clamp(to - this.scale, 0, 0.5 * dt); if (this.hosts && !sim.things.has(this.hosts.id)) { this.hosts = null; this.held.fill(0); this.roots.forEach((i) => (pin[i] = null)); this.held.fill(0); } }
    for (let i = 0; i < n; i++) { const p = pin[i]; if (p?.T) { if (!sim.things.has(p.T.id)) { pin[i] = null; continue; } hangs.set(p.T, (hangs.get(p.T) || 0) + 1); } }
    const cl = this.flight, air = cl && !this.landed && this.age < cl.T + 0.4;
    for (let i = 0; i < n; i++) {
      const k = i * 3, p = pin[i]; o[k] = x[k]; o[k + 1] = x[k + 1]; o[k + 2] = x[k + 2];
      if (p?.p) { x[k] = p.p[0]; x[k + 1] = p.p[1]; x[k + 2] = p.p[2]; w[i] = 0; continue; }
      if (p?.T) { const T = p.T, c = T.body.translation(), r = turn(T.body.rotation(), p.l), a = T.body.linvel(), s = T.body.angvel(); x[k] = c.x + r[0] + (a.x + s.y * r[2] - s.z * r[1]) * dt; x[k + 1] = c.y + r[1] + (a.y + s.z * r[0] - s.x * r[2] - G * dt) * dt; x[k + 2] = c.z + r[2] + (a.z + s.x * r[1] - s.y * r[0]) * dt; o[k] = x[k]; o[k + 1] = x[k + 1]; o[k + 2] = x[k + 2]; w[i] = (hangs.get(T) * 1.7) / T.mass; continue; }
      if (vine && !this.grown(i)) { const u = this.up[i]; if (u >= 0) { x[k] = x[u * 3]; x[k + 1] = x[u * 3 + 1]; x[k + 2] = x[u * 3 + 2]; } v[k] = v[k + 1] = v[k + 2] = 0; w[i] = 0; continue; }
      w[i] = 1 / this.m; const drag = 1 - dt * (vine ? 2.5 : air ? 0.05 : 1.1); let ax = 0, ay = -G * (air ? cl.gs : vine && this.held[i] ? 0.25 : 1), az = 0; if (air && this.age < cl.T) { ax += cl.lat[0] + cl.leak[0]; ay += cl.lat[1] + cl.leak[1]; az += cl.lat[2] + cl.leak[2]; }
      for (const W of wells) { if (W.of === this) continue; const dx = W.at[0] - x[k], dy = W.at[1] - x[k + 1], dz = W.at[2] - x[k + 2], D = hypot(dx, dy, dz) + 0.05; if (D < W.R) { const a = clamp(W.now / (D * D + 0.35), -40, 40) / D; ax += dx * a; ay += dy * a; az += dz * a; } }
      v[k] = v[k] * drag + ax * dt; v[k + 1] = v[k + 1] * drag + ay * dt; v[k + 2] = v[k + 2] * drag + az * dt; const sp = hypot(v[k], v[k + 1], v[k + 2]); if (sp > 40) { v[k] *= 40 / sp; v[k + 1] *= 40 / sp; v[k + 2] *= 40 / sp; } x[k] += v[k] * dt; x[k + 1] += v[k + 1] * dt; x[k + 2] += v[k + 2] * dt;
    }
    const live2 = this.links.filter((l) => l.on && (!vine || this.up[l.a] === l.b || this.up[l.b] === l.a || (this.out(l.a) === 1 && this.out(l.b) === 1))), pre = new Float64Array(x), T = vine ? Array.from({ length: n }, (_, i) => (w[i] && this.held[i] && !pin[i] ? this.want(i) : null)) : null; for (const l of live2) { l.f = 0; l.now = l.L * (vine ? this.scale * (this.up[l.a] === l.b ? max(0.02, this.out(l.a)) : this.up[l.b] === l.a ? max(0.02, this.out(l.b)) : 1) : this.open); l.k = l.now / this.EA / (dt * dt); }
    for (let it = 0; it < 16; it++) {
      for (const l of live2) { const a = l.a * 3, b = l.b * 3, W = w[l.a] + w[l.b]; if (!W) continue; const dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], d = hypot(dx, dy, dz) || 1e-6, C = d - l.now; if (!vine && C < 0 && l.f <= 0) continue; let q = (C - l.k * l.f) / (W + l.k); if (!vine && l.f + q < 0) q = -l.f; l.f += q; const s = q / d; x[a] -= dx * s * w[l.a]; x[a + 1] -= dy * s * w[l.a]; x[a + 2] -= dz * s * w[l.a]; x[b] += dx * s * w[l.b]; x[b + 1] += dy * s * w[l.b]; x[b + 2] += dz * s * w[l.b]; }
      if (T && it % 4 === 0) for (let i = 0; i < n; i++) if (T[i]) { const k = i * 3, t = T[i], u = 0.055; x[k] += (t[0] - x[k]) * u; x[k + 1] += (t[1] - x[k + 1]) * u; x[k + 2] += (t[2] - x[k + 2]) * u; }
    }
    // a thrown web draws itself tight round what it has caught, until every thread is taut
    if (this.wrap && this.landed && hangs.size && this.age < 9) for (const l of live2) { l.L0 ??= l.L; if (l.f / (dt * dt) < 150 && l.L > 0.42 * l.L0) l.L -= l.L0 * 0.75 * dt; }
    let broke = 0; for (const l of live2) { l.pull = l.f / (dt * dt); if (this.age > 0.2 && abs(l.pull) > this.hold * (l.lit ? 0.4 : 1)) { l.on = false; broke++; sim.say("snap", { at: this.at(l.a), kind: this.kind }); } } if (broke) this.loose();
    // what the links did to the bodies' points, the bodies feel as a push
    for (const [B, c] of hangs) { const F = [0, 0, 0], at = [0, 0, 0]; let W = 0; const q = B.body.translation(); for (let i = 0; i < n; i++) if (pin[i]?.T === B) { const k = i * 3, j = 0.8 * B.mass / (c * 1.7) / dt, J = [(x[k] - pre[k]) * j, (x[k + 1] - pre[k + 1]) * j, (x[k + 2] - pre[k + 2]) * j], m = hypot(...J); if (m < 1e-5) continue; const lim = B.mass * 5 / c, s = m > lim ? lim / m : 1; for (let e = 0; e < 3; e++) { F[e] += J[e] * s; at[e] += pre[k + e] * m; } W += m; } const f = hypot(...F); if (f > 0.02 * B.mass * dt * G) { B.body.applyImpulseAtPoint({ x: F[0], y: F[1], z: F[2] }, { x: q.x + (at[0] / W - q.x) * 0.6, y: q.y + (at[1] / W - q.y) * 0.6, z: q.z + (at[2] / W - q.z) * 0.6 }, f > 0.3 * B.mass * dt * G); if (!vine) { const a = B.body.angvel(), s = 1 - 1.6 * dt; B.body.setAngvel({ x: a.x * s, y: a.y * s, z: a.z * s }, false); } } B.tied = sim.t; }
    // meeting things
    for (let i = 0; i < n; i++) { const k = i * 3; for (let e = 0; e < 3; e++) { if (x[k + e] < lo[e]) lo[e] = x[k + e]; if (x[k + e] > hi[e]) hi[e] = x[k + e]; } } this.box = [...lo, ...hi];
    const by = live.filter((q) => q.half && q.kind !== "orb" && !q.fire && !(q.bit && vine) && q.p.every((c, e) => c > lo[e] - 1 && c < hi[e] + 1)).map((q) => sim.shape(q)); let cling = 0;
    for (let i = 0; i < n; i++) {
      const k = i * 3; if (pin[i] || !w[i]) continue; const p = [x[k], x[k + 1], x[k + 2]];
      if (this.age > (cl ? 0.12 : 0)) for (const B of by) { const h = sim.touch(B, p, vine ? 0.05 : 0.025); if (!h) continue; for (let e = 0; e < 3; e++) x[k + e] += h.N[e] * h.deep; const V = sim.speedAt(B, h.l), rel = [v[k] - V[0], v[k + 1] - V[1], v[k + 2] - V[2]], vn = rel[0] * h.N[0] + rel[1] * h.N[1] + rel[2] * h.N[2]; if (vn < 0) { const j = -vn * this.m, c = B.o.body, P = { x: -h.N[0] * j, y: -h.N[1] * j, z: -h.N[2] * j }; c.applyImpulseAtPoint(P, { x: p[0], y: p[1], z: p[2] }, j > 0.4); } if ((!vine && !this.slick) || (vine && hypot(...rel) < 0.8 && B.o.kind !== "beetle" && B.o !== this.hosts && this.rndy(i) < 0.3)) { this.stick(i, B.o, this.at(i)); if (!this.landed) this.land(p, B.o); } break; }
      if (pin[i]) continue; const wall = sim.ground.touch(x[k], x[k + 1], x[k + 2], o[k], o[k + 1], o[k + 2], vine ? 0.05 : 0.015); if (wall) { x[k] = wall.p[0]; x[k + 1] = wall.p[1]; x[k + 2] = wall.p[2]; if (this.slick) { v[k] *= 0.9; v[k + 2] *= 0.9; } else if (!vine) { this.stick(i, null, wall.p); if (!this.landed) this.land(wall.p, null, wall.n); } else if (cling++ < 40 && this.age > 0.6 && !this.held[i]) { v[k] *= 0.6; v[k + 2] *= 0.6; } }
    }
    for (let i = 0; i < n; i++) if (w[i] && !pin[i]) { const k = i * 3; v[k] = (x[k] - o[k]) / dt; v[k + 1] = (x[k + 1] - o[k + 1]) / dt; v[k + 2] = (x[k + 2] - o[k + 2]) / dt; }
    this.burn(hots, live); if (vine && !this.done && this.front > max(...this.g.filter((q) => q < 1e8))) { this.done = true; if (this.cast && !this.landed) this.land(this.at(this.g.reduce((b, q, i) => (q < 1e8 && this.x[i * 3 + 1] > this.x[b * 3 + 1] ? i : b), 0)), null); }
  }
  rndy(i) { return (((i * 7919 + this.id * 104729) % 1000) + 1000) % 1000 / 1000; }
  land(p, T, n) { this.landed = true; if (this.cast) this.sim.arrive(this.cast, p, n || [0, 1, 0], T, this); }
  loose() { // what still hangs from a root?
    if (this.kind !== "vine") return; const seen = new Uint8Array(this.n), Q = this.roots.filter((i) => this.pin[i]); for (const i of Q) seen[i] = 1; while (Q.length) { const i = Q.pop(); for (const l of this.near[i]) if (l.on) { const j = l.a === i ? l.b : l.a; if (!seen[j]) { seen[j] = 1; Q.push(j); } } } this.held = seen;
  }
  burn(hots, live) {
    const { x, n, lit, wet, sim } = this, dt = DT, B = this.box; let cut = 0, fires = 0;
    for (const h of hots) { if (h.of === this || h.p[0] < B[0] - h.r || h.p[0] > B[3] + h.r || h.p[1] < B[1] - h.r || h.p[1] > B[4] + h.r || h.p[2] < B[2] - h.r || h.p[2] > B[5] + h.r) continue; for (let i = 0; i < n; i++) if (!lit[i] && hypot(x[i * 3] - h.p[0], x[i * 3 + 1] - h.p[1], x[i * 3 + 2] - h.p[2]) < h.r) this.warm(i, dt * 8); }
    if (this.fed > 0 && this.landed) for (let i = 0; i < n; i++) if (!lit[i] && wet[i] < 0.3 && this.grown(i)) lit[i] = 0.001;
    for (let i = 0; i < n; i++) { wet[i] = max(0, wet[i] - dt * 0.03); if (!lit[i]) { this.heat[i] = max(0, this.heat[i] - dt * 0.4); continue; } if (wet[i] > 0.4) { lit[i] = 0; this.heat[i] = 0; sim.say("steam", { at: this.at(i), r: 0.15 }); continue; } fires++; if (this.fed > 0) lit[i] = min(lit[i] + dt, this.lasts * 0.5); else lit[i] += dt; if (lit[i] > this.creep) for (const l of this.near[i]) if (l.on) { const j = l.a === i ? l.b : l.a; if (!lit[j] && this.grown(j)) this.warm(j, dt * 14); } if (lit[i] > this.lasts) { for (const l of this.near[i]) if (l.on) { l.on = false; cut++; } } }
    this.fires = fires; if (cut) this.loose(); if (!fires) return; const hot = []; for (let i = 0; i < n; i++) if (lit[i] && this.near[i].some((l) => l.on)) hot.push(i); const q = this.kind === "vine" ? 26 : this.fed > 0 ? 22 : 9; for (const o of live) { if (!o.wood || o.burning || o.p[0] < B[0] - 0.9 || o.p[0] > B[3] + 0.9 || o.p[1] < B[1] - 0.9 || o.p[1] > B[4] + 0.9 || o.p[2] < B[2] - 0.9 || o.p[2] > B[5] + 0.9) continue; let k = 0; for (const i of hot) if (hypot(o.p[0] - x[i * 3], o.p[1] - x[i * 3 + 1], o.p[2] - x[i * 3 + 2]) < o.radius + 0.22) k++; if (k) sim.warm(o, dt * q * min(k, 8), this.cast); }
  }
  warm(i, q) { if (this.wet[i] > 0.02) { this.wet[i] = max(0, this.wet[i] - q * 0.12); return; } this.heat[i] += q; if (this.heat[i] > 0.7 && !this.lit[i]) this.lit[i] = 0.001; }
  soak(i, q) { this.wet[i] = min(1, this.wet[i] + q * 1.6); if (this.kind === "vine" && this.held[i]) this.drunk += q; }
  get gone() { return !this.links.some((l) => l.on) || (this.box[4] < -8); }
}
export const local = (T, p) => { const c = T.body.translation(), q = T.body.rotation(); return turn({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, [p[0] - c.x, p[1] - c.y, p[2] - c.z]); };
export const world = (T, l) => { const c = T.body.translation(), r = turn(T.body.rotation(), l); return [c.x + r[0], c.y + r[1], c.z + r[2]]; };

// The web silk makes when it's thrown: spokes and rings, like a spider's.
export function orbWeb(R, spokes = 12, rings = 6) { const P = [[0, 0]], links = [], at = (s, i) => 1 + s * rings + i; for (let s = 0; s < spokes; s++) for (let i = 0; i < rings; i++) { const a = (s / spokes) * 2 * PI, q = (R * (i + 1)) / rings * (i === rings - 1 ? 1.08 : 1); P.push([q * Math.cos(a), q * Math.sin(a)]); links.push(i ? [at(s, i - 1), at(s, i)] : [0, at(s, 0)]); if (i < rings - 1 || true) links.push([at(s, i), at((s + 1) % spokes, i)]); } return { P, links, knots: 40, len: 0, low: -R, high: R }; }
// Threads shot out from a point to whatever is around it, pulled tight.
export function spin(sim, at, { n = 14, R = 2, T = null, cast = null, tough = 1, plane = null, kind = "silk" } = {}) {
  const P = [[...at]], links = [], full = [], pins = T ? [[0, T, at]] : []; let got = 0;
  for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + sim.t, r = sqrt(max(0, 1 - y * y)); let d = plane ? [Math.cos((i / n) * 2 * PI), -0.05, Math.sin((i / n) * 2 * PI)] : [r * Math.cos(a), y, r * Math.sin(a)]; const s = [at[0] + d[0] * 0.05, at[1] + d[1] * 0.05, at[2] + d[2] * 0.05], h = sim.world.castRay(new sim.R.Ray({ x: s[0], y: s[1], z: s[2] }, { x: d[0], y: d[1], z: d[2] }), R, true, undefined, undefined, undefined, T?.body); if (!h || h.timeOfImpact < 0.08) continue; const D = h.timeOfImpact, k = max(2, Math.round(D / 0.22)); let last = 0; for (let j = 1; j <= k; j++) { P.push(s.map((q, e) => q + (d[e] * D * j) / k)); const m = P.length - 1; links.push([last, m]); full.push((D / k) * 0.93); last = m; } pins.push([last, sim.by.get(h.collider.handle) || null, P[last]]); got++; if (got > 2 && got % 2) { const back = P.length - 1 - Math.ceil(k * 0.4), other = pins[pins.length - 2][0] - 1; if (back > 0 && other > 0 && back !== other) { const l = hypot(P[back][0] - P[other][0], P[back][1] - P[other][1], P[back][2] - P[other][2]); if (l < 1.3) { links.push([back, other]); full.push(l * 0.97); } } } }
  if (!links.length) return null; const S = new Strand(sim, { kind, P, links, full, pins, cast: null, tough }); S.landed = true; void cast; sim.strands.push(S); return S;
}
// A web that stands: an upright wheel of threads facing you. Each spoke runs on until it meets
// something solid; where there's nothing to meet, the sigil itself holds the end in the air.
export function hangWeb(sim, at, right, { R = 1.7, spokes = 14, rings = 7, cast = null, tough = 1, wide = 1, lean = 0 } = {}) {
  const P = [[...at]], links = [], full = [], pins = [], arms = [], link = (a, b, k) => { links.push([a, b]); full.push(hypot(P[a][0] - P[b][0], P[a][1] - P[b][1], P[a][2] - P[b][2]) * k); };
  for (let s = 0; s < spokes; s++) {
    const a = ((s + 0.5) / spokes) * 2 * PI, sx = (Math.cos(a) + lean * Math.sin(a)) * wide, d = [right[0] * sx, Math.sin(a) / wide, right[2] * sx], h = sim.world.castRay(new sim.R.Ray({ x: at[0], y: at[1], z: at[2] }, { x: d[0], y: d[1], z: d[2] }), R * 2, true), D = h ? max(0.12, h.timeOfImpact) : R * 1.12, on = min(D, R), arm = []; let last = 0;
    for (let i = 1; i <= rings; i++) { P.push(at.map((q, e) => q + (d[e] * on * i) / rings)); arm.push(P.length - 1); link(last, P.length - 1, 0.95); last = P.length - 1; }
    const more = Math.round((D - on) / 0.3); for (let i = 1; i <= more; i++) { P.push(at.map((q, e) => q + d[e] * (on + ((D - on) * i) / more))); link(last, P.length - 1, 0.95); last = P.length - 1; }
    pins.push([last, (h && sim.by.get(h.collider.handle)) || null, P[last]]); arms.push(arm);
  }
  for (let s = 0; s < spokes; s++) for (let i = 0; i < rings; i++) link(arms[s][i], arms[(s + 1) % spokes][i], 0.97);
  const S = new Strand(sim, { kind: "silk", P, links, full, pins, cast: null, tough }); S.landed = true; S.thick = 0.1; S.spun = true; S.cast = cast; sim.strands.push(S); return S;
}
// A vine from loose parts: a stem that forks, for things that sprout where they land.
export function sprout(sim, at, n, { size = 1, T = null, cast = null, rnd = Math.random, count = 3, along = null } = {}) {
  const P = [[...at]], links = [], full = [], up = [n[0] * 0.8, n[1] * 0.8 + 0.5, n[2] * 0.8]; const grow = (from, dir, len, depth) => { let last = from, d = [...dir]; const k = max(2, Math.round(len / 0.2)); for (let j = 0; j < k; j++) { d = d.map((q, e) => q + (rnd() - 0.5) * 0.42 + up[e] * 0.09); const l = hypot(...d); d = d.map((q) => q / l); const b = P[last]; P.push([b[0] + d[0] * 0.2, max(b[1] + d[1] * 0.2, -9), b[2] + d[2] * 0.2]); const m = P.length - 1; links.push([last, m]); full.push(0.2); last = m; if (depth && j === Math.floor(k * 0.5)) grow(m, d.map((q) => q + (rnd() - 0.5) * 1.8), len * 0.5, depth - 1); } };
  for (let i = 0; i < count; i++) { const a = (i / count) * 2 * PI + rnd(); let d = [Math.cos(a) * 0.55 + up[0], up[1] + 0.5 * rnd(), Math.sin(a) * 0.55 + up[2]]; if (along) d = along(i, a) || d; grow(0, d, (0.9 + 0.7 * rnd()) * size, 1); }
  const S = new Strand(sim, { kind: "vine", P, links, full, cast: null, roots: [0], frame: T }); S.landed = true; void cast; sim.strands.push(S); return S;
}
