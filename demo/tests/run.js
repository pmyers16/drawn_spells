// Known-answer tests: ideal specs (and the doc's distortions) drawn as strokes, read back.
// Run: node demo/tests/run.js
import { sigilStrokes, applyFlaws, toScreenStrokes, specFromAttributes, randomAttributes, clock, tangentCw } from "../sigil.js";
import { read, expectedFromSpec, summarize } from "../engine.js";
import { plainText, spellName, isDiscovery } from "../describe.js";
import { pageFromReading, pageFromFailure, strokesFromPage, specFromParse, castFromPage, signatureOf } from "../book.js";

const SHORT = 800, R = SHORT * 0.25; // Arm class radius in px
let pass = 0, fail = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ok = (name, cond, detail = "") => { cond ? pass++ : fail++; console.log(`${cond ? "✓" : "✗"} ${name}${detail ? "\n    " + detail : ""}`); };

function draw(spec, flaw, opts = {}) {
  const outer = spec.vessel === "none" ? 0.7 : 1 + 0.2 * ((spec.tiers || 1) - 1);
  const strokes = applyFlaws(sigilStrokes(spec), flaw);
  return toScreenStrokes(strokes, 500, 450, (opts.radius || R) / outer, opts);
}
function check(name, spec, flaw = null, expect = {}, opts = {}) {
  const t0 = Date.now();
  const res = read(draw(spec, flaw, opts), { shortSide: SHORT });
  const ms = Date.now() - t0;
  const errs = [];
  if (!res.ok) errs.push("not ok: " + res.reason);
  else {
    const got = summarize(res), want = expectedFromSpec(spec);
    for (const k of Object.keys(want)) if (!same(got[k], want[k])) errs.push(`${k}: got ${JSON.stringify(got[k])} want ${JSON.stringify(want[k])}`);
    for (const [k, fn] of Object.entries(expect)) { const r = fn(res); if (r !== true) errs.push(`${k}: ${r}`); }
  }
  if (errs.length) { fail++; console.log(`✗ ${name} (${ms} ms)\n    ` + errs.join("\n    ")); if (res.ok) console.log("    " + res.readout); }
  else { pass++; console.log(`✓ ${name} (${ms} ms) — Q ${res.spell.Q} ${res.spell.stamp}\n    ${res.readout}`); }
  return res;
}
const near = (path, want, tol) => (res) => {
  const v = path.split(".").reduce((o, k) => o?.[k], res);
  return Math.abs(v - want) <= tol ? true : `${path} = ${v}, want ${want} ± ${tol}`;
};
const is = (path, want) => (res) => {
  const v = path.split(".").reduce((o, k) => o?.[k], res);
  return same(v, want) ? true : `${path} = ${JSON.stringify(v)}, want ${JSON.stringify(want)}`;
};

// --- the doc's worked examples (v1 parts) ---
check("Ember Dart", { vessel: "ring", tiers: 1, cores: [["ember"]], rim: [["barb", 0]] }, null,
  { carrier: is("spell.carriers.0.kind", "projectile"), Q: (r) => r.spell.Q > 0.9 || `Q ${r.spell.Q}` });
check("Shard Fan", { vessel: "ring", tiers: 1, cores: [["rime", 0.85, [-0.2, 0.04]], ["force", 0.62, [0.22, -0.06]]], rim: [["barb", 0], ["spoke", -28], ["spoke", 28]] }, null,
  { name: is("spell.name", "Shard"), shots: is("spell.carriers.0.count", 3), spread: near("spell.carriers.0.spread_deg", 56, 4) });
check("Bulwark (2-tier Force seat, flank bars)", { vessel: "seat", tiers: 2, cores: [["force"]], rim: [["bar", 90], ["bar", 270]] }, null,
  { carrier: is("spell.carriers.0.kind", "ward") });
check("Siphon (Bloom inflow, lance)", { vessel: "ring", direction: "ccw", cores: [["bloom"]], rim: [["lance", 0, { length: 0.7 }]] }, null,
  { carrier: is("spell.carriers.0.kind", "beam") });
