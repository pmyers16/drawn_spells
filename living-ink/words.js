// words.js — a reading in plain words, and its spoken name.
import { LAWS } from "./reader.js";

export const COLOR = { line: "#cfdcff", point: "#ffae42", turn: "#3fd9cf", close: "#a093ff", cross: "#ff5c8a", dot: "#fff0b0", wave: "#58a6ff", again: "#98ee86" };
export const LAW_TEXT = {
  line: ["A line carries", "Things are swept along it, from where the pen went down to where it lifted. A line that grows out of a shape runs away from that shape."],
  point: ["A point throws", "Force leaves a corner outward, harder the sharper it is. If the points don't balance, the whole spell flies the way they lean."],
  turn: ["A turn whirls", "Winding counter-clockwise lifts, clockwise presses down, like undoing or driving a screw. More turns, more force."],
  close: ["A closed line holds", "What is inside stays inside and floats. A point inside a closed line can't carry the spell away. Leave an opening and the contents go out through it."],
  cross: ["A crossing binds", "Things near it are pinned, and the crossed lines stop carrying. Enough crossings make a net."],
  dot: ["A dot gathers", "Loose things nearby drift to it and stay."],
  wave: ["A wavering line rocks", "Things over it rise and fall. Tighter waves, quicker rocking."],
  again: ["A mark said again changes things", "Draw any mark, then draw it again larger, smaller, turned or mirrored. Whatever lies on the first is carried to the second and changed the same way."],
};
const compass = ([x, y]) => ["to the right", "to the far right", "away from you", "to the far left", "to the left", "to the near left", "toward you", "to the near right"][((Math.round((Math.atan2(y, x) * 4) / Math.PI) % 8) + 8) % 8];
const num = (n) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"][n] || String(n);
export function changeOf(q) {
  const c = []; if (q.s > 1.12) c.push(q.s > 1.8 && q.s < 2.2 ? "twice as large" : `${q.s.toFixed(1)} times as large`); else if (q.s < 0.89) c.push(q.s > 0.45 && q.s < 0.56 ? "half as large" : `${Math.round(q.s * 100)}% of the size`);
  const d = Math.round((q.rot * 180) / Math.PI); if (Math.abs(d) > 14) c.push(`turned ${Math.abs(d)}°`); if (q.mirror) c.push("mirrored"); return c;
}
// The reading as pieces: strings, and [law, words] where the words belong to a law.
export function sentence(r) {
  if (!r) return []; const out = [], add = (...p) => { if (out.length) out.push(", "); out.push(...p); };
  const flies = Math.hypot(...r.travel) > 0.04, held = r.loops.filter((l) => l.hold > 0.15), door = r.doors[0], walls = Math.max(0, ...held.map((l) => l.depth)), sharp = r.tips.filter((t) => !t.lone && t.s > 0.1);
  if (flies) add(["point", `flies ${compass(r.travel)}`]);
  if (held.length) add(["close", flies ? "carrying what's inside" : walls > 1 ? `holds what's inside behind ${num(walls)} walls` : "holds what's inside"]);
  if (door) { out.push(" and "); out.push(["close", `lets it out ${compass([door.dx, door.dy])}`]); }
  if (!flies && sharp.length > 1) add(["point", `bursts out at ${num(sharp.length)} points`]); else if (!flies && sharp.length === 1) add(["point", `throws ${compass([sharp[0].dx, sharp[0].dy])}`]);
  const big = r.curls.filter((c) => Math.abs(c.spin) > 0.3 || !held.length); if (big.length) { const up = big.some((c) => c.spin > 0), dn = big.some((c) => c.spin < 0); add(["turn", up && dn ? "whirls two ways at once" : up ? "whirls upward" : "whirls down and presses"]); }
  if (r.waves.length) add(["wave", "rocks things up and down"]);
  if (r.dots.length) add(["dot", r.dots.length > 1 ? `gathers things to ${num(r.dots.length)} dots` : "gathers things to the dot"]);
  if (r.knots.length) add(["cross", r.knots.length > 5 ? "pins everything it covers" : r.knots.length === 1 ? "pins what's at the crossing" : `pins things at ${num(r.knots.length)} crossings`]);
  if (r.rhymes.length) { const q = r.rhymes.reduce((a, b) => (b.a.len > a.a.len ? b : a)), c = changeOf(q); add(["again", c.length ? `sends things from mark to mark, ${c.join(" and ")}` : "sends things from mark to mark"]); }
  const open = r.strokes.filter((q) => !q.dot && !q.closed), run = (q) => { const a = q.pts[0], b = q.pts[q.pts.length - 1], f = q.flip ? -1 : 1; return [f * (b.x - a.x), f * (b.y - a.y), (a.x + b.x) / 2, (a.y + b.y) / 2]; };
  const rays = open.map(run), away = rays.reduce((m, q) => m + (q[0] * q[2] + q[1] * q[3]) / (Math.hypot(q[0], q[1]) * Math.hypot(q[2], q[3]) + 1e-6), 0) / (rays.length || 1);
  if (r.knots.length < 3 && !r.waves.length) { if (rays.length > 2 && Math.abs(away) > 0.7) add(["line", `streams ${away > 0 ? "outward" : "inward"} along ${num(rays.length)} lines`]); else if (!flies && !big.length && !held.length && out.length && r.beats === 1) { const v = rays.reduce((m, q) => [m[0] + q[0], m[1] + q[1]], [0, 0]); if (Math.hypot(...v) > 0.8) add(["line", `sweeps things ${compass(v)}`]); } }
  if (!out.length) { const L = r.strokes.filter((s) => !s.dot).sort((a, b) => b.len - a.len)[0]; if (L) { const a = L.pts[0], b = L.pts[L.pts.length - 1], f = L.flip ? -1 : 1; add(["line", `sweeps things ${compass([f * (b.x - a.x), f * (b.y - a.y)])}`]); } }
  if (r.beats > 1) { out.push(", "); out.push(["again", `${num(r.beats)} times over`]); }
  const f = out[0]; if (Array.isArray(f)) f[1] = f[1][0].toUpperCase() + f[1].slice(1); out.push("."); return out;
}
// Why it reads that way: one line per law at work, strongest first.
export function reasons(r) {
  if (!r) return []; const out = [], put = (law, text) => out.push({ law, text, w: r.laws[law] });
  const sharp = r.tips.filter((t) => !t.lone).sort((a, b) => b.s - a.s);
  if (sharp.length) put("point", `${sharp.length > 1 ? `${num(sharp.length)} corners, the sharpest` : "One corner of"} ${Math.round(sharp[0].angle)}°. ${Math.hypot(...r.travel) > 0.04 ? `${sharp.length > 1 ? "Together they lean" : "It points"} ${compass(r.travel)}, so the spell goes that way.` : sharp.every((t) => t.inside) ? "A closed line surrounds it all, so the spell pushes but can't leave." : r.knots.length ? "Crossings pin it down, so it stays." : "The pull is even, so it stays."}`);
  if (r.loops.length) { const l = r.loops.reduce((a, b) => (a.area > b.area ? a : b)); put("close", `${num(r.loops.length)} closed space${r.loops.length > 1 ? "s" : ""}. ${r.doors.length ? `The opening lets go of what's inside.` : l.hold > 0.95 ? "Sealed." : ""}`); }
  if (r.curls.some((c) => Math.abs(c.spin) > 0.3)) { const c = r.curls.reduce((a, b) => (Math.abs(a.turns) > Math.abs(b.turns) ? a : b)); put("turn", `${Math.abs(c.turns).toFixed(1)} turn${Math.abs(c.turns) > 1.05 ? "s" : ""} ${c.turns > 0 ? "counter-clockwise, which lifts" : "clockwise, which presses"}.`); }
  if (r.knots.length) put("cross", `${r.knots.length} crossing${r.knots.length > 1 ? "s" : ""}.`);
  if (r.waves.length) put("wave", `${r.waves[0].crests} bends back and forth.`);
  if (r.dots.length) put("dot", `${num(r.dots.length)} dot${r.dots.length > 1 ? "s" : ""}.`);
  if (r.rhymes.length) { const q = r.rhymes.reduce((a, b) => (b.a.len > a.a.len ? b : a)), c = changeOf(q); put("again", `Two marks match${c.length ? `; the second is ${c.join(" and ")}` : " exactly"}. You never have to define the mark.`); }
  if (r.beats > 1) put("again", `${num(r.beats)} matching lines count out ${num(r.beats)} beats.`);
  const open = r.strokes.filter((s) => !s.dot && !s.closed).length; if (open && r.laws.line > 0.1 && !r.waves.length) put("line", `${num(open)} open line${open > 1 ? "s" : ""}.`);
  return out.sort((a, b) => b.w - a.w).map((o) => ({ ...o, text: o.text[0].toUpperCase() + o.text.slice(1) }));
}
// The spoken name is the reading, said aloud. Each law has a consonant (hard for sharp, soft for
// round); the vowel opens as the law gets stronger; saying a mark twice doubles a syllable. So
// drawings that behave alike sound alike, and a name can be worked out for a new sigil.
const SOUND = { line: "s", point: "k", turn: "r", close: "m", cross: "t", dot: "n", wave: "l" };
export function nameOf(r) {
  if (!r) return ""; const v = (w) => (w < 0.3 ? "i" : w < 0.65 ? "e" : w < 1.05 ? "a" : "o"), top = LAWS.filter((l) => SOUND[l] && r.laws[l] > 0.08).sort((a, b) => r.laws[b] - r.laws[a]).slice(0, 3);
  let syl = top.map((l) => SOUND[l] + v(r.laws[l])); if (!syl.length) syl = ["si"];
  if (r.rhymes.length) { const q = r.rhymes[0], c = syl[syl.length - 1][0]; syl.push(c + (q.s > 1.12 ? "o" : q.s < 0.89 ? "i" : syl[syl.length - 1][1])); }
  if (r.beats > 1) syl.unshift(syl[0]);
  const end = r.doors.length ? "sh" : r.spin > 0.4 ? "n" : r.spin < -0.4 ? "m" : Math.hypot(...r.travel) > 0.04 ? "th" : ""; const s = syl.join("") + end; return s[0].toUpperCase() + s.slice(1);
}
