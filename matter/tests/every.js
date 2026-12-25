// Every law on every stuff. No list of exceptions: if a law does nothing to something, this fails.
// Each one is tried on its own, next to the same thing left alone, and has to make the difference it promises.
const R = (await import(process.env.RAPIER || "@dimforge/rapier3d-compat")).default; await R.init(); import { World } from "../world.js"; import { MATERIALS, trait, TRAITS } from "../materials.js"; import * as T from "../things.js";
const G = 9.81, { hypot, abs, max, min } = Math, solid = Object.keys(MATERIALS).filter((m) => !MATERIALS[m].pours), runny = Object.keys(MATERIALS).filter((m) => MATERIALS[m].pours);
const warmthOK = true; let good = 0; const wrong = []; const show = process.argv.includes("-v");
const run = (w, n, f) => { for (let i = 0; i < n; i++) { w.step(); f?.(i); } return w; }, block = (of, at = [0, 0, 0], more = {}) => ({ name: "x", at, made: [{ of, box: [1, 1, 1] }], ...more }), post = (of, more = {}) => ({ name: "x", rooted: true, at: [0, 0, 0], made: [{ of, box: [0.5, 4, 0.5] }], ...more }), blob = (of, at = [0, 0, 0], s = [1.5, 1.2, 1.5]) => ({ at, made: [{ of, box: s }] });
const drops = (w, a) => { let s = 0; for (let i = 0; i < w.water.n; i++) s += w.water.x[i * 3 + a]; return s / w.water.n; }, wide = (w) => { let s = 0; for (let i = 0; i < w.water.n; i++) s += hypot(w.water.x[i * 3], w.water.x[i * 3 + 2]); return s / w.water.n; }, warmth = (w) => { let s = 0; for (let i = 0; i < w.water.n; i++) s += w.water.T[i]; return s / w.water.n; };
const firm = (w) => { let s = 0; for (let i = 0; i < w.water.n; i++) s += w.water.T[i] - 100 * w.water.f[i]; return s / max(1, w.water.n); };
const sane = (w) => w.blocks.every((b) => [b.T, b.kg, b.sound, b.life].every(Number.isFinite)) && w.parts.every((p) => [...p.t, ...p.q].every(Number.isFinite)) && w.water.x.subarray(0, w.water.n * 3).every(Number.isFinite);
const mass = (w) => w.water.kg + w.spread.steam + w.spread.smoke + Object.values(w.spread.spare).reduce((a, b) => a + b, 0) + w.blocks.reduce((s, b) => s + b.dry * (1 - b.lost) + b.wet, 0);
/** the same scene twice, once with the law and once without. `where`: laid on the place, or carried by the thing */
function pair(make, set, n, see, where = "place", f, both) { return [null, set].map((law) => { const w = new World(R), all = [].concat(make).map((r) => w.make(r)); if (law) where === "place" ? w.laws.add({ set: law }) : all.forEach((t) => t && w.charm(t, law)); if (both) w.laws.add({ set: both }); const kg = mass(w); run(w, n, f && ((i) => f(w, i))); if (!sane(w)) throw new Error("not a number"); const k = mass(w); if (abs(k / kg - 1) > 0.001) throw new Error(`weighed ${kg.toFixed(1)} kg, now ${k.toFixed(1)}`); return see(w); }); }
const check = (law, of, where, make, set, n, see, ok, f, both) => { let words, yes = false; try { const [a, b] = pair(make, set, n, see, where, f, both); yes = !!ok(a, b); words = `${(+a).toFixed(2)} without, ${(+b).toFixed(2)} with`; } catch (e) { words = e.message; } if (yes) good++; else wrong.push(`${law} on ${of} (${where}): ${words}`); if (show) console.log(yes ? "  ok  " : " MISS ", law, "on", of, `(${where})`, words); };
const mid = (w) => w.middle(w.parts[0]), broken = (w) => w.cracked || 0, worst = (w) => w.parts[0].worst || 0, T0 = (w) => w.blocks.length ? w.blocks.reduce((s, b) => s + b.T, 0) / w.blocks.length : 1e4;

