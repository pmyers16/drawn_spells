// writs.js: laws written on a surface. A writ sits on one block and goes where that block goes. It either changes the
// piece it's written on, or a round space beside it. It doesn't know what was drawn: it's only told what to do to the dials.
//
//   block   what it's written on. null: the ground         at, u, v, n   its middle, right, up and out, as the block sees them
//   self    changes the piece it's on, not the space        reach         how big the space is, in metres
//   point   everything is shoved away from the middle, or drawn to it if below nothing. On a thing, the middle is the thing
//   swirl   every spot is shoved its own way, and soon another     blow  a wind, in metres a second     more  other dials, set as they are
//   heavy   how heavy the point itself is. It pulls that much harder, and harder still close by. Past a limit, what reaches it is
//           swallowed, it grows, and it throws everything back out when it closes
//   burn    heat poured in (or drawn out, below nothing), times ordinary
//   gate    a way through, this many metres across. Two of them make a pair: what goes in at one comes out at the other
//   gift    what a way through does to whatever has just passed: another writ, laid on the thing itself
//   marks   the blocks its ink is on. The more of them come away, the weaker and wilder it gets
//   bolt    lightning, each time it happens: how strong, times ordinary
//   push    a shove, in metres a second every second        weigh         how heavy things are there, times ordinary
//   dir     which way, as the block sees it                 go            how fast the space travels that way
//   life    seconds it lasts     times  how often it happens     wait  set off by whatever comes near, after so many seconds
//   wild    0 to 1: how far it swings about. It isn't chance: seed says how
import { turn, back, dot } from "./world.js"; import { ORDINARY } from "./dials.js";
const { max, min, hypot, sin, cos } = Math, REST = 0.5, TOP = 9, EDGE = 28, FULL = 260, G = -ORDINARY.down[1], soft = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
/** disorder with no chance in it: which way a spot is shoved comes from where and when it is */
const swirl = (k, t, seed) => (q) => { const n = Math.floor(t * 2.5), a = seed + n * 2.4; return [k * sin(q[0] * 2.3 + q[1] * 3.1 + a), k * sin(q[1] * 2.7 + q[2] * 2.9 + a * 1.7), k * sin(q[2] * 2.1 + q[0] * 3.3 + a * 2.3)]; };
const mul = (a, b) => { const q = [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], l = hypot(...q); return q.map((v) => v / l); };
/** the turn that takes "going into A" to "coming out of B" */
function quat(A, B) { const F = [A.u, A.v, A.n], T = [B.u.map((v) => -v), B.v, B.n.map((v) => -v)], m = (r, c) => F.reduce((s, f, i) => s + T[i][r] * f[c], 0), t = m(0, 0) + m(1, 1) + m(2, 2); let q; if (t > 0) { const s = 2 * Math.sqrt(1 + t); q = [(m(2, 1) - m(1, 2)) / s, (m(0, 2) - m(2, 0)) / s, (m(1, 0) - m(0, 1)) / s, s / 4]; } else { const i = m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2) ? 0 : m(1, 1) > m(2, 2) ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = 2 * Math.sqrt(max(1e-9, 1 + m(i, i) - m(j, j) - m(k, k))); q = [0, 0, 0, (m(k, j) - m(j, k)) / s]; q[i] = s / 4; q[j] = (m(j, i) + m(i, j)) / s; q[k] = (m(k, i) + m(i, k)) / s; } const l = hypot(...q); return q.map((v) => v / l); }
const STATE = ["phase", "from", "k", "mid", "gone", "told", "way", "near", "mate", "hurt", "count", "fed", "held", "mouth"];
export class Writs {
  constructor(world) { this.world = world; this.list = []; }
  /** o: the point, right, up and out in the world, and what to do. The block's own piece keeps it if the thing breaks */
  add(o) {
    const p = o.block?.part, inward = (v) => (p ? back(p.q, v) : [...v]), w = { times: 1, life: 6, reach: 2, wild: 0, seed: 0, push: 0, weigh: 1, point: 0, heavy: 1, swirl: 0, blow: 0, bolt: 0, burn: 0, gate: 0, gift: null, marks: null, more: null, go: 0, wait: null, ...o, at: inward(p ? o.at.map((v, a) => v - p.t[a]) : o.at), u: inward(o.u), v: inward(o.v), n: inward(o.n), dir: inward(o.dir), phase: o.wait ? "waits" : "live", from: this.world.t, k: 0, mid: null, gone: 0, told: "", way: null, near: null, mate: null, hurt: 0, count: -1, fed: 0, held: [], mouth: 0 };
    w.law = { set: {}, in: (q) => { const d = hypot(q[0] - w.mid[0], q[1] - w.mid[1], q[2] - w.mid[2]); return w.k * soft((w.reach - d) / (0.28 * w.reach)); }, spares: (who) => who === w.block?.part }; this.list.push(w); return w;
  }
  /** gifts that are over leave nothing behind, so they needn't be kept */
  tidy() { if (this.list.some((w) => w.from2 && w.phase === "done")) this.list = this.list.filter((w) => !(w.from2 && w.phase === "done")); }
  drop(w) { this.end(w); while (w.held.length) this.spill(w); this.list = this.list.filter((o) => o !== w); }
  /** where it is now, in the world */
  pose(w) { const p = w.block?.part; return p ? { at: turn(p.q, w.at).map((v, a) => v + p.t[a]), dir: turn(p.q, w.dir), n: turn(p.q, w.n) } : { at: w.at, dir: w.dir, n: w.n }; }
  /** a space sits just off its surface, so that it takes in what's in front */
  centre(w, o = this.pose(w)) { return o.at.map((v, a) => v + o.n[a] * w.reach * (w.point ? (this.hungry(w) ? 0.32 : 0.15) : 0.55)); }
  end(w) { if (w.phase === "done" || w.phase === "spill") return; w.phase = w.held.length ? "spill" : "done"; if (!w.held.length) w.mouth = 0; w.k = 0; if (this.world.laws.places.includes(w.law)) this.world.laws.drop(w.law); }
  step() {
    const { world } = this, { laws } = world; if (!this.list.length) return; const own = new Map(); let news = false;
    for (const w of this.list) {
      if (w.phase === "done") continue; if (w.phase === "spill") { if (Math.round(world.t * 60) % 4 === 0) this.spill(w); if (!w.held.length) { w.phase = "done"; w.mouth = 0; } continue; } if (w.block && (w.block.gone || !w.block.part)) { this.end(w); news = true; continue; } const o = this.pose(w); this.damage(w); if (w.hurt > 0.8) { this.end(w); world.said.push({ type: "spoilt", at: o.at }); news = true; continue; } const fit = 1 - w.hurt, wild = min(1, w.wild + w.hurt * 0.8);
      if (w.phase === "waits") { if (!this.stirred(w, o)) continue; w.phase = "live"; w.from = world.t + w.wait.delay; world.said.push({ type: "sprung", at: o.at }); }
      if (w.gate && w.phase === "live") { this.pair(w); w.k = w.mate ? 1 : 0; if (w.mate && world.t - w.from > w.life) { this.end(w); continue; } if (w.mate) this.through(w, o); continue; }
      const t = world.t - w.from, round = w.life + REST, turnNo = Math.floor(t / round), s = t - turnNo * round; if (t < 0) continue; if (turnNo >= w.times) { this.end(w); news = true; continue; }
      const on = s < w.life; if (on && s < 1.5 / 60 + 1e-9 && w.told !== `b${turnNo}`) { w.told = `b${turnNo}`; w.gone = 0; w.way = null; world.said.push({ type: "cast", at: o.at }); if (w.bolt) this.bolt(w, o); }
      let dir = o.dir; if (wild > 0.02) { const a = wild * 0.7 * sin(s * 5.3 + w.seed), b = wild * 0.7 * sin(s * 7.1 + w.seed * 1.7), side = [dir[1] - dir[2], dir[2] - dir[0], dir[0] - dir[1]], l = hypot(...side) || 1, x = side.map((v) => v / l), y = [dir[1] * x[2] - dir[2] * x[1], dir[2] * x[0] - dir[0] * x[2], dir[0] * x[1] - dir[1] * x[0]]; dir = dir.map((v, i) => v * cos(a) * cos(b) + x[i] * sin(a) + y[i] * sin(b) * cos(a)); }
      const set = {}; if (w.weigh !== 1) { const k = 1 + (w.weigh - 1) * fit; set.down = w.turned ? dir.map((v, a) => v * G * w.weigh * fit + ORDINARY.down[a] * (1 - fit)) : ORDINARY.down.map((v) => v * k); } if (w.push) { const p = w.block?.part, v = w.self && !p.rooted ? dot(p.v, dir) * Math.sign(w.push) : 0, ease = max(0, min(1, 1.3 - v / TOP)); set.push = dir.map((q) => q * w.push * ease * fit); } if (w.blow) set.wind = dir.map((v) => v * w.blow * fit); if (w.more) Object.assign(set, w.more); if (w.swirl) set.field = swirl(w.swirl * fit, s, w.seed); const point = w.point && ((q) => { const d = q.map((v, a) => v - w.mid[a]), l = hypot(...d) || 1, near = w.point < 0 && w.heavy > 1 ? min(1, (0.3 * w.reach) / l) : 1, k = (w.point * w.heavy * near * fit * min(1, l / 0.7)) / l; return d.map((v) => v * k); });
      if (w.burn && on && s - w.fed > 0.25 || s < w.fed) { w.fed = s; if (on && w.burn) this.heat(w, o, fit); }
      if (w.self) { w.k = on ? 1 : 0; if (on) { const p = w.block.part; own.has(p) ? own.get(p).push(set) : own.set(p, [set]); if (w.swirl && p.rooted && Math.floor(s * 4) !== w.near) { w.near = Math.floor(s * 4); news = true; } } if (!point) continue; } else if (point) set.field = set.field ? ((a) => (q) => { const x = a(q), y = point(q); return x.map((v, i) => v + y[i]); })(set.field) : point;
      w.k = on ? min(1, s / 0.2, (w.life - s) / 0.3) : 0; const has = laws.places.includes(w.law); if (!on) { if (has) laws.drop(w.law); continue; }
      if (w.go) { w.way ||= [...o.dir]; w.gone += w.go / 60; } w.mid = w.self ? world.middle(w.block.part) : this.centre(w, o); if (w.go) w.mid = w.mid.map((v, a) => v + w.way[a] * w.gone); if (this.hungry(w)) this.swallow(w); w.law.set = w.self ? { field: point } : set; if (!has) laws.add(w.law);
      const near = [Math.round(w.k * 5), ...w.mid.map((v) => Math.round(v * 2.5)), w.swirl ? Math.floor(s * 4) : 0].join(); if (near !== w.near) { w.near = near; news = true; } // what stands still has to be told that the law has moved
    }
    for (const p of world.parts) { const l = own.get(p); if (!l === !p.own) { if (l) p.own = p.thing.laws ? [p.thing.laws, ...l] : l; continue; } p.own = l ? (p.thing.laws ? [p.thing.laws, ...l] : l) : null; news = true; if (!l && !p.rooted) { p.body.resetForces(true); p.body.resetTorques(true); } }
    if (news) laws.version++; this.tidy();
  }
  /** has something come near that wasn't there when it was written? Its own piece doesn't count, nor does what stands still */
  stirred(w, o) { const { world } = this, R = max(0.9, w.reach * 0.6), mid = o.at.map((v, a) => v + o.n[a] * 0.3); for (const p of world.parts) { if (p.rooted || p === w.block?.part || p.still || dot(p.v, p.v) < 0.16) continue; for (const b of p.blocks) { const q = world.where(b); if (hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]) < R) return true; } } return false; }
  /** how much of the ink is still on the piece that holds the core? */
  damage(w) { if (!w.marks?.length || !w.block) return; const p = w.block.part; if (w.count === p.blocks.length) return; w.count = p.blocks.length; let n = 0; for (const b of w.marks) if (b.gone || b.part !== p) n++; w.hurt = n / w.marks.length; }
  /** heat goes straight into whatever is there. Cold draws it out, and stops where a hard frost would */
  heat(w, o, fit) { const { world } = this, J = 4.5e6 * w.burn * fit; if (w.self) for (const b of w.block.part.blocks) { if (J > 0) world.spread.give(b, J * (b.s / 0.5) ** 3); else if (b.T > -40) world.spread.give(b, max(J * (b.s / 0.5) ** 3, (-40 - b.T) * world.spread.holds(b))); } else world.spread.scald(world, w.mid || this.centre(w, o), w.reach * 0.85, J); }
  // ---------------------------------------------------------------- ways through
  /** the first open one without a partner. Their time starts together, from when there are two */
  pair(w) { if (w.mate && w.mate.phase === "done") { w.mate = null; w.from = this.world.t; } if (w.mate) return; const m = this.list.find((o) => o !== w && o.gate && !o.mate && o.phase === "live" && !(o.block && !o.block.part)); if (!m) return; w.mate = m; m.mate = w; w.from = m.from = this.world.t; this.world.said.push({ type: "cast", at: this.pose(w).at }); }
  frame(w) { const p = w.block?.part, f = (v) => (p ? turn(p.q, v) : v); return { at: this.pose(w).at, u: f(w.u), v: f(w.v), n: f(w.n), p, go: p && !p.rooted ? p.v : [0, 0, 0] }; }
  /** What goes in at one comes out at the other: just as fast, and turned the way the second one faces */
  through(w, o) {
    const { world } = this, A = this.frame(w), B = this.frame(w.mate), r = min(w.gate, w.mate.gate), carry = (v) => { const x = dot(v, A.u), y = dot(v, A.v), z = dot(v, A.n); return [0, 1, 2].map((a) => -x * B.u[a] + y * B.v[a] - z * B.n[a]); }; void o;
    for (const p of [...world.parts]) {
      if (p.rooted || p === A.p || p === B.p || world.t - (p.sent ?? -9) < 0.45) continue; const mid = world.middle(p), d = mid.map((v, a) => v - A.at[a]), z = dot(d, A.n), x = dot(d, A.u), y = dot(d, A.v); if (z < -1 || z > 8 || hypot(x, y) > r + 1) continue;
      let deep = Infinity, wide = 0, size = 0; for (const b of p.blocks) { const e = world.where(b).map((v, a) => v - mid[a]), h = b.s * 0.5; deep = min(deep, dot(e, A.n) - h); wide = max(wide, hypot(dot(e, A.u), dot(e, A.v)) + h); size = max(size, hypot(...e) + h * 1.3); } // does it fit, has it reached the way in, and is it heading in?
      if (z + deep > 0.22 || hypot(x, y) > r * 0.8 || wide > r * 1.25 || dot(p.v.map((v, a) => v - A.go[a]), A.n) > 0.4) continue;
      const q = quat(A, B), out = carry(p.v.map((v, a) => v - A.go[a])).map((v, a) => v + B.go[a]), s = dot(out, B.n), to = B.at.map((v, a) => v + B.n[a] * (size + 0.06)); if (to[1] < size * 0.9 || max(Math.abs(to[0]), Math.abs(to[2])) > world.floor - size) continue; /* no room to come out: it would end up in the ground */ const ahead = world.along(to, B.n, B.p); if (ahead.far < size && ahead.block?.part.rooted) continue; if (s < 1.6) for (let a = 0; a < 3; a++) out[a] += B.n[a] * (1.6 - s);
      const Q = mul(q, p.q), c = turn(Q, p.com); p.q = Q; p.t = to.map((v, a) => v - c[a]); p.v = out; p.w = carry(p.w); p.old = { t: p.t, q: p.q, v: p.v, w: p.w }; p.still = false; p.sent = world.t; p.load = null; const V = ([x, y, z]) => ({ x, y, z }); p.body.setTranslation(V(p.t), true); p.body.setRotation({ x: Q[0], y: Q[1], z: Q[2], w: Q[3] }, true); p.body.setLinvel(V(p.v), true); p.body.setAngvel(V(p.w), true); for (const b of p.blocks) { b.lean = null; b.felt = null; } world.spread.key = null; world.uneasy.add(p); world.said.push({ type: "cast", at: mid }, { type: "cast", at: to }); for (const g of [w, w.mate]) if (g.gift) this.give(g, p, B);
    }
    if (B.at[1] + B.n[1] * 0.7 < 0.1) return; const { water } = world, warm = [w, w.mate].reduce((s, g) => s + (g.gift?.burn || 0), 0), shove = [w, w.mate].reduce((s, g) => s + (g.gift?.push || 0) * (g.gift?.dir[2] || 0), 0); let wet = false; for (let i = 0; i < water.n; i++) { const k = i * 3, d = [water.x[k] - A.at[0], water.x[k + 1] - A.at[1], water.x[k + 2] - A.at[2]], z = dot(d, A.n); if (z > 0.3 || z < -0.4) continue; const x = dot(d, A.u), y = dot(d, A.v); if (hypot(x, y) > r * 0.85) continue; const v = [water.v[k], water.v[k + 1], water.v[k + 2]]; if (dot(v, A.n) > 0.6) continue; const out = carry(v), s = dot(out, B.n); for (let a = 0; a < 3; a++) { water.x[k + a] = B.at[a] - B.u[a] * x * 0.9 + B.v[a] * y * 0.9 + B.n[a] * (0.42 + 0.3 * ((i * 0.618) % 1)); water.v[k + a] = out[a] + (s < 1.4 ? B.n[a] * (1.4 - s) : 0) + B.n[a] * max(0, shove) * 0.3; } if (warm) { water.T[i] = max(-20, water.T[i] + warm * 45); wet = true; } } if (wet) world.spread.awake = true;
  }
  /** lay a portal's gift on what came through, in place of the last one it gave the same thing. It has no ink */
  give(g, p, B) { for (const o of this.list) if (o.from2 === g && o.block?.part === p) this.end(o); this.add({ ...g.gift, self: true, block: p.blocks[0], at: this.world.middle(p), u: B.u, v: B.v, n: B.n, dir: B.n.map((v) => v * g.gift.dir[2]), life: min(g.gift.life, 6), from2: g, ink: null }); }
  // ---------------------------------------------------------------- points too heavy to get away from
  hungry(w) { return w.point < 0 && -w.point * w.heavy > EDGE; }
  /** take in whatever has come too close. Nothing is lost: it's all kept, and it all makes the point bigger */
  swallow(w) {
    const { world } = this, { water } = world, own = w.self ? w.block.part : null; let kg = 0; for (const h of w.held) kg += h.kg; w.mouth = min(1.7, 0.3 + (-w.point * w.heavy - EDGE) * 0.012 + 0.16 * Math.cbrt(kg / 1000)); if (Math.round(world.t * 60) % 3) return; let R = w.mouth; if (own) for (const b of own.blocks) R = max(R, hypot(...world.where(b).map((v, a) => v - w.mid[a])) + b.s * 0.5 + 0.12);
    const list = []; if (w.held.length < FULL) for (const p of world.parts) { if (p === w.block?.part) continue; for (const b of p.blocks) { const q = world.where(b); if (hypot(q[0] - w.mid[0], q[1] - w.mid[1], q[2] - w.mid[2]) < R + b.s * 0.25) list.push(b); } } if (list.length) { for (const b of list) w.held.push({ of: b.of, s: b.s, T: b.T, wet: b.wet, lost: b.lost, kg: b.dry * (1 - b.lost) + b.wet }); world.vanish(list); world.spread.key = null; world.said.push({ type: "gulp", at: w.mid, kg: list.length }); }
    const gone = new Set(); for (let i = 0; i < water.n && w.held.length + gone.size < FULL * 3; i++) if (hypot(water.x[i * 3] - w.mid[0], water.x[i * 3 + 1] - w.mid[1], water.x[i * 3 + 2] - w.mid[2]) < R + 0.1) gone.add(i); if (gone.size) { for (const i of gone) w.held.push({ drop: water.of[water.kind[i]].name, m: water.of[water.kind[i]].m, T: water.T[i], kg: water.m[i] }); water.take(gone); }
  }
  /** and out it all comes, a little at a time and every way at once */
  spill(w) {
    const { world } = this; for (let n = 0; n < 8 && w.held.length; n++) { const h = w.held[w.held.length - 1], i = w.held.length, z = 1 - 2 * ((i * 0.381966) % 1), a = i * 2.399963, r = Math.sqrt(1 - z * z), d = [r * cos(a), Math.abs(z) * 0.8 + 0.15, r * sin(a)], at = w.mid.map((v, k) => v + d[k] * (0.55 + (h.s || 0.3))), v = d.map((q) => q * (7 + 3 * ((i * 0.618) % 1))); w.held = w.held.slice(0, -1); at[1] = max(at[1], (h.s || 0.3) * 0.5 + 0.02);
      if (h.drop) world.water.add(h.m, h.drop, at, v, h.kg, h.T); else { const t = world.make({ name: "", at: [at[0], at[1] - h.s / 2, at[2]], moving: v, made: [{ of: h.of, box: [h.s, h.s, h.s] }], block: h.s }), p = world.parts[world.parts.length - 1], b = p.blocks[0]; void t; Object.assign(b, { T: h.T, wet: h.wet, lost: h.lost }); } }
    world.spread.key = null; world.spread.awake = true; world.shaped++; world.said.push({ type: "cast", at: w.mid });
  }
  /** lightning takes the tallest thing it can reach, or the spot itself. On a thing, it takes that thing */
  bolt(w, o) { const { world } = this; let at = o.at; if (w.self) at = world.where(w.block); else { let top = o.at[1] + 0.3; for (const p of world.parts) for (const b of p.blocks) { const q = world.where(b); if (q[1] > top && hypot(q[0] - o.at[0], q[2] - o.at[2]) < w.reach) { top = q[1]; at = q; } } } world.spread.strike(world, at, 6e8 * w.bolt); }
  save() { return this.list.map((w) => [w, STATE.map((k) => (Array.isArray(w[k]) ? [...w[k]] : w[k])), w.law.set]); }
  restore(k) { this.list = (k || []).map(([w, s, set]) => { STATE.forEach((n, i) => (w[n] = Array.isArray(s[i]) ? [...s[i]] : s[i])); w.law.set = set; return w; }); }
}
