// dials.js: the laws. Numbers an ordinary physics engine fixes for the whole universe are dials here, and
// every place can have its own setting. So can every thing, which carries its laws about with it.
//
// Each is read in one spot in the engine, so adding one means one change, and everything obeys it.
export const ORDINARY = {
  down: [0, -9.81, 0], // which way things fall, and how hard (metres a second, every second)
  push: null,          // a shove in some direction, on top of falling, in the same measure. Shoves add up
  field: null,         // a shove that differs from spot to spot: point => shove. For drawing in, pushing apart, or disorder
  still: 0,            // how fast motion dies away, as a share of it lost each second
  hold: 1,             // how strongly things hold together, times what their material says
  heft: 1,             // how hard things are to move and how much they weigh, times what their material says
  wind: null,          // which way the air is driven, and how fast in metres a second. null: nobody drives it
  warm: 15,            // how warm the place is, in degrees
  grow: 0,             // how fast things mend: life comes back, cracks knit, liquids clot. Below nothing, everything withers
  thick: 1,            // how thick the air is, times ordinary air
  lend: null,          // numbers lent from another stuff, like { grip: "ice" }. See materials.js
};
const pairs = new WeakMap(); // two lendings at once make one, and the later has the last word
function both(a, b) { if (!a || a === b) return b; let m = pairs.get(a); if (!m) pairs.set(a, (m = new WeakMap())); let r = m.get(b); if (!r) m.set(b, (r = { ...a, ...b })); return r; }
/** A law is { in: point => 0..1, set: { dial: value } }. Where `in` is between 0 and 1 the dial is part way there. */
export class Laws {
  constructor() { this.places = []; this.version = 0; }
  add(law) { this.places.push(law); this.version++; return law; }
  drop(law) { this.places = this.places.filter((l) => l !== law); this.version++; }
  clear() { this.places = []; this.version++; }
  /** the law at a point, for a thing that may carry laws of its own (one, or a list). who: the piece that is asking */
  at(p, own, out, who) {
    out.down[0] = ORDINARY.down[0]; out.down[1] = ORDINARY.down[1]; out.down[2] = ORDINARY.down[2]; out.hold = ORDINARY.hold; out.heft = ORDINARY.heft; out.thick = 1; out.warm = ORDINARY.warm; out.grow = 0; out.still = 0; out.lend = null; out.blown = false; out.wind[0] = out.wind[1] = out.wind[2] = 0;
    for (const l of this.places) { if (who && l.spares && l.spares(who)) continue; const k = l.in ? l.in(p) : 1; if (k > 0) blend(out, l.set, k, p); }
    if (Array.isArray(own)) for (const o of own) blend(out, o, 1, p); else if (own) blend(out, own, 1, p);
    return out;
  }
}
function blend(out, set, k, p) {
  if (set.down) for (let i = 0; i < 3; i++) out.down[i] += (set.down[i] - out.down[i]) * k;
  if (set.push) for (let i = 0; i < 3; i++) out.down[i] += set.push[i] * k;
  if (set.field) { const f = set.field(p); for (let i = 0; i < 3; i++) out.down[i] += f[i] * k; } if (set.still) out.still += set.still * k;
  if (set.hold !== undefined) out.hold *= set.hold ** k; // dials that multiply also stack
  if (set.heft !== undefined) out.heft *= set.heft ** k; if (set.thick !== undefined) out.thick *= set.thick ** k;
  if (set.warm !== undefined) out.warm += (set.warm - out.warm) * k; if (set.grow !== undefined) out.grow += set.grow * k;
  if (set.lend && k >= 0.5) out.lend = both(out.lend, set.lend); // a number is lent or it isn't
  if (set.wind) { out.blown = true; for (let i = 0; i < 3; i++) out.wind[i] += set.wind[i] * k; }
}
export const fresh = () => ({ down: [0, 0, 0], hold: 1, heft: 1, thick: 1, warm: 15, grow: 0, still: 0, wind: [0, 0, 0], blown: false, lend: null });
