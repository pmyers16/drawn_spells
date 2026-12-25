// spread.js: heat, wetness, charge and life, passed from each thing to whatever is beside it.
//
// There is no fire in here, and no "put out" or "melt" or "electrocute". Heat runs from hot to cold. Stuff that burns
// gives heat once it's hot enough, dry enough and has air. Water can't get past boiling until it has all boiled away.
// Charge takes every way down at once, and most of it takes the easiest. What you see is what that adds up to.
//
// Real heat is slow: a stone wall takes hours to warm. So here heat travels HASTE times faster than it should,
// everywhere and always, and what one thing loses another still gains.
import { MATERIALS } from "./materials.js";
const { max, min, abs, sqrt, floor, hypot, exp } = Math;
export const HASTE = 110, EVERY = 4, ROOMY = 15, BOIL = 7e6, WATER = 4186; // BOIL: joules to boil a kilogram away. In our world it's 2.26e6. Here water is a better match for fire
//  ROOMY: the ordinary warmth of the place, in degrees
const RAYS = 5.67e-8, K = 273.15, four = (t) => (t + K) ** 4;
export class Spread {
  constructor() { this.tick = 0; this.awake = false; this.steam = 0; this.smoke = 0; this.spare = {}; this.fires = []; this.sparks = []; this.key = null; }
  /** a new block starts as warm and as wet as its recipe says */
  begin(b, part = {}) { b.T = part.warm ?? min(ROOMY, b.m.melts ? b.m.melts.at - 4 : ROOMY); b.dry = b.kg; b.lost = 0; b.wet = (part.wet || 0) * (b.m.drinks || 0) * b.kg; b.life = part.alive ? 1 : 0; b.lives = !!part.alive; b.sound = 1; if (b.wet || abs(b.T - ROOMY) > 1) this.awake = true; }
  holds(b) { return b.dry * (1 - b.lost) * b.m.warms + b.wet * WATER; }
  /** hand a block some heat, in joules. A minus takes it away */
  give(b, J) { b.T = max(-K, b.T + J / this.holds(b)); this.awake = true; }

