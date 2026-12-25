// writs.js: laws written on a surface. A writ sits on one block and goes where that block goes. It either changes the
// piece it's written on, or a round space beside it. It doesn't know what was drawn: it's only told what to do to the dials.
//
//   block   what it's written on. null: the ground         at, u, v, n   its middle, right, up and out, as the block sees them
//   self    changes the piece it's on, not the space        reach         how big the space is, in metres
//   point   everything is shoved away from the middle, or drawn to it if below nothing. On a thing, the middle is the thing
//   swirl   every spot is shoved its own way, and soon another     blow  a wind, in metres a second     more  other dials, set as they are
//   bolt    lightning, each time it happens: how strong, times ordinary
//   push    a shove, in metres a second every second        weigh         how heavy things are there, times ordinary
//   dir     which way, as the block sees it                 go            how fast the space travels that way
//   life    seconds it lasts     times  how often it happens     wait  set off by whatever comes near, after so many seconds
//   wild    0 to 1: how far it swings about. It isn't chance: seed says how
import { turn, back, dot } from "./world.js"; import { ORDINARY } from "./dials.js";
const { max, min, hypot, sin, cos } = Math, REST = 0.5, TOP = 9, G = -ORDINARY.down[1], soft = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); };
/** disorder with no chance in it: which way a spot is shoved comes from where and when it is */
const swirl = (k, t, seed) => (q) => { const n = Math.floor(t * 2.5), a = seed + n * 2.4; return [k * sin(q[0] * 2.3 + q[1] * 3.1 + a), k * sin(q[1] * 2.7 + q[2] * 2.9 + a * 1.7), k * sin(q[2] * 2.1 + q[0] * 3.3 + a * 2.3)]; };
const STATE = ["phase", "from", "k", "mid", "gone", "told", "way", "near"];
export class Writs {
  constructor(world) { this.world = world; this.list = []; }
  /** o: the point, right, up and out in the world, and what to do. The block's own piece keeps it if the thing breaks */
  add(o) {
    const p = o.block?.part, inward = (v) => (p ? back(p.q, v) : [...v]), w = { times: 1, life: 6, reach: 2, wild: 0, seed: 0, push: 0, weigh: 1, point: 0, swirl: 0, blow: 0, bolt: 0, more: null, go: 0, wait: null, ...o, at: inward(p ? o.at.map((v, a) => v - p.t[a]) : o.at), u: inward(o.u), v: inward(o.v), n: inward(o.n), dir: inward(o.dir), phase: o.wait ? "waits" : "live", from: this.world.t, k: 0, mid: null, gone: 0, told: "", way: null, near: null };
    w.law = { set: {}, in: (q) => { const d = hypot(q[0] - w.mid[0], q[1] - w.mid[1], q[2] - w.mid[2]); return w.k * soft((w.reach - d) / (0.28 * w.reach)); }, spares: (who) => who === w.block?.part }; this.list.push(w); return w;
  }
  drop(w) { this.end(w); this.list = this.list.filter((o) => o !== w); }
  /** where it is now, in the world */
  pose(w) { const p = w.block?.part; return p ? { at: turn(p.q, w.at).map((v, a) => v + p.t[a]), dir: turn(p.q, w.dir), n: turn(p.q, w.n) } : { at: w.at, dir: w.dir, n: w.n }; }
  /** a space sits just off its surface, so that it takes in what's in front */
  centre(w, o = this.pose(w)) { return o.at.map((v, a) => v + o.n[a] * w.reach * (w.point ? 0.15 : 0.55)); }
  end(w) { if (w.phase === "done") return; w.phase = "done"; w.k = 0; if (this.world.laws.places.includes(w.law)) this.world.laws.drop(w.law); }
  step() {
    const { world } = this, { laws } = world; if (!this.list.length) return; const own = new Map(); let news = false;
    for (const w of this.list) {
      if (w.phase === "done") continue; if (w.block && (w.block.gone || !w.block.part)) { this.end(w); news = true; continue; } const o = this.pose(w);
      if (w.phase === "waits") { if (!this.stirred(w, o)) continue; w.phase = "live"; w.from = world.t + w.wait.delay; world.said.push({ type: "sprung", at: o.at }); }
      const t = world.t - w.from, round = w.life + REST, turnNo = Math.floor(t / round), s = t - turnNo * round; if (t < 0) continue; if (turnNo >= w.times) { this.end(w); news = true; continue; }
      const on = s < w.life; if (on && s < 1.5 / 60 + 1e-9 && w.told !== `b${turnNo}`) { w.told = `b${turnNo}`; w.gone = 0; w.way = null; world.said.push({ type: "cast", at: o.at }); if (w.bolt) this.bolt(w, o); }
      let dir = o.dir; if (w.wild > 0.02) { const a = w.wild * 0.7 * sin(s * 5.3 + w.seed), b = w.wild * 0.7 * sin(s * 7.1 + w.seed * 1.7), side = [dir[1] - dir[2], dir[2] - dir[0], dir[0] - dir[1]], l = hypot(...side) || 1, x = side.map((v) => v / l), y = [dir[1] * x[2] - dir[2] * x[1], dir[2] * x[0] - dir[0] * x[2], dir[0] * x[1] - dir[1] * x[0]]; dir = dir.map((v, i) => v * cos(a) * cos(b) + x[i] * sin(a) + y[i] * sin(b) * cos(a)); }
      const set = {}; if (w.weigh !== 1) set.down = w.turned ? dir.map((v) => v * G * w.weigh) : ORDINARY.down.map((v) => v * w.weigh); if (w.push) { const p = w.block?.part, v = w.self && !p.rooted ? dot(p.v, dir) * Math.sign(w.push) : 0, ease = max(0, min(1, 1.3 - v / TOP)); set.push = dir.map((q) => q * w.push * ease); } if (w.blow) set.wind = dir.map((v) => v * w.blow); if (w.more) Object.assign(set, w.more); if (w.swirl) set.field = swirl(w.swirl, s, w.seed); const point = w.point && ((q) => { const d = q.map((v, a) => v - w.mid[a]), l = hypot(...d) || 1, k = (w.point * min(1, l / 0.7)) / l; return d.map((v) => v * k); });
      if (w.self) { w.k = on ? 1 : 0; if (on) { const p = w.block.part; own.has(p) ? own.get(p).push(set) : own.set(p, [set]); if (w.swirl && p.rooted && Math.floor(s * 4) !== w.near) { w.near = Math.floor(s * 4); news = true; } } if (!point) continue; } else if (point) set.field = set.field ? ((a) => (q) => { const x = a(q), y = point(q); return x.map((v, i) => v + y[i]); })(set.field) : point;
      w.k = on ? min(1, s / 0.2, (w.life - s) / 0.3) : 0; const has = laws.places.includes(w.law); if (!on) { if (has) laws.drop(w.law); continue; }
      if (w.go) { w.way ||= [...o.dir]; w.gone += w.go / 60; } w.mid = w.self ? world.middle(w.block.part) : this.centre(w, o); if (w.go) w.mid = w.mid.map((v, a) => v + w.way[a] * w.gone); w.law.set = w.self ? { field: point } : set; if (!has) laws.add(w.law);
      const near = [Math.round(w.k * 5), ...w.mid.map((v) => Math.round(v * 2.5)), w.swirl ? Math.floor(s * 4) : 0].join(); if (near !== w.near) { w.near = near; news = true; } // what stands still has to be told that the law has moved
    }
    for (const p of world.parts) { const l = own.get(p); if (!l === !p.own) { if (l) p.own = p.thing.laws ? [p.thing.laws, ...l] : l; continue; } p.own = l ? (p.thing.laws ? [p.thing.laws, ...l] : l) : null; news = true; if (!l && !p.rooted) { p.body.resetForces(true); p.body.resetTorques(true); } }
    if (news) laws.version++;
  }
  /** has something come near that wasn't there when it was written? Its own piece doesn't count, nor does what stands still */
  stirred(w, o) { const { world } = this, R = max(0.9, w.reach * 0.6), mid = o.at.map((v, a) => v + o.n[a] * 0.3); for (const p of world.parts) { if (p.rooted || p === w.block?.part || p.still || dot(p.v, p.v) < 0.16) continue; for (const b of p.blocks) { const q = world.where(b); if (hypot(q[0] - mid[0], q[1] - mid[1], q[2] - mid[2]) < R) return true; } } return false; }
  /** lightning takes the tallest thing it can reach, or the spot itself. On a thing, it takes that thing */
  bolt(w, o) { const { world } = this; let at = o.at; if (w.self) at = world.where(w.block); else { let top = o.at[1] + 0.3; for (const p of world.parts) for (const b of p.blocks) { const q = world.where(b); if (q[1] > top && hypot(q[0] - o.at[0], q[2] - o.at[2]) < w.reach) { top = q[1]; at = q; } } } world.spread.strike(world, at, 6e8 * w.bolt); }
  save() { return this.list.map((w) => [w, STATE.map((k) => (Array.isArray(w[k]) ? [...w[k]] : w[k])), w.law.set]); }
  restore(k) { this.list = (k || []).map(([w, s, set]) => { STATE.forEach((n, i) => (w[n] = Array.isArray(s[i]) ? [...s[i]] : s[i])); w.law.set = set; return w; }); }
}
