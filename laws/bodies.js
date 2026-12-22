// bodies.js — solid things: pieces of torn land, and the dummies on the plain.
//
// They're round as far as the physics cares. What makes them different from one another is what they're
// made of, and so which laws take hold of them.
import { lawAt, ordinary, strongest, clamp, smooth, LOOSE } from "./law.js"; import { hash, noise, HALF } from "./land.js";
const { hypot, min, max, abs, sin, cos, PI, exp, sqrt } = Math;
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
  walker: { h: 1.9, r: 0.45, heavy: 1.3, flesh: true, pace: 1.5, tough: 11, heft: 0 },
  brute: { h: 3.7, r: 1.1, heavy: 2.6, flesh: false, pace: 0.9, tough: 15, heft: 0.45 },
  flyer: { h: 1.6, r: 0.7, heavy: 0.9, flesh: true, pace: 4, tough: 6, heft: 0, aloft: 9 },
  warden: { h: 4.6, r: 1.2, heavy: 2.8, flesh: false, pace: 0, tough: 24, heft: 0.2, refuses: true },
};
export class Dummy {
  constructor(world, kind, x, z, way = null) { Object.assign(this, MADE[kind]); this.kind = kind; this.id = world.id++; const y = world.standing(x, z); this.p = [x, y + (this.aloft || 0), z]; this.o = [...this.p]; this.v = [0, 0, 0]; this.home = [x, z]; this.way = way || [1, 0]; this.face = Math.atan2(this.way[0], this.way[1]); this.state = "well"; this.bound = 0; this.dust = 0; this.apart = 0; this.gone = false; this.t = hash(this.id, 9) * 6; this.o2 = ordinary(); this.tip = [0, 1, 0]; this.sunk = 0; this.refusing = null; this.loop = way ? 0 : 9; this.stride = 0; this.stone = 0; }
  step(dt, world) {
    this.o = [...this.p]; if (this.gone) return; const { land, patches } = world, p = this.p, o = lawAt(patches, p[0], p[1] + this.h * 0.4, p[2], this.o2); this.refusing = null; if (this.refuses && o.any) { this.refusing = strongest(o); if (this.refusing) lawAt(patches, p[0], p[1] + this.h * 0.4, p[2], o, this.refusing); }
    this.t += dt; const far = exp(-o.far), was = this.state, tell = (s) => { if (this.state !== s) { this.state = s; world.say({ type: s, at: [...p], who: this }); } };
    // ---- what it's made of answers first
    if (o.firm > 0.7) { this.stone = min(1, this.stone + dt * 2); if (was !== "sealed" && was !== "buried") tell("set"); this.v = [0, 0, 0]; return; } this.stone = max(0, this.stone - dt * 1.2); if (was === "set") tell("well");
    if (!this.flesh && 1 + o.firm < 0.2) { this.apart += dt * 0.45; if (this.apart > 1) { tell("apart"); this.end(world, 14); return; } }
    if (this.flesh) { if (o.life > 0.2) this.bound = min(1, this.bound + dt * 0.45 * o.life); else if (o.life < -0.2) { this.dust += dt * 0.4 * -o.life; this.bound = 0; if (this.dust > 1) { tell("dust"); this.end(world, 0); return; } } if (this.bound >= 0.95 && !["sealed", "buried"].includes(was)) tell("rooted"); }
    // ---- then the pull
    let gy = o.y, gx = o.x, gz = o.z; if (gy > 0) gy = max(gy - this.heft, gy > this.heft ? 0.05 : -0.2); if (this.aloft) gy += 1; const ground = world.standing(p[0], p[2]), c = land.cell(p[0], p[2]), open = world.tears.some((t) => t.open(p[0], p[2], p[1])), low = open ? -99 : ground, loose = land.loose[c], held = this.bound > 0.9 && p[1] < ground + 0.4;
    if (this.sunk > 0.05 || loose > 0.4) { // in soft ground: heavy things go under, light ones float at the waist
      if (loose > 0.4 && o.y < 0.2) { const goal = this.heavy > 1.9 ? 99 : (this.heavy / 1.9) * this.h * 0.8; if (this.sunk < goal && p[1] <= ground + 0.1) this.sunk = min(goal, this.sunk + dt * max(0.25, this.heavy - 1.2) * 1.15 * max(0.3, -o.y) * far); if (this.sunk > this.h * 1.6) this.sunk = this.h * 1.6; } else if (loose > 0.4) this.sunk = max(0, this.sunk - dt * 2.5);
      if (loose <= 0.4 && this.sunk > 0.05) { if (o.y > 0.5 && land.k[c] < -1.45) this.sunk = 0; this.v = [0, 0, 0]; p[1] = ground - this.sunk; tell(this.sunk > this.h * 0.95 ? "buried" : "sealed"); return; }
    } else if (was === "sealed" || was === "buried") tell("well");
    if (this.sunk > 0.05 && p[1] <= ground + 0.1) { this.v[1] = 0; p[1] = ground - this.sunk; p[0] += this.way[0] * 0.1 * dt; if (gy <= 0.05) return; this.sunk = max(0, this.sunk - dt * 3); if (this.sunk > 0.05) return; }
    const on = p[1] <= low + 0.06 && gy <= 0.02 && !this.aloft; if (held) { this.v = [0, 0, 0]; p[1] = ground; return; }
    if (on) { // on its feet
      p[1] = low; if (this.v[1] < 0) this.v[1] = 0; const g = max(0.05, -gy), walk = this.pace / max(1, g * g * 0.55), wander = this.loop < 9; if (wander) { this.loop += dt * far; if (this.loop > 7) { this.loop = 0; this.way = [-this.way[0], -this.way[1]]; } } const slip = hypot(gx, gz), tx = (wander || this.loop < 9 ? this.way[0] * walk : 0) + (slip > 0.35 * g ? gx * 7 : 0), tz = (wander ? this.way[1] * walk : 0) + (slip > 0.35 * g ? gz * 7 : 0); if (this.pace === 0 || this.home.still) { this.v[0] = slip > 0.35 * g ? gx * 7 : 0; this.v[2] = slip > 0.35 * g ? gz * 7 : 0; } else { this.v[0] += (tx - this.v[0]) * min(1, dt * 5); this.v[2] += (tz - this.v[2]) * min(1, dt * 5); } this.stride += hypot(this.v[0], this.v[2]) * dt * far;
      const deep = land.water[c]; if (deep > 0.5 * this.h && land.hard[c] < 0.5) { this.v[0] += (land.fx[c] / max(0.5, deep) - this.v[0]) * dt * 2; this.v[2] += (land.fz[c] / max(0.5, deep) - this.v[2]) * dt * 2; } if (hypot(this.v[0], this.v[2]) > 0.1) { const f = Math.atan2(this.v[0], this.v[2]); let d = f - this.face; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; this.face += d * min(1, dt * 4); }
    } else { // in the air
      if (this.aloft && was !== "lifted") { const want = this.aloft + sin(this.t * 1.3) * 0.7, over = p[1] - ground; if (abs(o.y + 1) < 0.25) { gy = clamp((want - over) * 0.35 - this.v[1] * 0.5, -0.9, 0.9); this.loop += dt; if (this.loop > 6) { this.loop = 0; this.way = [-this.way[0], -this.way[1]]; } this.v[0] += (this.way[0] * this.pace - this.v[0]) * dt; this.v[2] += (this.way[1] * this.pace - this.v[2]) * dt; this.face = Math.atan2(this.v[0], this.v[2]); } }
      for (const [i, g] of [[0, gx], [1, gy], [2, gz]]) this.v[i] += 9.81 * g * dt; const s = hypot(...this.v), still = o.any && hypot(gx, gy, gz) < 0.5 ? 1.6 : 0, d = max(0, 1 - dt * (0.012 * s + still + 0.05)); for (let i = 0; i < 3; i++) this.v[i] *= d; if (!this.aloft && p[1] > ground + 1.2 && o.y > 0) tell("lifted");
    }
    const y0 = p[1]; for (let i = 0; i < 3; i++) p[i] += this.v[i] * dt * far; p[0] = clamp(p[0], -110, 110); p[2] = clamp(p[2], -110, 110);
    for (const t of world.tears) { const d = t.cross(p[0], p[2], y0, p[1], 0.3); if (d) { world.say({ type: "through", at: [...p], who: this }); for (let i = 0; i < 3; i++) p[i] += d[i]; this.o = [...p]; this.v[1] = min(this.v[1], -1); return; } }
    const g2 = world.standing(p[0], p[2]), over = world.tears.some((t) => t.open(p[0], p[2], p[1])); if (p[1] < g2 && !over) { const hit = -this.v[1]; p[1] = g2; if (hit > this.tough) { tell("broken"); this.end(world, this.flesh ? 5 : 14); return; } if (hit > 2) world.say({ type: "thump", at: [...p], k: hit * 0.1 }); this.v[1] = 0; if (!this.aloft) this.v[0] *= 0.3, this.v[2] *= 0.3; if (this.state === "lifted") tell("well"); }
    const g = hypot(o.x, o.y, o.z) || 1, u = this.aloft || p[1] > g2 + 1 ? 0.3 : 1; for (let i = 0; i < 3; i++) this.tip[i] += ((i === 1 ? 1 : 0) * u + (1 - u) * (-[o.x, o.y, o.z][i] / g) - this.tip[i]) * min(1, dt * 2);
  }
  end(world, bits) { this.gone = true; if (bits) world.say({ type: "shatter", at: [this.p[0], this.p[1] + this.h * 0.5, this.p[2]], n: bits, who: this }); }
}
// ---------------------------------------------------------------- the pieces of land, all together
export function shards(dt, world) {
  const { land, patches } = world, S = world.shards, o = world.o; for (const s of S) {
    s.o = [...s.p]; s.oa = [...s.a]; s.age += dt; if (s.by && !world.loosens(s.by)) { s.by = 0; s.set = true; s.v = [0, 0, 0]; world.say({ type: "island", at: [...s.p], r: s.r }); } if (s.set) { lawAt(patches, s.p[0], s.p[1], s.p[2], o); if (1 + o.firm < 0.3) { s.set = false; s.by = world.looseBy(s.p[0], s.p[1], s.p[2]); } else continue; }
    lawAt(patches, s.p[0], s.p[1] + s.r * 0.25, s.p[2], o); if (o.firm > 0.7) { s.v = [0, 0, 0]; if (!s.fixed) { s.fixed = true; } continue; } s.fixed = false; const slow = 0.62, pull = hypot(o.x, o.y, o.z), sp = hypot(...s.v), d = max(0, 1 - dt * (0.03 * sp + 0.1 + (pull < 0.6 ? 1.7 * (1 - pull / 0.6) : 0))), far = exp(-o.far), ease = o.y > 0 ? slow * smooth(0, 2.2, s.age) + 0.05 : 1;
    s.v[0] = (s.v[0] + 9.81 * o.x * dt * ease) * d; s.v[1] = (s.v[1] + 9.81 * o.y * dt * ease) * d; s.v[2] = (s.v[2] + 9.81 * o.z * dt * ease) * d; const y0 = s.p[1]; for (let i = 0; i < 3; i++) { s.p[i] += s.v[i] * dt * far; s.a[i] += s.spin[i] * dt * far * smooth(0, 3, s.age) * (i === 1 ? 1 : cos(s.age * 0.5)); } s.p[0] = clamp(s.p[0], -118, 118); s.p[2] = clamp(s.p[2], -118, 118);
    for (const t of world.tears) { const q = t.cross(s.p[0], s.p[2], y0, s.p[1], s.r * 0.6); if (q) { for (let i = 0; i < 3; i++) s.p[i] += q[i]; s.o = [...s.p]; break; } }
    // down again: it's land, so it becomes land
    const g = land.top(s.p[0], s.p[2]); if (s.p[1] - s.D * 0.55 < g && s.v[1] < 0 && s.age > 0.8 && !world.tears.some((t) => t.open(s.p[0], s.p[2], s.p[1]))) { s.gone = true; const hit = -s.v[1]; land.heap(s.p[0], s.p[2], s.r * 1.3, s.vol - s.soil); if (s.soil) land.heap(s.p[0], s.p[2], s.r * 1.3, s.soil, land.soil); world.say({ type: "crash", at: [s.p[0], g, s.p[2]], r: s.r, k: hit }); const w = land.cell(s.p[0], s.p[2]); if (land.water[w] > 0.5) for (let i = 0; i < 24; i++) { const t = (i / 24) * 2 * PI, c = land.cell(s.p[0] + cos(t) * s.r * 1.2, s.p[2] + sin(t) * s.r * 1.2); land.fx[c] += cos(t) * hit * 1.5; land.fz[c] += sin(t) * hit * 1.5; } for (const T of s.trees) { T.on = null; T.x = s.p[0] + T.rx; T.z = s.p[2] + T.rz; if (hit > 5) T.g *= 0.3; } for (const b of world.dummies) if (!b.gone) { const e = hypot(b.p[0] - s.p[0], b.p[2] - s.p[2]); if (e < s.r && abs(b.p[1] - g) < s.D + 2) { b.state = "crushed"; world.say({ type: "crushed", at: [...b.p], who: b }); b.end(world, 8); } } }
  }
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) { const a = S[i], b = S[j]; if (a.gone || b.gone || (a.set && b.set)) continue; const dx = b.p[0] - a.p[0], dy = (b.p[1] - b.D * 0.3 - a.p[1] + a.D * 0.3) * 1.25, dz = b.p[2] - a.p[2], R = (a.r + b.r) * 0.8, q = dx * dx + dy * dy + dz * dz; if (q > R * R || q < 1e-6) continue; const d = sqrt(q), k = (R - d) / d, ma = a.set ? 0 : b.vol / (a.vol + b.vol + 1e-6), mb = b.set ? 0 : a.set ? 1 : 1 - ma, f = 2.2 * dt * k; for (const [s, m, g] of [[a, a.set ? 0 : b.set ? 1 : ma, -1], [b, mb, 1]]) { if (!m || s.age < 0.7) continue; s.v[0] += g * dx * f * m * 4; s.v[1] += g * dy * f * m * 2.2; s.v[2] += g * dz * f * m * 4; } }
  if (S.some((s) => s.gone)) world.shards = S.filter((s) => !s.gone);
}
void LOOSE;