check("Hailmouth (Rime/Gale, 110° gap at 12)", { vessel: "ring", gap: [0, 110], cores: [["rime", 0.8, [-0.2, 0.03]], ["gale", 0.7, [0.22, -0.04]]], rim: [] }, null,
  { carrier: is("spell.carriers.0.kind", "cone"), name: is("spell.name", "Blizzard") });
check("Lantern-ish (2-tier Lumen, barb, 3 aft beads)", { vessel: "ring", tiers: 2, cores: [["lumen"]], rim: [["barb", 0], ["bead", 160], ["bead", 180], ["bead", 200]] }, null,
  { pulse: (r) => r.spell.behaviors.some((b) => b.kind === "pulse" && b.n === 3) || JSON.stringify(r.spell.behaviors) });

// --- every core alone ---
for (const c of ["ember", "rime", "force", "gale", "lumen", "bloom", "span"]) check(`core ${c}`, { vessel: "ring", cores: [[c]], rim: [] });
check("raw Ember (no vessel)", { vessel: "none", cores: [["ember"]], rim: [] });
check("three tiers + barb", { vessel: "ring", tiers: 3, cores: [["ember"]], rim: [["barb", 0]] });

// --- measuring: the doc's distortions should come back as numbers (§12) ---
const dart = { vessel: "ring", cores: [["ember"]], rim: [["barb", 0]] };
check("shear 14° → measured 14°", dart, { shear: 14 }, { shear: near("parse.whole.shear_deg", 14, 1.5), q: (r) => r.spell.Q > 0.85 || `Q ${r.spell.Q}` });
check("rotation 25° cw → spin", dart, { rotate: 25 }, { rot: near("parse.whole.rotation_deg", 25, 2.5) });
check("stretch 1.3 × 0.8 → wide", dart, { stretch: [1.3, 0.8] }, { aspect: near("parse.whole.aspect", 1.625, 0.08) });
check("ring only sheared → core flawed", dart, { shear: 18, only: ["vessel"] }, { q: (r) => r.spell.Q < 0.92 || `Q ${r.spell.Q} should drop` });
check("heavy tremor 0.06 → lower Q", dart, { tremor: 0.06, seed: 3 }, { q: (r) => r.spell.Q < 0.97 || `Q ${r.spell.Q}` });
check("gap 30° at 7 → leak", { ...dart, gap: [215, 30] }, null, { leak: near("spell.leak.fraction", 26 / 120, 0.04) });
check("barb at 3 → curve right", { vessel: "ring", cores: [["ember"]], rim: [["barb", 90]] }, null, { curve: near("spell.carriers.0.curve", 1, 0.05) });
check("lance at 3 → sweeps right", { vessel: "ring", cores: [["ember"]], rim: [["lance", 90]] }, null, { sweep: near("spell.carriers.0.sweep", 1, 0.05) });
check("lance at 10:30 → sweeps left", { vessel: "ring", cores: [["ember"]], rim: [["lance", 315]] }, null, { sweep: near("spell.carriers.0.sweep", -0.71, 0.06) });
check("lance at 12 → no sweep", { vessel: "ring", cores: [["ember"]], rim: [["lance", 0]] }, null, { sweep: near("spell.carriers.0.sweep", 0, 0.001) });
check("barb at 6 → lobbed", { vessel: "ring", cores: [["ember"]], rim: [["barb", 180]] }, null, { loft: near("spell.carriers.0.loft", 1, 0.05) });
check("rotated Rime keeps its identity", { vessel: "ring", cores: [["rime"]], rim: [] }, { rotate: 40, shear: 10 });
check("Palm-sized dart", dart, null, { size: is("spell.size.class", "Palm") }, { radius: R * 0.5 });

