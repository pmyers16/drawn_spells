// node tests/run.js        set A and the relations (the working tests)
// node tests/run.js B      set B, the held-out predictions
import { read } from "../reader.js"; import { measure } from "../world.js"; import { rng, invent } from "../drawings.js";
import { SET_A, SET_B } from "./predictions.js"; import { RELATIONS } from "./relations.js";
const cast = (d, o = {}) => measure(read(d, o)), f = (v) => (Array.isArray(v) ? `[${v.map((x) => x.toFixed(2))}]` : v.toFixed(2));
const show = (m) => `travel ${f(m.travel)} thrown ${f(m.thrown)} spread ${f(m.spread)} held ${f(m.held)} spin ${f(m.spin)} lift ${f(m.lift)} path ${f(m.path)} lobes ${m.lobes} size ${f(m.shrunk)}–${f(m.grown)} pulses ${m.pulses}`;
function predictions(set, label) { let ok = 0; console.log(`\n${label}`); for (const p of set) { const m = cast(p.draw()), v = p.vs && cast(p.vs()); let pass = false; try { pass = !!p.pass(m, v); } catch (e) { console.log(e.message); } ok += pass; console.log(`${pass ? "  pass" : "✗ FAIL"}  ${p.name}: ${p.expect}\n          ${show(m)}`); } console.log(`${label}: ${ok} of ${set.length}`); return ok === set.length; }
const arg = process.argv[2]; let good = true;
if (arg === "B") predictions(SET_B, "Set B (held out)");
else {
  good = predictions(SET_A, "Set A");
  if (arg !== "A") { const M = +(process.env.N || 40), from = +(process.env.SEED || 1000); console.log(`\nRelations over ${M} random drawings (seeds from ${from})`);
    for (const q of RELATIONS) { let y = 0, n = 0; const bad = []; for (let i = 0; i < M; i++) { const v = q.check(invent(rng(from + i)), cast, rng(5000 + i)); if (v === null) continue; n++; if (v) y++; else bad.push(from + i); } const pass = y / n >= q.need; good &&= pass; console.log(`${pass ? "  pass" : "✗ FAIL"}  ${q.name}: ${y} of ${n} (needs ${Math.round(q.need * 100)}%)${bad.length ? "  missed: " + bad.slice(0, 12).join(" ") : ""}`); } }
}
process.exitCode = good || arg === "B" ? 0 : 1;
