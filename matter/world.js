// world.js: things made of matter, the laws where they are, and what passes between them.
//
// The rules this file keeps (tests/run.js holds it to them):
//   it never asks what a thing is called, what it's for, or what made it
//   nothing is given a fate. Things move because they're pushed, and come apart because a joint carried too much
//   whatever one thing loses, another gains, and opening a crack costs energy that has to come from somewhere
//   there's no chance in it. The same start always gives the same end
//
// Rapier (https://rapier.rs) finds what touches what and moves whole pieces. Everything else is here and in glue.js.
import { MATERIALS, lent } from "./materials.js"; import { Laws, ORDINARY, fresh } from "./dials.js"; import { build, dice } from "./recipe.js"; import { settle, carried, near } from "./glue.js"; import { Water } from "./water.js"; import { Air } from "./air.js"; import { Spread, KEPT } from "./spread.js"; import { Writs } from "./writs.js";
const { max, min, abs, sqrt, hypot } = Math;
export const DT = 1 / 60, SOLVES = 14; // how many load sums one moment may spend
const turn = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const back = (q, v) => turn([-q[0], -q[1], -q[2], q[3]], v), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vec = (o) => ({ x: o[0], y: o[1], z: o[2] });
export { turn, back, cross, dot };
/** the laws a piece carries: its thing's, and any written on the piece itself */
const own = (p) => p.own || p.thing.laws;