// --- closer to real hands ---
check("doc §12 measure flaw (shear 14, stretch, rotate 8, wobble)", dart, { shear: 14, stretch: [1.12, 0.94], rotate: 8, tremor: 0.005, wobble: 0.03, seed: 7 },
  { shear: near("parse.whole.shear_deg", 14, 3), q: (r) => r.spell.Q > 0.75 || `Q ${r.spell.Q}` });
{
  // ring drawn in two strokes (pen lifted halfway), and the core drawn before the ring
  const st = sigilStrokes(dart);
  const ring = st.find((s) => s.role === "vessel");
  const half = Math.floor(ring.pts.length / 2);
  const split = [{ ...ring, pts: ring.pts.slice(0, half + 1) }, { ...ring, pts: ring.pts.slice(half) }];
  const others = st.filter((s) => s !== ring);
  const order = [...others.filter((s) => s.role === "core"), ...split, ...others.filter((s) => s.role !== "core")];
  const res = read(toScreenStrokes(order, 500, 450, R), { shortSide: SHORT });
  const ok = res.ok && res.parse.vessel.kind === "ring" && res.parse.vessel.sealed && res.parse.heart[0].core === "ember" && res.parse.rim[0]?.mark === "barb";
  ok ? pass++ : fail++;
  console.log(`${ok ? "✓" : "✗"} pen lift in ring + core first\n    ${res.readout || res.reason}`);
}

// --- craft / random specs round-trip ---
let rs = 7;
const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
for (let i = 0; i < 24; i++) {
  const a = randomAttributes(rnd);
  check(`random #${i} (${a.vessel} t${a.tiers} ${a.core1}${a.core2 !== "none" ? "+" + a.core2 : ""} ${a.form} gap:${a.gap})`, specFromAttributes(a));
}
// --- rim marks as people draw them (a field report: a long-stemmed barb read as a lance) ---
{
  const mark = (theta, parts) => {
    const u = clock(theta, 1), t = tangentCw(theta);
    const P = (d, w = 0) => [u[0] * (1 + d) + t[0] * w, u[1] * (1 + d) + t[1] * w];
    return parts(P).map((pts) => ({ kind: "line", role: "rim", pts }));
  };
  const base = sigilStrokes({ vessel: "ring", cores: [["ember", 1, [0.06, 0]]], rim: [] });
  const cases = [
    ["long-stemmed barb, separate lopsided head", "barb", mark(30, (P) => [[P(-0.05), P(0.3, 0.01), P(0.6)], [P(0.48, -0.2), P(0.6), P(0.5, 0.04)]])],
    ["long-stemmed barb, one stroke, one arm", "barb", mark(30, (P) => [[P(-0.05), P(0.3, 0.01), P(0.6), P(0.49, -0.19)]])],
    ["very long barb", "barb", mark(320, (P) => [[P(0), P(0.9)], [P(0.78, 0.13), P(0.9), P(0.78, -0.13)]])],
    ["lance leaning off the radial", "lance", mark(30, (P) => [[P(0), P(0.4, 0.15), P(0.8, 0.3)]])],
    ["curved lance", "lance", mark(0, (P) => [[P(0), P(0.5, 0.1), P(1.0, 0.35)]])],
    ["shaky straight lance", "lance", mark(0, (P) => [[P(0), P(0.2, 0.02), P(0.4, -0.015), P(0.6, 0.02), P(0.8, -0.01)]])],
  ];
  for (const [name, want, strokes] of cases) {
    const r = read(toScreenStrokes([...base, ...strokes], 500, 450, R), { shortSide: SHORT });
    const got = r.ok ? r.parse.rim.map((m) => m.mark).join(",") : r.reason;
    ok(`${name} → ${want}`, got === want, `got ${got}`);
  }
}

