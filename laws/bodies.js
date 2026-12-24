// bodies.js — solid things: pieces of torn land, and the dummies on the plain.
//
// They're round as far as the physics cares. What makes them different from one another is what they're
// made of, and so which laws take hold of them.
import { FIGHT } from "./fight.js"; import { lawAt, ordinary, strongest, clamp, smooth, hash, hexAt, LOOSE } from "./law.js"; import { noise, HALF } from "./land.js"; import { tearAt, take } from "./tear.js";
const { min, max, abs, sin, cos, PI, exp, sqrt } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
// A piece torn out of the land. Its outline and underside come from where it was torn.
export class Shard {
  constructor(world, x, z, r, D, seed, by) {
    const { land } = world; this.id = world.id++; this.seed = seed; this.r = r; this.D = D; this.by = by; this.set = false; this.v = [0, 0, 0]; this.spin = [(hash(seed, 1) - 0.5) * 0.12, (hash(seed, 2) - 0.5) * 0.16, (hash(seed, 3) - 0.5) * 0.12]; this.a = [0, 0, 0]; this.oa = [0, 0, 0]; this.age = 0; this.trees = [];
    const y = land.top(x, z); this.p = [x, y, z]; this.o = [x, y, z]; this.home = [x, y, z]; this.A = 28; this.R = 7; this.top = []; for (let j = 0; j <= this.R; j++) for (let i = 0; i < this.A; i++) { const t = (i / this.A) * 2 * PI, q = (j / this.R) * this.edge(t), c = land.cell(x + cos(t) * q, z + sin(t) * q); this.top.push(land.top(x + cos(t) * q, z + sin(t) * q) - y, land.life[c]); }
    // take it out of the ground: rock and soil, exactly as much as it's worth
    let V = 0, soil = 0; const n = Math.ceil(r * 1.25); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = x + i, Z = z + j, c = land.cell(X, Z), dx = Math.floor(X + HALF) + 0.5 - HALF - x, dz = Math.floor(Z + HALF) + 0.5 - HALF - z, q = hypot(dx, dz) / this.edge(Math.atan2(dz, dx)); if (q >= 1) continue; const d = this.under(q, dx, dz), s = min(land.soil[c], d), k = by === null ? 0 : d - s; land.soil[c] -= s; land.rock[c] -= k; V += s + k; soil += s; land.life[c] *= 0.2; }
    this.vol = V; this.soil = soil; this.size = max(0.6, 0.62 * Math.cbrt(max(0.2, V))); this.y0 = y;
  }
  edge(t) { const s = this.seed * 0.37; return this.r * (0.86 + 0.17 * sin(2 * t + s) + 0.11 * sin(3 * t + s * 2.1) + 0.07 * sin(5 * t + s * 3.7)); }
  under(q, dx, dz) { return this.D * (1 - q * q) ** 0.75 * (0.7 + 0.6 * noise(dx / (this.r * 0.45) + 50, dz / (this.r * 0.45) + 50, this.seed & 255)); }
}
export const MADE = { // what the dummies are made of
  walker: { h: 1.9, r: 0.45, flesh: true, pace: 1.5, tough: 11, heft: 0 },
  brute: { h: 3.7, r: 1.1, flesh: false, pace: 0.9, tough: 15, heft: 0.45 },
  flyer: { h: 1.6, r: 0.7, flesh: true, pace: 4, tough: 6, heft: 0, aloft: 9 },
  warden: { h: 4.6, r: 1.2, flesh: false, pace: 0, tough: 24, heft: 0.2, refuses: true },
};
export class Dummy {
  constructor(world, kind, x, z, way = null) { Object.assign(this, MADE[kind]); this.kind = kind; this.id = world.id++; const y = world.standing(x, z); this.p = [x, y + (this.aloft || 0), z]; this.o = [...this.p]; this.v = [0, 0, 0]; this.home = [x, z]; this.way = way || [1, 0]; this.face = Math.atan2(this.way[0], this.way[1]); this.state = "well"; this.bound = 0; this.dust = 0; this.apart = 0; this.gone = false; this.inside = null; this.t = hash(this.id, 9) * 6; this.o2 = ordinary(); this.tip = [0, 1, 0]; this.refusing = null; this.loop = way ? 0 : 9; this.stride = 0; this.breath = 0; this.burnt = 0; this.relic = false; this.place = null; this.hurled = 0; this.immune = 0; this.roll = 0; }
  step(dt, world) {
    this.o = [...this.p]; if (this.gone || this.inside) return; if (this.relic) { this.p[1] = world.standing(this.p[0], this.p[2]) - this.sunk; return; } const { land, patches } = world, p = this.p, o = lawAt(patches, p[0], p[1] + this.h * 0.4, p[2], this.o2); this.refusing = null; if (this.refuses && o.any) { this.refusing = strongest(o); if (this.refusing) lawAt(patches, p[0], p[1] + this.h * 0.4, p[2], o, this.refusing); }
    this.t += dt; const was = this.state, tell = (s) => { if (this.state !== s) { this.state = s; world.say({ type: s, at: [...p], who: this }); } };
    // ---- what it's made of answers first: stone things come apart where Stone is lowered, flesh is rooted or wasted by Life
    if (!this.flesh && (this.hunt ? o.firm < -0.25 : 1 + o.firm < 0.2)) { this.apart += dt * (this.hunt ? FIGHT.crack * clamp(0.35 - o.firm * 0.65, 0.5, 1) : 0.45); if (this.apart > 1) { tell("apart"); this.end(world, 14); return; } }
    if (this.flesh) { if (o.life > 0.2) this.bound = min(1, this.bound + dt * 0.45 * o.life); else if (o.life < -0.2) { this.dust += dt * 0.4 * -o.life; this.bound = 0; if (this.dust > 1) { tell("dust"); this.end(world, 0); return; } } if (this.bound >= 0.95) tell("rooted"); }
    // roots hold stone too, but they never take: it tears free soon after the law ends
    else if (!this.refuses) { this.bound = clamp(this.bound + dt * (o.life > 0.2 ? 0.45 * o.life : -0.08), 0, 1); if (this.bound >= 0.95) tell("rooted"); else if (this.bound < 0.9 && this.state === "rooted") { this.bound = 0.3; tell("well"); } }
    // ---- lava burns it, if it's flesh. With no air, flesh drops, and gets up again when the air is back
    { const c = land.cell(p[0], p[2]); if (this.flesh && land.lava[c] > 0.12 && p[1] < land.top(p[0], p[2]) + 0.5) { this.burnt += dt; if (this.burnt > 0.35) { tell("burned"); this.end(world, 6); return; } } if (this.flesh) { this.breath = clamp(this.breath + (o.press < -0.4 ? dt : -dt * 1.4), 0, 5); if (this.breath > 3.6 && this.state === "well") tell("breathless"); else if (this.state === "breathless" && this.breath < 0.6) tell("well"); } }
    // ---- where Chaos is lowered, everything that moves has one right place, and goes to it, and stays
    if (o.order > 0.25 && !(this.bound > 0.9)) { this.rank(o, dt, world, tell); return; } if (this.place) { world.ranks.delete(this.place.key); this.place = null; if (this.state === "ranked") tell("well"); }
    // ---- then the pull
    let gy = o.y, gx = o.x, gz = o.z; if (gy > 0) gy = max(gy - this.heft, gy > this.heft ? 0.05 : -0.2); const flies = this.aloft && o.press > -0.4; if (flies) gy += 1; const ground = world.standing(p[0], p[2]), c = land.cell(p[0], p[2]), lift = this.refusing === "stone" ? 0 : land.heave[c]; if (this.bound > 0.9 && p[1] < ground + 0.6) { this.v = [0, 0, 0]; p[1] = ground; return; }
    if (this.hunt && gy <= 0.02 && !(this.roll > 0) && abs(this.v[1]) < 2.5 && p[1] > ground && p[1] < ground + 0.6) p[1] = ground; // a runner keeps its feet on rough ground
    if (p[1] <= ground + 0.06 && gy <= 0.02 && !flies) { // on its feet, and carried if the ground is moving
      p[1] = ground; this.v[1] = max(0, lift); const g = max(0.05, -gy), [sx, sz] = land.slope(p[0], p[2]), steep = hypot(sx, sz), fall = steep > 0.9 ? min(9, (steep - 0.7) * 8) / steep : 0, walk = (this.pace / max(1, g * g * 0.55)) * (fall || this.state === "breathless" ? 0 : 1), wander = this.loop < 9; if (wander) { this.loop += dt; if (this.loop > 7) { this.loop = 0; this.way = [-this.way[0], -this.way[1]]; } } const slip = hypot(gx, gz) > 0.35 * g ? 4.9 : 0, still = this.pace === 0 || this.home.still, H = this.hunt, own = H ? walk / this.pace : 0, tx = (H ? H.go[0] * own : still || !wander ? 0 : this.way[0] * walk) + gx * slip - sx * fall, tz = (H ? H.go[1] * own : still || !wander ? 0 : this.way[1] * walk) + gz * slip - sz * fall, k = min(1, dt * (this.roll > 0 ? 1.5 : still && !slip && !fall ? 20 : H ? H.quick : 5)); if (this.roll > 0) this.roll -= dt; this.v[0] += (tx - this.v[0]) * k; this.v[2] += (tz - this.v[2]) * k; this.stride += hypot(this.v[0], this.v[2]) * dt; if (was === "thrown" || was === "lifted") tell("well");
      const deep = land.water[c]; if (deep > 0.5 * this.h) { this.v[0] += (land.fx[c] / max(0.5, deep) - this.v[0]) * dt * 2; this.v[2] += (land.fz[c] / max(0.5, deep) - this.v[2]) * dt * 2; } if (hypot(this.v[0], this.v[2]) > 0.1) { const f = Math.atan2(this.v[0], this.v[2]); let d = f - this.face; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; this.face += d * min(1, dt * 4); }
    } else { // in the air
      if (this.hurled > 0) this.hurled -= dt * 0.7;
      if (flies && was !== "lifted" && !(this.hurled > 0)) { const want = this.aloft + sin(this.t * 1.3) * 0.7, over = p[1] - ground; if (abs(o.y + 1) < 0.25) { gy = clamp((want - over) * 0.35 - this.v[1] * 0.5, -0.9, 0.9); this.loop += dt; if (this.loop > 6) { this.loop = 0; this.way = [-this.way[0], -this.way[1]]; } this.v[0] += (this.way[0] * this.pace - this.v[0]) * dt; this.v[2] += (this.way[1] * this.pace - this.v[2]) * dt; this.face = Math.atan2(this.v[0], this.v[2]); } }
      for (const [i, g] of [[0, gx], [1, gy], [2, gz]]) this.v[i] += 9.81 * g * dt; const s = hypot(...this.v), still = o.any && hypot(gx, gy, gz) < 0.5 ? 1.6 : 0, d = max(0, 1 - dt * (0.012 * s + still + 0.05 + 0.45 * o.grip)); for (let i = 0; i < 3; i++) this.v[i] *= d; if (!flies && p[1] > ground + 1.2) tell(o.y > 0 || was === "lifted" ? "lifted" : "thrown");
    }
    for (let i = 0; i < 3; i++) p[i] += this.v[i] * dt; p[0] = clamp(p[0], -110, 110); p[2] = clamp(p[2], -110, 110);
    if (!(world.t < this.immune) && this.refusing !== "space") { const T = tearAt(world, p[0], p[1] + this.h * 0.4, p[2], this.r); if (T) { take(world, T, this); return; } }
    const h = this.refusing === "void" ? null : world.holeAt(p[0], p[1] + this.h * 0.5, p[2], this.r); if (h) { world.swallow(h, this); return; }
    const g2 = world.standing(p[0], p[2]); if (p[1] < g2) { const hit = -this.v[1]; p[1] = g2; const over = hypot(this.v[0], this.v[2]); if (hit > 0.5 && !(this.v[1] > -2)) this.struck(hit + over * 0.22, world); if (this.hunt ? this.apart >= 1 : hit + over * 0.22 > this.tough + 1.5) { tell("broken"); this.end(world, this.flesh ? 5 : 14); return; } if (hit > 2) world.say({ type: "thump", at: [...p], k: hit * 0.1 }); if (this.v[1] < 0) this.v[1] = 0; if (over > 5 && !this.aloft && !(this.hunt && hit < 3)) { this.roll = min(1.6, over * 0.11); this.v[0] *= 0.8; this.v[2] *= 0.8; } if (this.state === "lifted" || this.state === "thrown") tell("well"); }
    const g = hypot(o.x, o.y, o.z) || 1, u = this.aloft || p[1] > g2 + 1 ? 0.3 : 1; for (let i = 0; i < 3; i++) this.tip[i] += ((i === 1 ? 1 : 0) * u + (1 - u) * (-[o.x, o.y, o.z][i] / g) - this.tip[i]) * min(1, dt * 2);
  }
  // the nearest place in the lattice nobody else has taken
  rank(o, dt, world, tell) {
    const p = this.p, { land } = world; if (!this.place) { const a = o.a, n = [0, 0, 0, 0]; let best = null, m = 1e9; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { hexAt(p[0] + i * a, p[2] + j * a * 0.87, a, n); const key = n[2] * 4096 + n[3], d = hypot(n[0] - p[0], n[1] - p[2]); if (world.ranks.has(key) || d > m) continue; if (o.by && o.by.reach(n[0], n[1]) > 0.72) continue; m = d; best = { x: n[0], z: n[1], key, t: 0, set: false }; } if (!best) return; world.ranks.set(best.key, this.id); this.place = best; }
    const P = this.place, dx = P.x - p[0], dz = P.z - p[2], d = hypot(dx, dz), ground = world.standing(p[0], p[2]), air = p[1] > ground + 0.8 || this.aloft, face = o.by ? -o.by.rot : 0; P.t += dt; if (!P.set) { const v = min(9, d * 4 + 0.6), k = d > 1e-4 ? min(1, (v * dt) / d) : 1; p[0] += dx * k; p[2] += dz * k; if (!air) p[1] = world.standing(p[0], p[2]); this.stride += d * k; if (d < 0.05 && P.t > 1.6) { P.set = true; P.y = p[1]; p[0] = P.x; p[2] = P.z; tell("ranked"); } } else { p[0] = P.x; p[2] = P.z; p[1] = max(P.y, land.top(P.x, P.z)); }
    this.v = [0, 0, 0]; let f = face - this.face; while (f > PI) f -= 2 * PI; while (f < -PI) f += 2 * PI; this.face += f * min(1, dt * 5); if (P.set) this.face = face; for (let i = 0; i < 3; i++) this.tip[i] += ((i === 1 ? 1 : 0) - this.tip[i]) * min(1, dt * 5);
  }
  /** a hard landing, or a blast: what doesn't break a hunter outright cracks it, and it stays cracked */
  struck(v, world) { if (!this.hunt || v <= FIGHT.soft) return; const k = (v - FIGHT.soft) / FIGHT.hard; this.apart += k; world.say({ type: "cracked", at: [...this.p], k }); }
  end(world, bits) { this.gone = true; if (bits) world.say({ type: "shatter", at: [this.p[0], this.p[1] + this.h * 0.5, this.p[2]], n: bits, who: this }); }
}
// ---------------------------------------------------------------- the pieces of land, all together
export function shards(dt, world) {
  const { land, patches } = world, S = world.shards, o = world.o; for (const s of S) {
    s.o = [...s.p]; s.oa = [...s.a]; s.age += dt; if (s.by && !world.loosens(s.by)) { s.by = 0; s.set = true; s.v = [0, 0, 0]; world.say({ type: "island", at: [...s.p], r: s.r }); } if (s.set) { lawAt(patches, s.p[0], s.p[1], s.p[2], o); if (1 + o.firm < 0.3) { s.set = false; s.by = world.looseBy(s.p[0], s.p[1], s.p[2]); } else continue; }
    lawAt(patches, s.p[0], s.p[1] + s.r * 0.25, s.p[2], o); const slow = 0.62, pull = hypot(o.x, o.y, o.z), sp = hypot(...s.v), d = max(0, 1 - dt * (0.03 * sp + 0.1 + (pull < 0.6 && !(o.order > 0.1) ? 1.7 * (1 - pull / 0.6) : 0) + 0.4 * o.grip)) , ease = o.y > 0 ? slow * smooth(0, 2.2, s.age) + 0.05 : 1;
    s.v[0] = (s.v[0] + 9.81 * o.x * dt * ease) * d; s.v[1] = (s.v[1] + 9.81 * o.y * dt * ease) * d; s.v[2] = (s.v[2] + 9.81 * o.z * dt * ease) * d; for (let i = 0; i < 3; i++) { s.p[i] += s.v[i] * dt; s.a[i] += s.spin[i] * dt * smooth(0, 3, s.age) * (i === 1 ? 1 : cos(s.age * 0.5)); } s.p[0] = clamp(s.p[0], -118, 118); s.p[2] = clamp(s.p[2], -118, 118);
    if (o.order > 0.1) { const a = o.a * 1.7, n = [0, 0, 0, 0]; hexAt(s.p[0], s.p[2], a, n); const y = o.by.y + max(1, Math.round((s.p[1] - o.by.y) / a)) * a; for (const [i, t] of [[0, n[0]], [1, y], [2, n[1]]]) s.v[i] = (s.v[i] + (t - s.p[i]) * 6 * dt * o.order) * (1 - dt * 3 * o.order); for (let i = 0; i < 3; i++) s.a[i] *= 1 - dt * 1.5; }
    if (!(world.t < s.immune)) { const T = tearAt(world, s.p[0], s.p[1] - s.D * 0.3, s.p[2], s.r * 0.6); if (T) { take(world, T, s); continue; } }
    { const h = world.holeAt(s.p[0], s.p[1] - s.D * 0.3, s.p[2], s.r * 0.45); if (h) { world.swallow(h, s); continue; } }
    // down again: it's land, so it becomes land
    const g = land.top(s.p[0], s.p[2]); if (s.p[1] - s.D * 0.55 < g && s.v[1] < 0 && s.age > 0.8) { s.gone = true; const hit = -s.v[1]; land.heap(s.p[0], s.p[2], s.r * 1.3, s.vol - s.soil); if (s.soil) land.heap(s.p[0], s.p[2], s.r * 1.3, s.soil, land.soil); world.say({ type: "crash", at: [s.p[0], g, s.p[2]], r: s.r, k: hit }); const w = land.cell(s.p[0], s.p[2]); if (land.water[w] > 0.5) for (let i = 0; i < 24; i++) { const t = (i / 24) * 2 * PI, c = land.cell(s.p[0] + cos(t) * s.r * 1.2, s.p[2] + sin(t) * s.r * 1.2); land.fx[c] += cos(t) * hit * 1.5; land.fz[c] += sin(t) * hit * 1.5; } for (const T of s.trees) { T.on = null; T.x = s.p[0] + T.rx; T.z = s.p[2] + T.rz; if (hit > 5) T.g *= 0.3; } for (const b of world.dummies) if (!b.gone && !b.inside && !b.relic) { const e = hypot(b.p[0] - s.p[0], b.p[2] - s.p[2]); if (e < s.r && abs(b.p[1] - g) < s.D + 2) { b.state = "crushed"; world.say({ type: "crushed", at: [...b.p], who: b }); b.end(world, 8); } } }
  }
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (a.gone || b.gone || a.inside || b.inside || (a.set && b.set)) continue; const dx = b.p[0] - a.p[0], dy = (b.p[1] - b.D * 0.3 - a.p[1] + a.D * 0.3) * 1.25, dz = b.p[2] - a.p[2], R = (a.r + b.r) * 0.8, q = dx * dx + dy * dy + dz * dz; if (q > R * R || q < 1e-6) continue; const d = sqrt(q), k = (R - d) / d, ma = a.set ? 0 : b.vol / (a.vol + b.vol + 1e-6), mb = b.set ? 0 : a.set ? 1 : 1 - ma, f = 2.2 * dt * k; for (const [s, m, g] of [[a, a.set ? 0 : b.set ? 1 : ma, -1], [b, mb, 1]]) { if (!m || s.age < 0.7) continue; s.v[0] += g * dx * f * m * 4; s.v[1] += g * dy * f * m * 2.2; s.v[2] += g * dz * f * m * 4; } }
  if (S.some((s) => s.gone || s.inside)) world.shards = S.filter((s) => !s.gone && !s.inside);
}
void LOOSE;