export class World {
  constructor(R, { floor = 40, sides = 0 } = {}) {
    this.R = R; this.floor = floor; this.w = new R.World(vec(ORDINARY.down)); this.w.timestep = DT; this.events = new R.EventQueue(true); this.laws = new Laws(); this.seen = 0; this.t = 0;
    this.things = []; this.blocks = []; this.parts = []; this.of = new Map(); this.said = []; this.next = 1; this.water = new Water(); this.air = new Air(); this.spread = new Spread(); this.uneasy = new Set(); this.shaped = 0; this.bonds = []; this.owed = new Map(); this.turn = turn; this.back = back; this.ordinary = ORDINARY.down; this.count = 0; this.dial = fresh(); this.scars = []; this.writs = new Writs(this);
    this.w.createCollider(R.ColliderDesc.cuboid(floor, 1, floor).setFriction(0.8), this.w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0, -1, 0)));
    if (sides) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.w.createCollider(R.ColliderDesc.cuboid(x ? 1 : floor, sides, z ? 1 : floor).setFriction(0.6), this.w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x * (floor + 1), sides, z * (floor + 1))));
  }
  // ---------------------------------------------------------------- making things
  make(recipe) {
    for (const p of recipe.made) if (p.of && MATERIALS[p.of].pours) { const at = recipe.at || [0, 0, 0], f = p.from || [0, 0, 0], lo = [at[0] + f[0] - p.box[0] / 2, at[1] + f[1], at[2] + f[2] - p.box[2] / 2]; this.water.pour(MATERIALS[p.of], lo, lo.map((v, a) => v + p.box[a]), recipe.moving, p.of, this.blocks.length ? (c) => this.parts.some((p) => { const l = back(p.q, [c[0] - p.t[0], c[1] - p.t[1], c[2] - p.t[2]]); return p.blocks.some((b) => max(abs(l[0] - b.l[0]), abs(l[1] - b.l[1]), abs(l[2] - b.l[2])) < b.s / 2 + 0.12); }) : null, p.warm); }
    if (recipe.made.every((p) => p.of && MATERIALS[p.of].pours)) return null; if (recipe.made.some((p) => p.of && MATERIALS[p.of].pours)) recipe = { ...recipe, made: recipe.made.filter((p) => !p.of || !MATERIALS[p.of].pours) };
    const made = build(recipe), thing = { id: this.next++, name: recipe.name || "", recipe, s: made.s, laws: recipe.laws || null }, base = this.count, a = (recipe.turn || 0) / 2, q = [0, Math.sin(a), 0, Math.cos(a)];
    const mine = made.blocks.map((b, i) => ({ id: base + i, thing, m: MATERIALS[b.of], base: MATERIALS[b.of], lend: null, of: b.of, l: b.l, g: b.g, corners: b.corners, s: made.s, kg: MATERIALS[b.of].heavy * made.s ** 3, heft: 1, joints: [], part: null, inner: [0, 0, 0, 0, 0, 0], felt: null, lean: null, worn: 0, first: 0 })); mine.forEach((b, i) => this.spread.begin(b, made.blocks[i].from)); if (recipe.heart) { const h = recipe.heart; mine.reduce((a, b) => (hypot(...b.l.map((v, i) => v - h[i])) < hypot(...a.l.map((v, i) => v - h[i])) ? b : a)).heart = true; }
    for (const j of made.joints) { const A = mine[j.a], B = j.b < 0 ? null : mine[j.b], m = j.of ? MATERIALS[j.of] : weaker(A.m, B?.m), g = { A, B, k: j.k, e: j.e || 1, m, of: j.of ? m : null, cut: false, near: 0 }; A.joints.push(g); A.first++; if (B) { B.joints.push(g); B.first++; A.inner[j.k * 2 + 1] = 1; B.inner[j.k * 2] = 1; } }
    this.count += mine.length; this.blocks.push(...mine); this.things.push(thing);
    for (const c of pieces(mine)) this.part(thing, c, [...(recipe.at || [0, 0, 0])], q, recipe.moving || [0, 0, 0], recipe.spinning || [0, 0, 0]); return thing;
  }
  /** one whole piece: blocks that are still joined, and the body that carries them */
  part(thing, blocks, t, q, v, w) {
    const R = this.R, rooted = blocks.some((b) => b.joints.some((g) => !g.B)), d = (rooted ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic().setLinvel(...v).setAngvel(vec(w)).setCcdEnabled(blocks.length < 80)).setTranslation(...t).setRotation({ x: q[0], y: q[1], z: q[2], w: q[3] }), body = this.w.createRigidBody(d), p = { id: this.next++, thing, blocks, body, rooted, t, q, v: rooted ? [0, 0, 0] : v, w: rooted ? [0, 0, 0] : w, old: null, X: null, load: null, still: false };
    for (const b of blocks) this.skin(b, p); this.weigh(p); this.parts.push(p); return p;
  }
  skin(b, p) {
    const R = this.R, rough = b.thing.recipe.rough >= 1, bumpy = rough ? 1 : 0.12, snug = rough ? 0.95 : 0.93, pts = new Float32Array(24); b.corners.forEach((c, i) => { for (let a = 0; a < 3; a++) { const flat = ((i >> a) & 1 ? 0.5 : -0.5) * b.s; pts[i * 3 + a] = (flat + (c[a] - b.l[a] - flat) * bumpy) * (b.inner[a * 2 + ((i >> a) & 1)] ? snug : 1); } }); const I = (b.kg * b.heft * b.s * b.s) / 6, d = (R.ColliderDesc.convexHull(pts) || R.ColliderDesc.cuboid(b.s * 0.46, b.s * 0.46, b.s * 0.46)).setTranslation(...b.l).setFriction(b.m.grip).setRestitution(b.m.bounce).setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(0).setMassProperties(b.kg * b.heft, { x: 0, y: 0, z: 0 }, { x: I, y: I, z: I }, { x: 0, y: 0, z: 0, w: 1 });
    b.part = p; b.c = this.w.createCollider(d, p.body).handle; this.of.set(b.c, b);
  }
  /** the law a block is under, with whatever it has been lent */
  sense(b, at = this.where(b)) { const o = this.laws.at(at, own(b.part), this.dial, b.part); if (o.lend !== b.lend) this.lend(b, o.lend); if (b.lend) o.heft *= b.m.heavy / b.base.heavy; return o; }
  lend(b, lend) { const was = b.m.look; b.lend = lend; b.m = lent(b.base, lend); if (b.m.look !== was) this.shaped++; const c = this.w.getCollider(b.c); c.setFriction(b.m.grip); c.setRestitution(b.m.bounce); for (const g of b.joints) this.tie(g); this.uneasy.add(b.part); this.spread.awake = true; }
  tie(g) { const l = g.A.lend || g.B?.lend || null; g.lent = !!l; g.m = g.of ? lent(g.of, l) : weaker(g.A.m, g.B?.m); }
  /** give a thing laws of its own, that go where it goes. Null takes them away */
  charm(thing, laws) { thing.laws = laws; this.laws.version++; }
  /** does anything carry laws about with it? */
  charmed() { return this.things.some((t) => t.laws) || this.parts.some((p) => p.own); }
  weigh(p) { let m = 0, c = [0, 0, 0]; for (const b of p.blocks) { const k = b.kg * b.heft; m += k; for (let a = 0; a < 3; a++) c[a] += k * b.l[a]; } p.kg = m; p.com = c.map((v) => v / m); }
  /** something flowing pushes on a block at a point. Its body moves by it, and its joints have to carry it */
  push(b, at, J, dt) { const p = b.part, f = (b.flow ||= [0, 0, 0]); for (let a = 0; a < 3; a++) f[a] += J[a] / dt; if (p.rooted) return; let o = this.owed.get(p); if (!o) this.owed.set(p, (o = [0, 0, 0, 0, 0, 0, this.middle(p)])); const r = [at[0] - o[6][0], at[1] - o[6][1], at[2] - o[6][2]]; for (let a = 0; a < 3; a++) o[a] += J[a]; const t = cross(r, J); for (let a = 0; a < 3; a++) o[3 + a] += t[a]; }
  flows() {
    this.owed.clear(); for (const b of this.wet || []) b.flow = null; if (this.bonds.length) this.cling(); for (const p of this.parts) if (own(p)) { const l = [own(p)].flat(); if (l.some((o) => o.wind || o.thick)) this.gale(p, l.some((o) => o.wind)); } this.water.step(DT, this); this.air.step(DT, this); const wet = []; for (const p of this.parts) for (const b of p.blocks) if (b.flow || (b.soak && hypot(...b.soak) > b.kg * 0.05)) wet.push(b); else b.soak = null; this.wet = wet;
    for (const [p, o] of this.owed) { const wake = !p.still || hypot(o[0], o[1], o[2]) > p.kg * 0.02; p.body.applyImpulse(vec(o), wake); p.body.applyTorqueImpulse(vec(o.slice(3, 6)), wake); }
  }
  /** wind or thick air that belongs to one thing: every open block feels it, and it's felt nowhere else */
  gale(p, blown) { const at = this.middle(p), o = this.laws.at(at, own(p), this.dial, p), W = [...o.wind], d = [...o.down], t = o.thick; for (const b of p.blocks) { if (b.joints.length > 5) continue; const v = p.rooted ? [0, 0, 0] : this.speed(p.v, p.w, p.q, b.l, p.com), r = v.map((q, a) => (blown ? W[a] : 0) - q), k = min(0.6 * 1.2 * t * b.s * b.s * hypot(...r), (0.2 * b.kg) / DT); this.push(b, this.where(b), r.map((q, a) => (q * k - (t > 1 ? 1.2 * t * b.s ** 3 * d[a] : 0)) * DT), DT); } }
  /** where a block is now */
  where(b) { const r = turn(b.part.q, b.l); return [r[0] + b.part.t[0], r[1] + b.part.t[1], r[2] + b.part.t[2]]; }
  /** is something asleep still sitting on this? Rapier stops reporting pushes between things that have gone to sleep */
  resting(b) { let yes = false; this.w.contactPairsWith(this.w.getCollider(b.c), (c) => { const o = this.of.get(c.handle); if (o && o.part.still) yes = true; }); return yes; }
  /** how fast a block was going, just before this moment */
  speedOf(b) { const p = b.part, o = p.old || p; return p.rooted ? [0, 0, 0] : this.speed(o.v, o.w, o.q, b.l, p.com); }
  middle(p) { const r = turn(p.q, p.com); return [r[0] + p.t[0], r[1] + p.t[1], r[2] + p.t[2]]; }
  /** the first block a line meets, and how far along: from a point o, in a direction d one metre long */
  /** every surface a line meets, nearest first: where it goes into something solid, each time, and then the ground */
  layers(o, d) {
    const l = [], ground = d[1] < 0 ? -o[1] / d[1] : Infinity; for (const p of this.parts) { const O = back(p.q, [o[0] - p.t[0], o[1] - p.t[1], o[2] - p.t[2]]), D = back(p.q, d); for (const b of p.blocks) { let a = 0, z = ground; for (let i = 0; i < 3 && a <= z; i++) { const h = b.s / 2, k = 1 / (D[i] || 1e-12), u = (b.l[i] - h - O[i]) * k, v = (b.l[i] + h - O[i]) * k; a = max(a, min(u, v)); z = min(z, max(u, v)); } if (a < z) l.push([a, z, b]); } } l.sort((a, b) => a[0] - b[0]);
    const out = []; let end = -1; for (const [a, z, b] of l) { if (a > end + 0.04) out.push({ far: a, block: b }); end = max(end, z); } if (ground < Infinity && ground > end + 0.04) out.push({ far: ground, block: null }); return out;
  }
  /** set pieces, and drops, down somewhere else. turned: how far round the upright, about a point. Only the room's visitor does this. No law can */
  shift(parts, drops, by, turned = 0, mid = [0, 0, 0]) {
    const s = Math.sin(turned / 2), c = Math.cos(turned / 2), Q = [0, s, 0, c], go = (v) => (turned ? turn(Q, v.map((x, a) => x - mid[a])).map((x, a) => x + mid[a] + by[a]) : v.map((x, a) => x + by[a])), all = new Set(parts);
    for (const p of parts) { p.t = go(p.t); if (turned) { const [x, y, z, w] = p.q; p.q = [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y]; } p.old = null; p.body.setTranslation({ x: p.t[0], y: p.t[1], z: p.t[2] }, true); p.body.setRotation({ x: p.q[0], y: p.q[1], z: p.q[2], w: p.q[3] }, true); p.load = null; this.uneasy.add(p); for (const b of p.blocks) b.stand = null; }
    const { x, v } = this.water; for (const i of drops) { const q = go([x[i * 3], x[i * 3 + 1], x[i * 3 + 2]]), u = turned ? turn(Q, [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]) : null; for (let a = 0; a < 3; a++) { x[i * 3 + a] = q[a]; if (u) v[i * 3 + a] = u[a]; } } this.water.quiet = 0; this.water.was = null; this.spread.key = null; this.laws.version++; this.bonds = this.bonds.filter((j) => all.has(j.a.part) === all.has(j.b.part));
  }
  /** does this piece run into anything, apart from those? */
  meets(p, but) {
    let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; const at = p.blocks.map((b) => { const q = this.where(b); for (let a = 0; a < 3; a++) { lo[a] = min(lo[a], q[a] - 1); hi[a] = max(hi[a], q[a] + 1); } return [q, b.s]; });
    for (const o of this.parts) { if (but.has(o)) continue; for (const b of o.blocks) { const c = this.where(b); if (c.some((v, a) => v < lo[a] || v > hi[a])) continue; for (const [q, s] of at) { const l = back(o.q, [q[0] - c[0], q[1] - c[1], q[2] - c[2]]); if (max(abs(l[0]), abs(l[1]), abs(l[2])) < (s + b.s) * 0.47) return true; } } } return false;
  }
  along(o, d, but) { // but: a piece to look through
    let far = Infinity, block = null; for (const p of this.parts) { if (p === but) continue; const O = back(p.q, [o[0] - p.t[0], o[1] - p.t[1], o[2] - p.t[2]]), D = back(p.q, d); for (const b of p.blocks) { let a = 0, z = far; for (let i = 0; i < 3 && a <= z; i++) { const h = b.s / 2, k = 1 / (D[i] || 1e-12), u = (b.l[i] - h - O[i]) * k, v = (b.l[i] + h - O[i]) * k; a = max(a, min(u, v)); z = min(z, max(u, v)); } if (a <= z && a < far) { far = a; block = b; } } }
    const ground = d[1] < 0 ? -o[1] / d[1] : Infinity; return ground < far ? { far: ground, block: null } : { far, block };
  }
  remove(thing) { for (const p of this.parts.filter((p) => p.thing === thing)) { for (const b of p.blocks) { this.of.delete(b.c); b.part = null; b.gone = true; } p.gone = true; this.uneasy.delete(p); this.w.removeRigidBody(p.body); } this.parts = this.parts.filter((p) => p.thing !== thing); this.things = this.things.filter((t) => t !== thing); this.blocks = this.blocks.filter((b) => b.thing !== thing); }

  // ---------------------------------------------------------------- one moment
  step() {
    this.t += DT; this.writs.step(); const { w } = this, changed = this.laws.version !== this.seen, odd = this.laws.places.length > 0; this.seen = this.laws.version;
    if (changed) for (const p of this.parts) for (const b of p.blocks) this.sense(b);
    this.spread.step(DT, this); const charmed = this.charmed();
    // 1. the laws where everything is. Ordinary weight is already in; this adds only what a place or a thing makes different
    for (const p of this.parts) if (!p.rooted && (changed || odd || own(p))) { if (!changed && p.still) continue; this.obey(p, changed); }
    if (this.water.n || this.bonds.length || this.air.awake || this.air.hot || this.air.lit || this.wet?.length || changed || charmed || this.laws.places.length) this.flows();
    // 2. move everything, and find what hit what
    w.step(this.events); const hits = (this.hits = []);
    this.events.drainContactForceEvents((e) => { const f = e.totalForce(); const h = { A: this.of.get(e.collider1()), B: this.of.get(e.collider2()), f: [f.x, f.y, f.z], share: 1 }; hits.push(h); });
    const touched = new Set(); for (const p of this.parts) { if (p.rooted) continue; const was = p.still; p.still = p.body.isSleeping(); if (p.still && was) continue; p.old = { t: p.t, q: p.q, v: p.v, w: p.w }; const t = p.body.translation(), q = p.body.rotation(), v = p.body.linvel(), o = p.body.angvel(); p.t = [t.x, t.y, t.z]; p.q = [q.x, q.y, q.z, q.w]; p.v = [v.x, v.y, v.z]; p.w = [o.x, o.y, o.z]; if (dot(p.w, p.w) > 25) touched.add(p); }
    for (const h of hits) { // Rapier gives the push on the second of the two. The first gets the same, the other way
      const { A, B, f } = h, u = A ? this.speedOf(A) : [0, 0, 0], v = B ? this.speedOf(B) : [0, 0, 0], fast = hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]), force = hypot(...f);
      if (A) { (A.felt ||= []).push(h); touched.add(A.part); } if (B) { (B.felt ||= []).push(h); touched.add(B.part); }
      if (fast > 1.2 && force * DT > 40) this.said.push({ type: "hit", at: this.where(B || A), push: force * DT, fast, of: (B || A).of });
    }
    // what's been leaning on a block for a while is a steady load. Whatever is on top of that is a blow
    for (const p of this.parts) if (!p.still || p.rooted) for (const b of p.blocks) { if (!b.felt && !b.lean) continue; const l = (b.lean ||= [0, 0, 0]), now = [0, 0, 0]; if (b.felt) for (const h of b.felt) { const e = h.B === b ? 1 : -1; for (let a = 0; a < 3; a++) now[a] += e * h.f[a]; } else if (p.rooted && this.resting(b)) continue; for (let a = 0; a < 3; a++) l[a] += (now[a] - l[a]) * (b.felt ? 0.12 : 0.4); if (!b.felt && hypot(...l) < b.kg) b.lean = null; touched.add(p); }
    for (const b of this.wet || []) { const l = (b.soak ||= [0, 0, 0]); for (let a = 0; a < 3; a++) l[a] += ((b.flow?.[a] || 0) - l[a]) * 0.2; touched.add(b.part); }
    for (const p of this.uneasy) if (!p.gone) { p.load = null; touched.add(p); } this.uneasy.clear();
    for (const p of this.parts) if (changed || p.worst === undefined) touched.add(p);
    // 3. how hard is every joint pulled? Whatever is closest to breaking goes first, because once it has gone the push stops growing
    let spend = SOLVES; const over = [], look = (p) => { if (p.blocks.length < 2 || p.gone) return; const r = this.measure(p, changed); if (r === null) return; spend--; if (r >= 1) over.push(p); };
    for (const p of [...touched].sort((a, b) => a.id - b.id)) { if (spend <= -SOLVES) { p.load = null; continue; } look(p); }
    spend = SOLVES; while (over.length && spend > 0) { let k = 0; for (let i = 1; i < over.length; i++) if (over[i].worst > over[k].worst) k = i; const [p] = over.splice(k, 1); for (const q of this.crack(p)) { const i = over.indexOf(q); if (i >= 0) over.splice(i, 1); look(q); } }
    for (const { A, B } of hits) { if (A) A.felt = null; if (B) B.felt = null; }
    if (this.said.length > 300) this.said.splice(0, this.said.length - 300);
  }
  // a place or a thing with laws of its own: the difference it makes to weight and heft
  obey(p, wake) {
    const { dial } = this; let F = [0, 0, 0], T = [0, 0, 0], heavier = false; const m = this.middle(p); for (const b of p.blocks) { const at = this.where(b); this.sense(b, at); if (abs(dial.heft - b.heft) > 0.01 * b.heft) { b.heft = dial.heft; heavier = true; const I = (b.kg * b.heft * b.s * b.s) / 6; this.w.getCollider(b.c).setMassProperties(b.kg * b.heft, { x: 0, y: 0, z: 0 }, { x: I, y: I, z: I }, { x: 0, y: 0, z: 0, w: 1 }); } const k = b.kg * b.heft, f = [0, 1, 2].map((a) => k * (dial.down[a] - ORDINARY.down[a])); if (dial.still) { const v = this.speed(p.v, p.w, p.q, b.l, p.com), s = k * min(dial.still, 25); for (let a = 0; a < 3; a++) f[a] -= s * v[a]; } const t = cross([at[0] - m[0], at[1] - m[1], at[2] - m[2]], f); for (let a = 0; a < 3; a++) { F[a] += f[a]; T[a] += t[a]; } }
    if (heavier) this.weigh(p); p.body.resetForces(false); p.body.resetTorques(false); p.body.addForce(vec(F), wake); p.body.addTorque(vec(T), wake);
  }
  /** the load through one piece: how near its worst joint is to letting go. Null if nothing much has changed */
  measure(p, force) {
    const { blocks } = p, n = blocks.length, s = p.thing.s, F = new Float64Array(n * 3), M = new Float64Array(n * 3), o = this.dial, holds = new Float64Array(n); let hard = false; const lean = [0, 0, 0], H = new Float64Array(n * 3), seat = new Float64Array(n * 3); blocks.forEach((b, i) => { b.i = i; if (b.lean) seat.set(b.lean, i * 3); }); this.share(blocks, seat);
    let S = [0, 0, 0], T = [0, 0, 0]; const spin = back(p.q, p.old?.w || p.w); blocks.forEach((b, i) => { this.sense(b); holds[i] = o.hold * b.sound; const k = b.kg * o.heft; for (let a = 0; a < 3; a++) lean[a] = k * o.down[a] + seat[i * 3 + a] + (b.soak ? b.soak[a] : 0);
      if (b.felt) { const now = [0, 0, 0]; for (const h of b.felt) { const e = (h.B === b ? 1 : -1) * h.share; for (let a = 0; a < 3; a++) now[a] += e * h.f[a]; } for (let a = 0; a < 3; a++) now[a] -= b.lean?.[a] || 0; if (hypot(...now) > 5 * b.kg) { hard = true; H.set(back(p.q, now), i * 3); } } const f = back(p.q, lean); if (!p.rooted) { const r = [0, 1, 2].map((a) => b.l[a] - p.com[a]), out = cross(spin, cross(spin, r)); for (let a = 0; a < 3; a++) f[a] -= k * out[a]; } for (let a = 0; a < 3; a++) { F[i * 3 + a] = f[a]; S[a] += f[a]; } });
    // a piece that's free to move takes up most of the push by moving. Only the unevenness is left for the joints
    if (!p.rooted) { let I = [0, 0, 0, 0, 0, 0], m = 0; blocks.forEach((b, i) => { const k = b.kg * b.heft, r = [0, 1, 2].map((a) => b.l[a] - p.com[a]), t = cross(r, [F[i * 3], F[i * 3 + 1], F[i * 3 + 2]]), e = (k * s * s) / 6; m += k; for (let a = 0; a < 3; a++) T[a] += t[a]; I[0] += k * (r[1] ** 2 + r[2] ** 2) + e; I[1] += k * (r[0] ** 2 + r[2] ** 2) + e; I[2] += k * (r[0] ** 2 + r[1] ** 2) + e; I[3] -= k * r[0] * r[1]; I[4] -= k * r[0] * r[2]; I[5] -= k * r[1] * r[2]; }); const al = solve3(I, T); blocks.forEach((b, i) => { const k = b.kg * b.heft, r = [0, 1, 2].map((a) => b.l[a] - p.com[a]), g = cross(al, r), e = (k * s * s) / 6; for (let a = 0; a < 3; a++) { F[i * 3 + a] -= k * (S[a] / m + g[a]); M[i * 3 + a] -= e * al[a]; } }); }
    let same = false; if (p.load && p.X && p.load.length === F.length && !p.joints?.stale) { let d = 0, z = 0; for (let i = 0; i < F.length; i++) { d += (F[i] - p.load[i]) ** 2; z += p.load[i] ** 2; } same = d < 0.0025 * z + 1; } if (same && !hard && !force) return null;
    if (!p.joints || p.joints.stale) { const seen = new Set(); p.joints = []; for (const b of blocks) for (const g of b.joints) if (!seen.has(g)) { seen.add(g); p.joints.push(g); } }
    if (!p.X || p.X.length !== n * 6) p.X = new Float64Array(n * 6); const J = p.joints.map((g) => [g.A.i, g.B ? g.B.i : -1, g.k, g.e]); if (!same) { settle({ n, s, joints: J, F, M, X: p.X, most: 260, close: hard ? 2e-2 : 4e-3 }); p.load = F; if (hard) this.uneasy.add(p); } // in the middle of a blow a rougher answer will do. It is worked out properly next moment
    let X = p.X, blow = null; if (hard) this.share(blocks, H); if (hard) { // a blow, on top of the steady load
      let E = 0; for (const b of blocks) E += b.m.stiff / n; const W = new Float64Array(n); X = p.jolt?.t === this.t && p.jolt.X.length === n * 6 ? p.jolt.X : new Float64Array(n * 6); blocks.forEach((b, i) => { W[i] = (b.kg * b.heft) / (DT * DT * E); }); settle({ n, s, joints: J, F: H, W, X, most: 160, close: 1e-2 }); p.jolt = { t: this.t, X }; blow = X; X = X.slice(); for (let i = 0; i < X.length; i++) X[i] += p.X[i]; }
    // squeeze something hard and suddenly and it bulges at the sides, which pulls it apart crossways. That's why brittle things shatter
    const c = {}; let burst = null; if (hard) { burst = new Float64Array(n * 3); p.joints.forEach((g, j) => { carried(J[j], blow, s, c); burst[g.A.i * 3 + g.k] += c.press / 2; if (g.B) burst[g.B.i * 3 + g.k] += c.press / 2; }); blocks.forEach((b, i) => { for (let a = 0; a < 3; a++) burst[i * 3 + a] += abs(H[i * 3 + a]) / (2 * s * s); }); }
    let worst = 0; p.joints.forEach((g, j) => { carried(J[j], X, s, c); if (burst && g.B) { const u = (g.k + 1) % 3, v = (g.k + 2) % 3, a = g.A.i * 3, b = g.B.i * 3; c.pull += (g.m.split * (burst[a + u] + burst[a + v] + burst[b + u] + burst[b + v])) / 2; } g.near = near(c, g.m, g.B ? min(holds[g.A.i], holds[g.B.i]) : holds[g.A.i]) + (g.swell > 0.5 ? g.swell ** 2 : 0); if (g.near > worst) worst = g.near; }); p.worst = worst; p.hard = hard; return worst;
  }
  /** a block has got heavier or lighter */
  reweigh(b, kg) { b.kg = kg; const p = b.part, I = (kg * b.heft * b.s * b.s) / 6; this.w.getCollider(b.c).setMassProperties(kg * b.heft, { x: 0, y: 0, z: 0 }, { x: I, y: I, z: I }, { x: 0, y: 0, z: 0, w: 1 }); this.weigh(p); this.uneasy.add(p); if (!p.rooted && p.still) { p.body.wakeUp(); p.still = false; } }
  /** What sets against something sticks to it. A bond pulls the two back to where they were when it set, and lets go if that takes
   *  more than the weaker of them could bear */
  stick(a, b) { const A = this.where(a), B = this.where(b), at = [0, 1, 2].map((i) => (A[i] + B[i]) / 2), into = (p) => back(p.q, [at[0] - p.t[0], at[1] - p.t[1], at[2] - p.t[2]]); this.bonds.push({ a, b, la: into(a.part), lb: into(b.part), most: min(a.m.pull, b.m.pull) * min(a.s, b.s) ** 2 * 0.7 }); }
  cling() {
    const on = (p, l) => { const r = turn(p.q, l); return [r[0] + p.t[0], r[1] + p.t[1], r[2] + p.t[2]]; }, many = new Map(); this.bonds = this.bonds.filter((j) => !j.a.gone && !j.b.gone && j.a.part && j.b.part && j.a.part !== j.b.part && !(j.a.part.rooted && j.b.part.rooted)); for (const j of this.bonds) for (const p of [j.a.part, j.b.part]) many.set(p, (many.get(p) || 0) + 1);
    this.bonds = this.bonds.filter((j) => { const P = j.a.part, Q = j.b.part, u = P.rooted || P.still, v = Q.rooted || Q.still; if (u && v) return true; const x = on(P, j.la), y = on(Q, j.lb), s = (p, l) => (p.rooted ? [0, 0, 0] : this.speed(p.v, p.w, p.q, l, p.com)), a = s(P, j.la), b = s(Q, j.lb), kg = min(P.rooted ? Infinity : P.kg / many.get(P), Q.rooted ? Infinity : Q.kg / many.get(Q)), k = (kg / (DT * DT)) * 0.12, c = (kg / DT) * 0.35, f = [0, 1, 2].map((i) => k * (y[i] - x[i]) + c * (b[i] - a[i])), F = hypot(...f); if (F > j.most * min(j.a.sound, j.b.sound)) { this.said.push({ type: "crack", at: x, n: 1, of: j.a.of }); return false; } this.push(j.a, x, f.map((q) => q * DT), DT); this.push(j.b, y, f.map((q) => -q * DT), DT); return true; });
  }
  /** which block of a piece sits in which box of its own grid */
  cells(p) { if (!p.cells || p.cells.size !== p.blocks.length) { p.cells = new Map(); for (const b of p.blocks) p.cells.set(b.g.join(), b); } return p.cells; }
  /** A liquid has set. One more block, joined to whatever it set against: part of a piece already there, or the start of a new one.
   *  Rooted if it sets on the floor. share: how much of a whole block there was enough for */
  grow(p, g, of, share, T, s = 0.5) {
    const m = MATERIALS[of], thing = p ? p.thing : { id: this.next++, name: "", recipe: { name: "", rough: 0.3, made: [] }, s, laws: null }, C = p ? this.cells(p) : new Map(), corners = []; let l = g.map((v) => (v + 0.5) * s);
    for (let i = 0; i < 8; i++) { const d = [i & 1, (i >> 1) & 1, i >> 2]; let c = null; for (let j = 1; j < 8 && !c; j++) { const e = [0, 1, 2].map((a) => ((j >> a) & 1 ? (d[a] ? 1 : -1) : 0)), o = C.get(g.map((v, a) => v + e[a]).join()); if (o) { let k = 0; for (let a = 0; a < 3; a++) if (e[a] ? !d[a] : d[a]) k |= 1 << a; c = o.corners[k]; } } corners.push(c || d.map((v, a) => (g[a] + v) * s + (a === 1 && g[1] + v === 0 ? 0 : (dice(g[0] + d[0], g[1] + d[1], g[2] + d[2], a + 11) - 0.5) * s * 0.2))); }
    const b = { id: this.count++, thing, m, base: m, lend: null, of, l, g, corners, s, kg: m.heavy * s ** 3, heft: 1, joints: [], part: null, inner: [0, 0, 0, 0, 0, 0], felt: null, lean: null, worn: 0, first: 0 }; this.spread.begin(b); b.T = T; b.lost = 1 - share; b.sound = max(0.01, share); b.kg = b.dry * share; b.born = this.t;
    const join = (o, k, up) => { const A = up ? b : o, B = up ? o : b, j = { A, B, k, e: 1, m: weaker(A.m, B.m), cut: false, near: 0, calm: A.T - B.T }; A.joints.push(j); B.joints.push(j); for (const q of [A, B]) { q.first++; q.worn = 1 - q.joints.length / q.first; } }; for (let a = 0; a < 3; a++) for (const e of [-1, 1]) { const o = C.get(g.map((v, i) => v + (i === a ? e : 0)).join()); if (o) join(o, a, e > 0); }
    if (g[1] === 0 && (!p || (p.rooted && abs(p.t[1]) < 0.05))) { b.joints.push({ A: b, B: null, k: 1, e: -1, m, cut: false, near: 0 }); b.first++; }
    this.blocks.push(b); this.shaped++; if (!p) { this.things.push(thing); return this.part(thing, [b], [0, 0, 0], [0, 0, 0, 1], [0, 0, 0], [0, 0, 0]); } p.blocks.push(b); C.set(g.join(), b); this.skin(b, p); this.weigh(p); p.joints = null; p.X = null; p.load = null; this.uneasy.add(p); return p;
  }
  /** Two pieces that set in the same grid and have now met freeze into one */
  fuse(p, q, bare) {
    if (q.rooted && !p.rooted) [p, q] = [q, p]; const C = this.cells(p); if (q.blocks.some((b) => C.has(b.g.join()))) return p; for (const b of q.blocks) this.of.delete(b.c); this.w.removeRigidBody(q.body); q.gone = true; this.parts = this.parts.filter((o) => o !== q); for (const b of q.blocks) { b.thing = p.thing; b.stand = null; p.blocks.push(b); this.skin(b, p); }
    if (!this.parts.some((o) => o.thing === q.thing)) this.things = this.things.filter((t) => t !== q.thing); for (const b of q.blocks) C.set(b.g.join(), b); if (!bare) for (const b of q.blocks) for (let a = 0; a < 3; a++) for (const e of [-1, 1]) { const o = C.get(b.g.map((v, i) => v + (i === a ? e : 0)).join()); if (!o || q.blocks.includes(o)) continue; const A = e > 0 ? b : o, B = e > 0 ? o : b, j = { A, B, k: a, e: 1, m: weaker(A.m, B.m), cut: false, near: 0, calm: A.T - B.T }; A.joints.push(j); B.joints.push(j); for (const r of [A, B]) { r.first = max(r.first, r.joints.length); r.worn = 1 - r.joints.length / r.first; } }
    this.weigh(p); p.joints = null; p.X = null; p.load = null; this.uneasy.add(p); return p;
  }
  /** Where a law makes things grow, a crack closes if both sides are still lying where they were. dt: how long it has had */
  knit(dt) {
    if (this.scars.length > 4000) this.scars.splice(0, this.scars.length - 4000); const calm = (p) => p.rooted || dot(p.v, p.v) + dot(p.w, p.w) < 0.3, close = (t, q, u, r) => hypot(t[0] - u[0], t[1] - u[1], t[2] - u[2]) < 0.14 && abs(q[0] * r[0] + q[1] * r[1] + q[2] * r[2] + q[3] * r[3]) > 0.9994;
    this.scars = this.scars.filter((g) => { const { A, B } = g; if (A.gone || B?.gone || !A.part || (B && !B.part)) return false; const f = B ? min(A.grow || 0, B.grow || 0) : A.grow || 0; if (f <= 0) return true; let p = A.part; const q = B?.part;
      if (!calm(p) || (q && !calm(q)) || (B ? p !== q && !close(p.t, p.q, q.t, q.q) : !p.rooted && !close(p.t, p.q, ...g.spot))) return true; g.heal += f * dt * 0.3; if (g.heal < 1) return true;
      if (B && p !== q) { const n = this.parts.length; p = this.fuse(p, q, true); if (this.parts.length === n) return true; } if (!B && !p.rooted) { p.rooted = true; p.body.setBodyType(this.R.RigidBodyType.Fixed, true); p.v = [0, 0, 0]; p.w = [0, 0, 0]; p.still = false; }
      g.cut = false; g.swell = 0; g.near = 0; for (const b of B ? [A, B] : [A]) { b.joints.push(g); b.worn = max(0, 1 - b.joints.length / b.first); b.scar = min(b.scar || 0, b.worn); b.stand = null; } this.tie(g); p.joints = null; p.X = null; p.load = null; this.uneasy.add(p); this.cracked = max(0, (this.cracked || 0) - 1); this.spread.key = null; return false; });
  }
  /** blocks that have burnt or melted right away. Whatever they held up has to manage without them */
  vanish(list) {
    const by = new Map(); for (const b of list) by.has(b.part) ? by.get(b.part).push(b) : by.set(b.part, [b]); for (const [p, l] of by) { for (const b of l) { for (const g of b.joints) { g.cut = true; const o = g.A === b ? g.B : g.A; if (o) { o.joints = o.joints.filter((q) => q !== g); o.worn = 1 - o.joints.length / o.first; } } b.joints = []; this.of.delete(b.c); b.gone = true; b.part = null; b.stand = null; } const rest = p.blocks.filter((b) => !b.gone); if (!rest.length) { this.w.removeRigidBody(p.body); p.gone = true; this.parts = this.parts.filter((q) => q !== p); if (!this.parts.some((q) => q.thing === p.thing)) this.things = this.things.filter((t) => t !== p.thing); continue; } for (const b of l) this.w.removeCollider(this.w.getCollider(b.c), true); p.blocks = rest; for (const q of this.split(p, pieces(rest))) this.uneasy.add(q); }
    this.blocks = this.blocks.filter((b) => !b.gone); this.wet = (this.wet || []).filter((b) => !b.gone); this.cracked = (this.cracked || 0) + 1;
  }
  /** Two hard faces never meet perfectly. Neighbours that are both being touched share the push between them */
  share(blocks, F) { for (let pass = 0; pass < 4; pass++) { const G = F.slice(); let any = false; for (const b of blocks) if (b.felt || b.lean) for (const g of b.joints) if (g.A === b && g.B && (g.B.felt || g.B.lean)) { any = true; const i = b.i * 3, j = g.B.i * 3; for (let a = 0; a < 3; a++) { const d = (F[i + a] - F[j + a]) * 0.16; G[i + a] -= d; G[j + a] += d; } } if (!any) return; F.set(G); } }
  /** cut the joints that carry too much, and give back everything that needs looking at again */
  crack(p) {
    const { blocks, worst, hard } = p, s = p.thing.s;
    // what's there to pay for the cracks: the speed of whatever hit it, or its own. Something merely too heavy pays by falling
    let purse = Infinity; const others = new Set(); if (hard) { let e = 0; let wall = false; const felt = new Set(); for (const b of blocks) if (b.felt) for (const h of b.felt) { felt.add(h); const O = (h.A === b ? h.B : h.A)?.part; if (O && O !== p) others.add(O); if (!O || O.rooted) wall = true; } const mine = p.old?.v || p.v; for (const O of others) { if (O.rooted) continue; const v = O.old?.v || O.v, d = [v[0] - mine[0], v[1] - mine[1], v[2] - mine[2]], mu = p.rooted ? O.kg : (O.kg * p.kg) / (O.kg + p.kg); e += 0.5 * mu * dot(d, d); } if (!p.rooted && wall) e += 0.5 * p.kg * dot(mine, mine); if (e > 0.045 * (p.rooted ? 0 : p.kg) + 5) purse = e; p.felt = felt; }
    const over = p.joints.filter((g) => g.near >= max(1, worst * 0.6)).sort((a, b) => b.near - a.near || a.A.id - b.A.id || a.k - b.k); let spent = 0, cut = 0; for (const g of over) { const e = g.m.tough * s * s; if (spent + e > purse) break; spent += e; g.cut = true; g.heal = 0; g.spot = [p.t, p.q]; this.scars.push(g); cut++; for (const b of [g.A, g.B]) if (b) { b.joints = b.joints.filter((q) => q !== g); b.worn = 1 - b.joints.length / b.first; } } if (!cut) return []; p.joints.stale = true; this.cracked = (this.cracked || 0) + cut; const at = this.where(over[0].A); this.said.push({ type: "crack", at, n: cut, of: over[0].A.of });
    const out = pieces(blocks), split = out.length > 1 || (p.rooted && !blocks.some((b) => b.joints.some((g) => !g.B))); if (!split) return [p];
    if (purse < Infinity) { this.pay(p, others, spent, purse, worst); } // neither side felt more than it took to break it
    p.felt = null; return [...this.split(p, out), ...[...others].filter((O) => O.blocks.length > 1)];
  }
  /** The blow that broke it was worked out as if it would hold. It let go early, so everything caught up in that blow gives back
   *  the same share of it: each ends part way between how it was moving before and after. That way the push still adds up and
   *  no energy can appear. Then what the cracks cost comes out of the speed they meet at. The pieces are met again next moment */
  pay(p, others, spent, purse, worst) {
    const all = [p], seen = new Set(all); for (let i = 0; i < all.length; i++) { if (all[i].kin?.t === this.t) for (const O of all[i].kin.all) if (!O.rooted && !seen.has(O)) { seen.add(O); all.push(O); } /* pieces that were one thing a moment ago shared its blow */ if (all[i].rooted && i) continue; for (const h of this.hits) { const P = h.A?.part, Q = h.B?.part; if (P !== all[i] && Q !== all[i]) continue; if (!h.eased) { h.eased = true; h.share /= worst; } for (const O of [P, Q]) if (O && !O.rooted && !seen.has(O)) { seen.add(O); all.push(O); } } }
    for (const h of this.hits) h.eased = false; const e = 1 / worst; for (const O of all) { if (O.rooted || !O.old) continue; const fall = O.fall || (O.fall = this.falling(O)); O.v = O.v.map((v, a) => O.old.v[a] + fall[a] + (v - O.old.v[a] - fall[a]) * e); O.w = O.w.map((w, a) => O.old.w[a] + (w - O.old.w[a]) * e); }
    const k = 1 - sqrt(max(0, 1 - spent / purse)); for (const O of others) { if (O.rooted) continue; const m = p.rooted ? 1 : p.kg / (p.kg + O.kg); for (let a = 0; a < 3; a++) { const d = (O.v[a] - p.v[a]) * k; O.v[a] -= d * m; if (!p.rooted) p.v[a] += d * (1 - m); } }
    for (const O of all) { O.fall = null; if (!O.rooted) { O.body.setLinvel(vec(O.v), true); O.body.setAngvel(vec(O.w), true); } }
  }
  /** how much speed a piece's own weight gives it in one moment */
  falling(p) { const at = this.laws.at(this.middle(p), own(p), this.dial, p).down; return at.map((g) => g * DT); }
  split(p, out) {
    const root = (c) => c.some((b) => b.joints.some((g) => !g.B)); out.sort((a, b) => root(b) - root(a) || b.length - a.length || a[0].id - b[0].id); const made = [], com = p.com, { t, q, v, w } = p, was = p.rooted, old = p.old, before = (c) => old && { t: old.t, q: old.q, v: this.speed(old.v, old.w, old.q, c, com), w: old.w }; const [keep, ...rest] = out;
    for (const c of rest) { for (const b of c) { this.of.delete(b.c); this.w.removeCollider(this.w.getCollider(b.c), false); } }
    if (p.X && p.X.length === (rest.reduce((n, c) => n + c.length, 0) + keep.length) * 6) { const X = new Float64Array(keep.length * 6); keep.forEach((b, i) => { for (let a = 0; a < 6; a++) X[i * 6 + a] = p.X[b.i * 6 + a]; }); p.X = X; } else p.X = null;
    p.blocks = keep; p.joints = null; p.jolt = null; p.load = null; p.rooted = root(keep); this.weigh(p); if (was && !p.rooted) p.body.setBodyType(this.R.RigidBodyType.Dynamic, true); if (!p.rooted) { p.v = this.speed(v, w, q, p.com, com); p.body.setLinvel(vec(p.v), true); p.body.setAngvel(vec(w), true); p.old = was ? { t, q, v: p.v, w } : before(p.com); } made.push(p);
    for (const c of rest) { let m = 0, k = [0, 0, 0]; for (const b of c) { const g = b.kg * b.heft; m += g; for (let a = 0; a < 3; a++) k[a] += g * b.l[a]; } k = k.map((x) => x / m); const n = this.part(p.thing, c, [...t], [...q], this.speed(v, w, q, k, com), [...w]); n.old = was || !old ? { t: n.t, q: n.q, v: n.v, w: n.w } : before(k); made.push(n); if (this.laws.places.length || own(p)) { if (!n.rooted) this.obey(n, true); } }
    const kin = p.kin?.t === this.t ? p.kin : { t: this.t, all: [] }; for (const q of made) { q.kin = kin; if (!kin.all.includes(q)) kin.all.push(q); }
    if (rest.length) this.said.push({ type: "break", at: this.middle(p), n: rest.length, kg: rest.reduce((s, c) => s + c.reduce((t, b) => t + b.kg, 0), 0), of: keep[0].of }); return made;
  }
  speed(v, w, q, com, was) { const d = turn(q, [com[0] - was[0], com[1] - was[1], com[2] - was[2]]), e = cross(w, d); return [v[0] + e[0], v[1] + e[1], v[2] + e[2]]; }

  // ---------------------------------------------------------------- saving the whole world, and putting it back
  save() { return { t: this.t, next: this.next, count: this.count, snap: this.w.takeSnapshot(), water: this.water.save(), bonds: [...this.bonds], spread: this.spread.save(), air: this.air.save(), wet: (this.wet || []).map((b) => [b, b.flow && [...b.flow], b.soak && [...b.soak]]), laws: [...this.laws.places], writs: this.writs.save(), own: this.things.map((t) => t.laws), scars: this.scars.map((g) => [g, g.heal, g.spot]), cracked: this.cracked, things: [...this.things], blocks: this.blocks.map((b) => [b, b.c, b.heft, b.worn, [...b.joints], b.lean && [...b.lean], KEPT.map((n) => b[n])]), parts: this.parts.map((p) => ({ ...p, kin: null, jolt: null, body: p.body.handle, blocks: [...p.blocks], X: p.X && p.X.slice(), load: this.uneasy.has(p) ? null : p.load && p.load.slice(), joints: p.joints && (p.joints.stale ? null : [...p.joints]) })) }; }
  restore(k) {
    this.w.free?.(); this.w = this.R.World.restoreSnapshot(k.snap); this.events = new this.R.EventQueue(true); this.t = k.t; this.next = k.next; this.count = k.count; this.water.restore(k.water); this.air.restore(k.air); this.spread.restore(k.spread); this.bonds = [...k.bonds]; this.uneasy.clear(); this.cracked = k.cracked; this.things = [...k.things]; this.laws.places = [...k.laws]; this.writs.restore(k.writs); this.laws.version++; this.seen = this.laws.version; this.of.clear(); this.said = [];
    this.blocks = k.blocks.map(([b, c, heft, worn, joints, lean, kept]) => { KEPT.forEach((n, i) => (b[n] = kept[i])); b.stand = null; b.c = c; b.heft = heft; b.worn = worn; b.joints = [...joints]; b.felt = null; b.lean = lean && [...lean]; b.gone = false; for (const g of b.joints) g.cut = false; this.of.set(c, b); return b; }); this.things.forEach((t, i) => (t.laws = k.own[i])); for (const b of this.blocks) for (const g of b.joints) if (g.lent || b.lend) this.tie(g); this.scars = k.scars.map(([g, heal, spot]) => { g.cut = true; g.heal = heal; g.spot = spot; return g; }); this.parts = k.parts.map((s) => { const p = { ...s, blocks: [...s.blocks], X: s.X && s.X.slice(), load: s.load && s.load.slice(), joints: s.joints && [...s.joints], body: this.w.getRigidBody(s.body) }; p.cells = null; for (const b of p.blocks) { b.part = p; b.thing = p.thing; } return p; }); this.shaped++; for (const b of this.blocks) b.flow = b.soak = null; this.wet = k.wet.map(([b, f, s]) => { b.flow = f && [...f]; b.soak = s && [...s]; return b; });
  }
  // ---------------------------------------------------------------- sums, for the tests and the page
  tally() { const T = { kg: 0, push: [0, 0, 0], energy: 0, height: 0 }; for (const p of this.parts) { T.kg += p.kg; if (p.rooted) continue; for (let a = 0; a < 3; a++) T.push[a] += p.kg * p.v[a]; T.energy += 0.5 * p.kg * dot(p.v, p.v); for (const b of p.blocks) { const r = turn(p.q, [0, 1, 2].map((a) => b.l[a] - p.com[a])), u = cross(p.w, r); T.energy += 0.5 * b.kg * b.heft * dot(u, u) + (b.kg * b.heft * b.s * b.s * dot(p.w, p.w)) / 12; } } return T; }
}
const weaker = (a, b) => (!b ? a : { heavy: 0, pull: min(a.pull, b.pull), slide: min(a.slide, b.slide), squeeze: min(a.squeeze, b.squeeze), tough: min(a.tough, b.tough), split: max(a.split, b.split) });
/** which blocks still hang together */
function pieces(blocks) { const out = [], seen = new Set(); for (const b of blocks) { if (seen.has(b)) continue; const c = [b]; seen.add(b); for (let i = 0; i < c.length; i++) for (const g of c[i].joints) { const o = g.A === c[i] ? g.B : g.A; if (o && !seen.has(o)) { seen.add(o); c.push(o); } } out.push(c); } return out; }
function solve3([a, b, c, d, e, f], t) { const A = b * c - f * f, B = e * f - d * c, C = d * f - e * b, D = a * A + d * B + e * C; if (abs(D) < 1e-12) return [0, 0, 0]; return [(A * t[0] + B * t[1] + C * t[2]) / D, (B * t[0] + (a * c - e * e) * t[1] + (d * e - a * f) * t[2]) / D, (C * t[0] + (d * e - a * f) * t[1] + (a * b - d * d) * t[2]) / D]; }
