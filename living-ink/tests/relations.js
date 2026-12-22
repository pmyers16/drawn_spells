// relations.js — if you change a drawing THIS way, its spell should change THAT way.
//
// Also written before the engine. These don't name any sigil: each relation is checked on many
// random drawings (drawings.js invent()), so passing means the rule holds for sigils nobody has
// seen. Each check returns true, false, or null when the drawing can't show the relation.
import * as D from "../drawings.js";

const cos = (a, b) => (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(...a) * Math.hypot(...b)) || 1);
const add = (m) => [m.travel[0] + m.thrown[0], m.travel[1] + m.thrown[1]];

export const RELATIONS = [
  { name: "every drawing does something, and nothing blows up", need: 0.99,
    check: (d, cast) => { const m = cast(d); return Number.isFinite(m.path + m.spread + m.spin + m.lift) && m.path > 0.02 && m.path < 20; } },
  { name: "turn the drawing a quarter turn: the spell's direction turns with it", need: 0.9,
    check: (d, cast) => { const a = add(cast(d)), b = add(cast(D.transform(d, { rot: 90 }))); return Math.hypot(...a) < 0.12 ? null : cos([-a[1], a[0]], b) > 0.85; } },
  { name: "mirror the drawing: the whirl reverses", need: 0.9,
    check: (d, cast) => { const a = cast(d), b = cast(D.transform(d, { mirror: true })); return Math.abs(a.spin) < 0.15 ? null : a.spin * b.spin < 0; } },
  { name: "draw a ring round it: more stays near the middle", need: 0.85,
    check: (d, cast) => { const s = D.transform(d, { s: 0.6 }); const a = cast(s, { radius: 1 }), b = cast([...s, D.arc(0, 0, 0.75)], { radius: 1 }); return a.near > 0.93 ? null : b.near > a.near; } },
  { name: "strike it through with a net: things move less", need: 0.85,
    check: (d, cast) => { const a = cast(d, { radius: 1 }), b = cast([...d, ...D.net(4, 0.85)], { radius: 1 }); return b.path < a.path; } },
  { name: "say a mark twice, larger the second time: things grow", need: 0.85,
    check: (d, cast) => { const m = cast(D.twice(d, { s: 0.28, dx: -0.6 }, { s: 0.56, dx: 0.35 })); return m.grown > 1.3; } },
  { name: "say a mark twice, smaller the second time: things shrink", need: 0.85,
    check: (d, cast) => { const m = cast(D.twice(d, { s: 0.56, dx: -0.35 }, { s: 0.28, dx: 0.6 })); return m.shrunk < 0.77; } },
  { name: "redraw it with a shakier hand: it is still the same spell", need: 0.85,
    check: (d, cast, rnd) => { const a = cast(d), b = cast(D.wobble(d, 0.008, rnd)); const u = add(a), v = add(b); return Math.hypot(...u) < 0.15 ? Math.abs(a.path - b.path) < 0.5 * Math.max(a.path, b.path) : cos(u, v) > 0.8; } },
];