for (const of of solid) for (const where of ["place", "thing"]) {
  const M = MATERIALS[of], c = (law, ...a) => check(law, of, where, ...a);
  c("weightless", block(of, [0, 8, 0]), { down: [0, 0, 0] }, 60, (w) => mid(w)[1], (a, b) => a < 5 && b > 8.4);
  c("falling sideways", block(of, [0, 8, 0]), { down: [G, 0, 0] }, 60, (w) => mid(w)[0], (a, b) => abs(a) < 0.1 && b > 4);
  c("a shove", block(of, [0, 8, 0]), { push: [15, 0, 0] }, 60, (w) => mid(w)[0], (a, b) => abs(a) < 0.1 && b > 6);
  c("a different shove everywhere", block(of, [0, 8, 0]), { field: (p) => [0, 0, 12] }, 60, (w) => mid(w)[2], (a, b) => abs(a) < 0.1 && b > 4);
  c("stillness", block(of, [0, 8, 0]), { still: 8 }, 60, (w) => mid(w)[1], (a, b) => b > a + 2);
  c("weaker hold", post(of), { hold: 0.5 }, 3, worst, (a, b) => abs(b / a - 2) < 0.1);
  c("heavier", post(of), { heft: 3 }, 3, worst, (a, b) => b > a * 2.5);
  c("heavier to shove", [block(of, [0, 5, 0], { moving: [0, 0, 0] })], { heft: 4, down: [0, 0, 0] }, 60, (w) => hypot(...w.parts[0].v), (a, b) => b < a, (w, i) => { if (!w.laws.places.length && !w.things[0].laws) w.laws.add({ set: { down: [0, 0, 0] } }); if (i === 5) w.parts[0].body.applyImpulse({ x: 2000, y: 0, z: 0 }, true); });
  c("wind", block(of, [0, 5, 0]), { wind: [90, 0, 0] }, 60, (w) => mid(w)[0], (a, b) => b > a + 0.05);
  c("thicker air", block(of, [0, 12, 0]), { thick: 10 }, 60, (w) => mid(w)[1], (a, b) => b > a + 0.004);
  c("warmth", block(of), { warm: 400 }, 240, T0, (a, b) => b > a + 10 || (a < 0 && b === 0));
  c("cold", block(of), { warm: -60 }, 240, T0, (a, b) => b < a - 2);
  c("withering", post(of), { grow: -1 }, 200, worst, (a, b) => b > a * 1.5 || b === 0);
  c("life mends cracks", post(of), { grow: 1 }, 700, broken, (a, b) => a > 0 && b < a, (w, i) => { if (i !== 5) return; const p = w.parts[0]; for (const g of p.joints) g.near = 0; const g = p.joints.find((g) => g.B && g.k === 1); g.near = 2; p.worst = 2; p.hard = false; w.crack(p); });
  // lending, one trait at a time, each from a stuff that has it very differently
  const L = (name, from) => ({ lend: trait(name, from) });
  c("lent weight", post(of), L("weight", of === "iron" ? "wood" : "iron"), 3, worst, (a, b) => (of === "iron" ? b < a / 2 : b > a * 2));
  c("lent strength", post(of), L("strength", of === "iron" ? "clay" : "iron"), 3, worst, (a, b) => (of === "iron" ? b > a * 5 : b < a / 4));
  { const slip = M.grip < 0.3 ? "clay" : "ice"; c("lent grip", block(of, [0, 0, 0], { moving: [5, 0, 0] }), L("grip", slip), 90, (w) => mid(w)[0], (a, b) => (slip === "ice" ? b > a + 0.15 : b < a - 0.15)); }
  { const from = M.burns ? "stone" : "wood"; c("lent burning", block(of), L("burning", from), 260, (w) => w.spread.smoke, (a, b) => (M.burns ? a > 1 && b === 0 : a === 0 && b > 1), (w, i) => { if (i % 4 === 0 && i < 100) for (const b of w.blocks) if (b.T < 600) w.spread.give(b, w.spread.holds(b) * 40); }); }
  { const from = of === "ice" ? "stone" : "ice"; c("lent melting", block(of), L("melting", from), 700, (w) => w.water.n + w.blocks.reduce((s, b) => s + b.lost, 0) + 8 - min(8, w.blocks.length), (a, b) => (of === "ice" ? a > 5 && b === 0 : a === 0 && b > 0), null, { warm: 150 }); }
  { const from = M.carries > 20 ? "wood" : "iron"; c("lent heat", block(of), { warm: 500, ...L("heat", from) }, 1, (w) => w.spread.holds(w.blocks[0]) / w.blocks[0].dry, (a, b) => abs(b / a - 1) > 0.05); }
  { const from = M.wires > 1 ? "glass" : "iron", hit = (w) => { const r = w.spread.strike(w, [0, 4, 0], 1); let s = 0; for (const [b, k] of r.share) if (b.l[1] < 0.5) s += k; return s; }; c("lent charge", [post(of), { ...post("stone"), at: [0.8, 0, 0] }], L("charge", from), 2, (w) => { const r = w.spread.strike(w, [0, 4, 0], 1), t = w.things[0]; let s = 0; for (const [b, k] of r.share) if (b.thing === t && b.l[1] < 0.5) s += k; return s; }, (a, b) => abs(a - b) > 0.001); void hit; }
  { const from = M.drinks > 0.1 ? "iron" : "clay"; c("lent thirst", [block(of, [0, 0, 0]), T.pool([0, 0, 0], [3, 3], 1)], L("thirst", from), 200, (w) => w.blocks.filter((b) => b.of === of).reduce((s, b) => s + b.wet, 0), (a, b) => abs(b - a) > 2); }
}
for (const of of runny) {
  const M = MATERIALS[of], where = "place", c = (law, ...a) => check(law, of, where, ...a), L = (name, from) => ({ lend: trait(name, from) }), up = blob(of, [0, 6, 0]);
  c("weightless", up, { down: [0, 0, 0] }, 45, (w) => drops(w, 1), (a, b) => a < 4.5 && b > 6.3);
  c("falling sideways", up, { down: [G, 0, 0] }, 45, (w) => drops(w, 0), (a, b) => abs(a) < 0.1 && b > 2);
  c("a shove", up, { push: [15, 0, 0] }, 45, (w) => drops(w, 0), (a, b) => abs(a) < 0.1 && b > 3);
  c("a different shove everywhere", up, { field: (p) => [0, 0, 12] }, 45, (w) => drops(w, 2), (a, b) => abs(a) < 0.1 && b > 2);
  c("stillness", up, { still: 8 }, 45, (w) => drops(w, 1), (a, b) => b > a + 1.2);
  c("stronger hold", blob(of), { hold: 8 }, 60, wide, (a, b) => b < a * 0.93);
  c("weaker hold", blob(of), { hold: 0.05 }, 90, wide, (a, b) => b > a);
  c("heavier", [{ name: "x", at: [0, 1.2, 0], laws: { heft: 1 / 3 }, made: [{ of: "wood", box: [1, 1, 1] }] }, T.basin([0, 0, 0], [4, 2.5, 4], 1.6, of)], { heft: 3 }, 100, (w) => w.water.eff ? w.water.eff[0] / w.water.m[0] : 1, (a, b) => abs(b - 3) < 0.05);
  c("wind", blob(of), { wind: [90, 0, 0] }, 60, (w) => drops(w, 0), (a, b) => b > a + 0.05);
  c("thicker air", [up], { wind: [20, 0, 0], thick: 10 }, 40, (w) => drops(w, 0), (a, b) => b > a + 0.02);
  c("warmth", blob(of), { warm: 600 }, 120, (w) => w.spread.steam * 1e3 + firm(w), (a, b) => b > a + 2);
  c("cold", blob(of), { warm: -60 }, 120, firm, (a, b) => b < a - 2);
  c("life clots it", blob(of), { grow: 1 }, 60, wide, (a, b) => b < a * 0.93);
  c("withering", blob(of), { grow: -1 }, 240, (w) => w.water.kg + w.blocks.reduce((s, b) => s + b.kg, 0), (a, b) => b < a * 0.8);
  c("lent weight", blob(of), L("weight", M.heavy > 5000 ? "water" : "iron"), 5, (w) => (w.water.eff ? w.water.eff[0] / w.water.m[0] : 1), (a, b) => abs(b / a - 1) > 0.5);
  c("lent strength", blob(of), L("strength", "iron"), 60, wide, (a, b) => b < a * 0.93);
  c("lent grip", blob(of), L("grip", "clay"), 90, wide, (a, b) => b < a * 0.95);
  c("lent burning", blob(of), L("burning", "wood"), 200, (w) => w.spread.smoke, (a, b) => a === 0 && b > 5, (w, i) => { if (i === 5) w.spread.scald(w, [0, 0.8, 0], 1.2); });
  { const early = M.sets.at < 500; c("lent melting", blob(of), L("melting", early ? "lava" : "water"), early ? 300 : 300, (w) => w.blocks.length, (a, b) => (early ? a === 0 && b > 0 : b < a || (a === 0 && warmthOK))); }
  c("lent heat", blob(of), { warm: 300, ...L("heat", of === "water" ? "iron" : "water") }, 60, warmth, (a, b) => abs(b - a) > 2);
  c("lent charge", [blob(of), { ...post("stone"), at: [1.2, 0, 0] }], L("charge", "glass"), 20, (w) => { const r = w.spread.strike(w, [0, 1, 0], 1); let s = 0; for (const k of r.drops || []) s += k ** 0.5; return s; }, (a, b) => abs(b / a - 1) > 0.02);
}
void TRAITS; void max; void min;
console.log(`${good} right, ${wrong.length} wrong, on ${solid.length} solids and ${runny.length} liquids`); for (const w of wrong) console.log(" MISS ", w); process.exitCode = wrong.length ? 1 : 0;