// --- spellbook and words ---
const bookSpecs = [
  { vessel: "ring", cores: [["ember"]], rim: [["barb", 0]] },
  { vessel: "ring", tiers: 2, cores: [["rime", 0.85, [-0.2, 0.04]], ["force", 0.62, [0.22, -0.06]]], rim: [["barb", 0], ["spoke", -28], ["spoke", 28]] },
  { vessel: "seat", tiers: 2, cores: [["force"]], rim: [["bar", 90], ["bar", 270]] },
  { vessel: "ring", direction: "ccw", gap: [180, 30], cores: [["bloom"]], rim: [["lance", 0, { length: 0.7 }], ["bead", 180]] },
];
for (const spec of bookSpecs) {
  const strokes = draw(spec, { shear: 6, wobble: 0.02, seed: 2 });
  const res = read(strokes, { shortSide: SHORT });
  const page = JSON.parse(JSON.stringify(pageFromReading(res, strokes)));   // as stored
  // ink round-trip at a different screen size
  const again = read(strokesFromPage(page, 300, 300, 120), { shortSide: 480 });
  ok(`page ink round-trips: ${page.name}`, again.ok && signatureOf(again) === page.signature, again.readout || again.reason);
  // drill guide rebuilt from the parse reads as the same spell
  const drill = read(draw(specFromParse(res.parse)), { shortSide: SHORT });
  ok(`trace guide reads the same: ${page.name}`, drill.ok && JSON.stringify(summarize(drill)) === JSON.stringify(summarize(res)),
    drill.ok ? `${JSON.stringify(summarize(drill))} vs ${JSON.stringify(summarize(res))}` : drill.reason);
  // §13: cast from the page is Arm class, quality locked
  const cast = castFromPage(page);
  ok(`page casts as Arm, Q locked: ${page.name}`, cast.spell.size.class === "Arm" && cast.spell.Q === res.spell.Q);
}
// labelled drawings (test cases): the intent is kept, checked against the target, and the ink survives
{
  const dartSpec = bookSpecs[0], fanSpec = bookSpecs[1];
  const target = read(draw(dartSpec), { shortSide: SHORT });
  const label = { intent: "Ember dart", intentSig: signatureOf(target) };
  const strokes = draw(dartSpec, { shear: 6, wobble: 0.02, seed: 5 });
  const hit = JSON.parse(JSON.stringify(pageFromReading(read(strokes, { shortSide: SHORT }), strokes, { label })));
  ok("labelled page keeps its intent and reads as intended", hit.labelled && hit.intent === "Ember dart" && hit.asIntended === true, JSON.stringify([hit.intent, hit.asIntended]));
  const other = draw(fanSpec);
  const miss = pageFromReading(read(other, { shortSide: SHORT }), other, { label });
  ok("labelled page that reads as another spell is marked not as intended", miss.asIntended === false);
  const free = pageFromReading(read(strokes, { shortSide: SHORT }), strokes, { label: { intent: "my dart" } });
  ok("a typed intent has no verdict", free.labelled && free.asIntended === null);
  // a drawing the reader rejected is kept with the reason, and its ink reads back the same way
  const squiggle = [{ pts: [0, 1, 2, 3, 4, 5].map((i) => ({ x: 300 + i * 12, y: 300 + (i % 2) * 20, t: i * 16, p: 0.5 })), pointerType: "pen" }];
  const reason = "No vessel or heart found.";
  const unread = JSON.parse(JSON.stringify(pageFromFailure(squiggle, reason, label)));
  ok("unread labelled drawing is kept with its reason", unread.parse === null && unread.labelled && unread.readout === reason && unread.asIntended === false && unread.signature === null);
  const back = strokesFromPage(unread, 400, 400, 30);
  ok("unread drawing's ink round-trips", back.length === 1 && back[0].pts.length === 6 && Math.abs(back[0].pts[5].x - back[0].pts[0].x - 60) < 0.5, JSON.stringify(back[0].pts.map((q) => q.x)));
}
{
  let bad = 0;
  rs = 11;
  for (let i = 0; i < 40; i++) {
    const r = read(draw(specFromAttributes(randomAttributes(rnd))), { shortSide: SHORT });
    if (!r.ok) continue;
    const t = plainText(r.spell, r.parse), n = spellName(r.spell, r.parse);
    if (!t || t.includes("undefined") || t.includes("NaN") || !n || n.includes("undefined")) { bad++; console.log("    bad words:", n, "|", t); }
  }
  ok("plain text and names for 40 random sigils", bad === 0);
  const dart = read(draw({ vessel: "ring", cores: [["ember"]], rim: [["barb", 0]] }), { shortSide: SHORT });
  const fan = read(draw(bookSpecs[1]), { shortSide: SHORT });
  ok("discovery rule (§20.2): plain dart no, Shard fan yes", !isDiscovery(dart.spell, dart.parse) && isDiscovery(fan.spell, fan.parse));
  ok("generated name", spellName(fan.spell, fan.parse) === "Greater Forked Shard-Shot", spellName(fan.spell, fan.parse));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
