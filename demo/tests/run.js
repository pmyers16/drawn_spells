// Known-answer tests: ideal specs (and the doc's distortions) drawn as strokes, read back.
// Run: node demo/tests/run.js
import { sigilStrokes, applyFlaws, toScreenStrokes, specFromAttributes, randomAttributes } from "../sigil.js";
import { read, expectedFromSpec, summarize } from "../engine.js";

const SHORT = 800, R = SHORT * 0.25; // Arm class radius in px
let pass = 0, fail = 0;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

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
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