  step(dt, world) {
    if (this.sparks.length) this.sparks = this.sparks.filter((s) => world.t - s.t < 0.7);
    const driven = world.laws.places.some((l) => l.set.warm !== undefined || l.set.grow !== undefined), living = world.blocks.some((b) => b.lives && (b.life < 1 || b.worn)); if (!this.awake && !driven && !living && !world.water.n) { this.fires = []; return; }
    if (this.tick++ % EVERY) return; this.work(dt * EVERY, world);
  }
  /** a burst of heat at a spot: every block and drop within reach gets its share */
  scald(world, at, wide = 0.75, J = 6e7) { let n = 0; for (const p of world.parts) for (const b of p.blocks) { const c = world.where(b), r = hypot(c[0] - at[0], c[1] - at[1], c[2] - at[2]); if (r < wide + b.s / 2) { this.give(b, J * (b.s / 0.5) ** 3); n++; } } const { water } = world; for (let i = 0; i < water.n; i++) if (hypot(water.x[i * 3] - at[0], water.x[i * 3 + 1] - at[1], water.x[i * 3 + 2] - at[2]) < wide) { water.T[i] += (J * 0.2) / (water.m[i] * WATER); n++; } if (n) this.awake = true; return n; }
  /** what is beside what: joined, touching, or near enough to feel the glow. Kept until something moves */
  beside(world) {
    const key = world.parts.reduce((s, p) => s + (p.rooted || p.still ? 1 : world.t * 1e3 + p.id), 0) + world.blocks.length * 1e7 + (world.cracked || 0) * 1e4; if (key === this.key) return; this.key = key;
    const G = 0.9, grid = new Map(), B = (this.list = []); for (const p of world.parts) for (const b of p.blocks) { b.at = world.where(b); B.push(b); const k = (floor(b.at[0] / G) + 500) * 1e6 + (floor(b.at[1] / G) + 500) * 1e3 + floor(b.at[2] / G) + 500; const l = grid.get(k); l ? l.push(b) : grid.set(k, [b]); }
    const P = (this.pairs = []); B.forEach((b, i) => (b.n = i)); for (const [k, l] of grid) for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let d = -1; d <= 1; d++) { const o = grid.get(k + a * 1e6 + c * 1e3 + d); if (!o) continue; for (const x of l) for (const y of o) { if (y.id <= x.id) continue; const r = hypot(x.at[0] - y.at[0], x.at[1] - y.at[1], x.at[2] - y.at[2]), t = (x.s + y.s) / 2; if (r > t * 1.25 + 0.5) continue; let g = null; if (x.part === y.part) for (const q of x.joints) if (q.A === y || q.B === y) g = q; P.push({ a: x, b: y, g, r, touch: !g && r < t * 1.22 }); } }
  }
  /** which drops each block is touching */
  touching(world) { const { water } = world, m = new Map(), w = water.was; if (!water.n || !w || w.n !== water.n || !water.which) return m; const { A, from, n } = w, near = 0.09; for (let i = 0; i < n; i++) for (let q = from[i], last = -1; q < from[i + 1]; q++) { const o = A[q] - n; if (o < 0) continue; const k = water.which[o]; if (k === last || k === undefined) continue; const b = water.boxes[k]; if (!b.part) continue; const dx = water.x[i * 3] - water.sx[o * 3], dy = water.x[i * 3 + 1] - water.sx[o * 3 + 1], dz = water.x[i * 3 + 2] - water.sx[o * 3 + 2]; if (dx * dx + dy * dy + dz * dz > near) continue; last = k; const l = m.get(b); if (!l) m.set(b, [i]); else if (l.at(-1) !== i) l.push(i); } return m; }

  work(dt, world) {
    this.beside(world); const { water, air, laws, dial } = world, B = this.list, odd = laws.places.length > 0, touch = this.touching(world), gone = [], boiled = new Set(), changed = new Set(); let busy = false; this.fires = [];
    for (const b of B) { b.near = ROOMY; b.grow = 0; if (odd) { laws.at(b.at, b.thing.laws, dial); b.near = dial.warm; b.grow = dial.grow; } b.cap = this.holds(b); b.dT = 0; }
    // heat between neighbours: straight through where they touch, and as a glow across small gaps
    for (const p of this.pairs) { const { a, b, g } = p, d = a.T - b.T; if (g) { const s = abs(d) / min(a.m.swells || 1e9, b.m.swells || 1e9); if (abs(s - (g.swell || 0)) > 0.02 || (s >= 1 && !g.swell)) { g.swell = s < 0.05 ? 0 : s; changed.add(a.part); } } if (abs(d) < 0.5) continue; const A = min(a.s, b.s) ** 2; let q = 0; if (g || p.touch) q += ((HASTE * 2 * A) / (p.r * (1 / a.m.carries + 1 / b.m.carries))) * d * (g ? 1 : 0.6); if (max(a.T, b.T) > 120) q += HASTE * RAYS * (four(a.T) - four(b.T)) * A * (g || p.touch ? 0.8 : 0.4 * min(1, ((a.s + b.s) / 2 / p.r) ** 2)); const most = (0.12 * abs(d) * a.cap * b.cap) / (a.cap + b.cap); q = max(-most, min(most, q * dt)); a.dT -= q; b.dT += q; }
    for (const b of B) {
      const open = max(0, 6 - b.joints.length), wet = touch.get(b), m = b.m; b.T += b.dT / b.cap;
      // and between it and the air
      if (open && (abs(b.T - b.near) > 0.5 || air.hot)) { const fume = air.taste(b.at), feel = b.near + fume, F = b.s * b.s * open; let q = HASTE * F * ((22 + (feel > b.T ? 0.3 * fume : 0)) * (feel - b.T) + 0.35 * RAYS * (four(b.near) - four(b.T))) * dt; const most = 0.3 * abs(feel - b.T) * b.cap; q = max(-most, min(most, q)); b.T += q / b.cap; air.warm(b.at, -q * 0.6); }
      // water against it: it drinks some, and the two share their heat
      if (wet) { const deep = (m.drinks || 0) * b.dry * (1 - b.lost), room = deep - b.wet; if (room > 0.01 * deep && b.T < 100) { const sip = min(room, deep * dt * 0.3); let had = 0; const J = [0, 0, 0], u = b.part.rooted ? [0, 0, 0] : world.speed(b.part.v, b.part.w, b.part.q, b.l, b.part.com); for (const i of wet) { const s = min(sip / wet.length, water.m[i] * 0.3); water.m[i] -= s; water.kg -= s; had += s; for (let e = 0; e < 3; e++) J[e] += s * (water.v[i * 3 + e] - u[e]); if (water.m[i] < 0.5 * water.whole(i)) boiled.add(i); } const c = this.holds(b), t = water.T[wet[0]]; b.wet += had; b.T = (b.T * c + t * had * WATER) / (c + had * WATER); water.mixed = true; if (!b.part.rooted) b.part.body.applyImpulseAtPoint({ x: J[0], y: J[1], z: J[2] }, { x: b.at[0], y: b.at[1], z: b.at[2] }, false); }
        for (const i of wet) { const d = b.T - water.T[i]; if (abs(d) < 1) continue; const c = this.holds(b), w = water.m[i] * WATER, all = b.T > 100; const most = ((c * w) / (c + w)) * abs(d) * 0.4, q = max(-most, min(most, HASTE * b.s * b.s * 0.7 * (all ? 60000 : 500) * d * dt)); // water that boils off a face takes heat far faster than water that only washes it
          b.T -= q / c; water.T[i] += q / w; if (all) busy = true; } }
      if (b.wet > 0 && b.T > 100) { const c = this.holds(b), off = min(b.wet, ((b.T - 100) * c) / BOIL); b.wet -= off; b.T -= (off * BOIL) / c; this.steam += off; if (off > 0.02) this.said(world, "steam", b, off); if (b.wet < 0.01) b.wet = 0; }
      // stuff that burns, if it's hot, dry and has air
      const f = m.burns; if (f && b.T > f.at && b.wet < 0.02 * b.dry && open && (!wet || wet.length < 3)) { const r = min(1 - b.lost, (dt / f.lasts) * min(1.3, 0.35 + (b.T - f.at) / 500) * (0.4 + 0.6 * min(1, open / 3)) * (1 + min(1, air.gust(b.at) / 20))), J = r * b.dry * f.gives; b.lost += r; this.smoke += r * b.dry; b.T = min(1250, b.T + (J * 0.42) / this.holds(b)); air.warm(b.at, J * 0.58); this.fires.push(b); busy = true; if (b.lost > 0.93) gone.push(b); }
      // stuff that melts stops getting hotter until it has all gone
      const l = m.melts; if (l && b.T > l.at) { const c = this.holds(b), off = min(b.dry * (1 - b.lost), ((b.T - l.at) * c) / l.takes); b.lost += off / b.dry; b.T = l.at; if (off > 0) { busy = true; this.drip(world, b, l.into, off, l.at); } if (b.lost > 0.985) { this.drip(world, b, l.into, b.dry * (1 - b.lost), l.at); b.lost = 1; gone.push(b); } }
      // life: heat, cold and wounds take it. It runs along whatever is alive and joined
      if (b.lives) { if (b.T > 70 || b.T < -30) b.life = max(0, b.life - dt * 0.25 * min(3, abs(b.T - 20) / 100)); if (b.worn > (b.scar || 0)) { b.life = max(0, b.life - (b.worn - (b.scar || 0)) * 0.35); b.scar = b.worn; } if (b.grow) { b.life = max(0, min(1, b.life + b.grow * dt * 0.2)); if (b.grow > 0 && b.life < 1) busy = true; } }
      const soft = m.softens ? max(0.12, 1 - max(0, b.T - m.softens) / m.softens) : 1, sound = max(0.01, (1 - b.lost) * soft * (b.lives ? 0.03 + 0.97 * b.life ** 0.6 : 1)); if (abs(sound - b.sound) > 0.02 * b.sound) { b.sound = sound; changed.add(b.part); }
      const kg = b.dry * (1 - b.lost) + b.wet; if (abs(kg - b.kg) > 0.04 * b.kg && kg > 0.5) world.reweigh(b, kg);
      if (abs(b.T - b.near) > 2) busy = true;
    }
    if (B.some((b) => b.lives)) { for (const { a, b, g } of this.pairs) if (g && a.lives && b.lives) { const d = (a.life - b.life) * min(0.12, dt * 1.2); a.life -= d; b.life += d; } for (const p of world.parts) if (p.blocks[0].lives) { const heart = p.blocks.find((b) => b.heart); if (!heart || heart.life < 0.05) for (const b of p.blocks) if (b.life > 0) { b.life = max(0, b.life - dt * 0.3); busy = true; } } }
    if (odd) for (let i = 0; i < water.n; i++) { laws.at([water.x[i * 3], water.x[i * 3 + 1], water.x[i * 3 + 2]], null, dial); if (dial.warm !== ROOMY) { water.T[i] = max(0, water.T[i] + (HASTE * 4 * (dial.warm - water.T[i]) * dt) / (water.m[i] * WATER)); busy = true; } }
    // drops past boiling go off as steam, taking their heat with them
    for (let i = 0; i < water.n; i++) if (water.T[i] > 100) { const m = water.m[i], off = min(m, ((water.T[i] - 100) * m * WATER) / BOIL); water.m[i] -= off; water.kg -= off; water.T[i] = 100; water.mixed = true; this.steam += off; if (off > 0.05) world.said.push({ type: "steam", at: [water.x[i * 3], water.x[i * 3 + 1], water.x[i * 3 + 2]], kg: off }); if (water.m[i] < 0.5 * water.whole(i)) boiled.add(i); busy = true; }
    if (boiled.size) water.merge(boiled); for (const p of changed) if (p && !p.gone) world.uneasy.add(p); if (gone.length) world.vanish(gone); this.awake = busy; air.lit = this.fires.length > 0;
  }
  said(world, type, b, kg) { world.said.push({ type, at: b.at, kg }); }
  /** what melts off gathers until there's a whole drop of it, and the drop comes out where the block is open */
  drip(world, b, into, kg, T) { const m = MATERIALS[into], one = world.water.size(m), have = (this.spare[into] = (this.spare[into] || 0) + kg); let k = floor(have / one + 1e-9); if (!k) return; this.spare[into] -= k * one; const taken = new Set(b.joints.map((g) => g.k * 2 + (g.A === b ? 1 : 0))), ways = [[2, [0, -1, 0]], [0, [-1, 0, 0]], [1, [1, 0, 0]], [4, [0, 0, -1]], [5, [0, 0, 1]], [3, [0, 1, 0]]].filter(([q]) => !taken.has(q)), v = b.part ? world.speedOf(b) : [0, 0, 0]; for (; k > 0; k--) { const w = ways.length ? ways[(b.id + k + this.tick) % ways.length][1] : [0, 1, 0], d = b.part ? world.turn(b.part.q, w) : w, r = b.s / 2 + 0.1; world.water.add(m, into, [b.at[0] + d[0] * r, max(0.1, b.at[1] + d[1] * r), b.at[2] + d[2] * r], v, one, T); } }

  /** Charge arrives at a block or a drop and finds its way to the ground: through things, along water, and across small gaps.
   *  This works out how much goes each way, all at once. The heat it leaves and the life it takes follow from that */
  strike(world, at, J = 6e8) {
    this.key = null; this.beside(world); const { water } = world, B = this.list, nb = B.length, n = nb + water.n, E = [], ea = [], eb = [], eg = [], join = (a, b, g) => { ea.push(a); eb.push(b); eg.push(g); }, G = new Float64Array(n), runs = (b) => max(1e-6, b.m.wires + min(0.03, ((b.wet / (b.dry || 1)) * 0.1)) + (b.lives ? 0.06 * b.life : 0)), W = 0.05;
    for (const p of this.pairs) { const k = 2 / (1 / runs(p.a) + 1 / runs(p.b)); join(p.a.n, p.b.n, p.g || p.touch ? k * min(p.a.s, p.b.s) : 2e-6 / p.r); } for (const b of B) { const y = b.at[1] - b.s / 2; G[b.n] = y < 0.12 ? runs(b) * b.s : 3e-8 / (1 + y); }
    const T = this.touching(world); for (const [b, l] of T) for (const i of l) join(b.n, nb + i, 2 / (1 / max(runs(b), 1e-5) + 1 / W) / 3); if (water.n && water.was?.n === water.n) { const { A, from } = water.was; for (let i = 0; i < water.n; i++) for (let q = from[i]; q < from[i + 1]; q++) if (A[q] < water.n) join(nb + i, nb + A[q], W / 6); } for (let i = 0; i < water.n; i++) G[nb + i] = water.x[i * 3 + 1] < 0.35 ? 2e-5 : 3e-8; // living things carry charge well, and a stone floor doesn't
    // where it comes in: whatever is nearest to the point
    let hit = -1, best = 0.9; const place = (i) => (i < nb ? B[i].at : [water.x[(i - nb) * 3], water.x[(i - nb) * 3 + 1], water.x[(i - nb) * 3 + 2]]); for (let i = 0; i < n; i++) { const q = place(i), r = hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]) - (i < nb ? B[i].s / 2 : 0.1); if (r < best) { best = r; hit = i; } } const sky = { a: [at[0] + 1.5, at[1] + 26, at[2] - 1], b: at, i: 1, sky: true }; if (hit < 0) { this.sparks.push({ t: world.t, lines: [sky] }); world.said.push({ type: "bolt", at }); return { hit: null, share: new Map(), ground: 1 }; }
    // the pressure at every spot, so that as much comes in as goes out
    const m = ea.length, D = G.slice(); for (let e = 0; e < m; e++) { D[ea[e]] += eg[e]; D[eb[e]] += eg[e]; } const V = new Float64Array(n), r = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), Q = new Float64Array(n); r[hit] = 1; let rz = 0; for (let i = 0; i < n; i++) { z[i] = r[i] / D[i]; p[i] = z[i]; rz += r[i] * z[i]; } const first = rz; for (let it = 0; it < 900 && rz > first * 1e-14; it++) { for (let i = 0; i < n; i++) Q[i] = G[i] * p[i]; for (let e = 0; e < m; e++) { const f = eg[e] * (p[ea[e]] - p[eb[e]]); Q[ea[e]] += f; Q[eb[e]] -= f; } let pq = 0; for (let i = 0; i < n; i++) pq += p[i] * Q[i]; const al = rz / pq; let next = 0; for (let i = 0; i < n; i++) { V[i] += al * p[i]; r[i] -= al * Q[i]; z[i] = r[i] / D[i]; next += r[i] * z[i]; } const be = next / rz; rz = next; for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i]; }
    const through = new Float64Array(n), heat = new Float64Array(n); let ground = 0, sum = 0; const body = new Map(), feels = (i, f) => { const b = B[i]; if (i < nb && b.lives) body.set(b.part, (body.get(b.part) || 0) + f / 2); }; feels(hit, 1); for (let e = 0; e < m; e++) { const d = V[ea[e]] - V[eb[e]], f = abs(eg[e] * d), h = f * abs(d) * 0.5; through[ea[e]] += f / 2; through[eb[e]] += f / 2; if (ea[e] >= nb || eb[e] >= nb || B[ea[e]].part !== B[eb[e]].part) { feels(ea[e], f); feels(eb[e], f); } heat[ea[e]] += h; heat[eb[e]] += h; sum += 2 * h; if (f > 0.03) E.push([f, ea[e], eb[e]]); } for (let i = 0; i < n; i++) { const f = G[i] * V[i]; through[i] += f / 2; feels(i, f); ground += f; heat[i] += f * V[i]; sum += f * V[i]; if (f > 0.03) E.push([f, i, -1]); } through[hit] += 0.5;
    const share = new Map(); for (let i = 0; i < n; i++) { const j = 0.7 * J * (heat[i] / sum) + (i === hit ? 0.3 * J : 0); if (i < nb) { const b = B[i]; share.set(b, through[i]); if (j > 100) b.T = min(2500, b.T + j / this.holds(b)); if (b.lives) b.life = max(0, b.life - 1.5 * through[i] - 0.45 * (body.get(b.part) || 0)); } else if (j > 100) water.T[i - nb] += j / (water.m[i - nb] * WATER); }
    E.sort((a, b) => b[0] - a[0]); const drops = through.subarray(nb); this.sparks.push({ t: world.t, lines: [sky, ...E.slice(0, 160).map(([i, a, b]) => { const p = place(a), q = b < 0 ? [p[0], 0.02, p[2]] : place(b); return { a: p, b: q, i }; })] }); world.said.push({ type: "bolt", at }); this.awake = true; this.tick = 0; return { hit: hit < nb ? B[hit] : "drop", share, body, drops, ground };
  }
  save() { return { tick: this.tick, awake: this.awake, steam: this.steam, smoke: this.smoke, spare: { ...this.spare } }; }
  restore(s) { Object.assign(this, s, { spare: { ...s.spare }, fires: [], sparks: [], key: null }); }
}
export const KEPT = ["T", "dry", "lost", "wet", "life", "sound", "kg", "scar"]; // what a block remembers of all this
void exp;
