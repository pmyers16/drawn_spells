// Chemistry tests (SDS §24.9): every mixture, both polarities, several blend ratios, simulated
// without a browser. Each run is a burst-like puff at one point; we tally what the particles
// turned into and which laws fired, and check them against predictLaws() and the doc (SRS §10).
// Run: node demo/tests/chemistry.js   (add --table to print every mixture)
import { newState, predictLaws, CORES } from "../substance.js";
import { simulate } from "./sim.js";
const CORE_NAMES = Object.keys(CORES);

const top = (kinds, n = 3) => Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(", ");
const fired = (laws, law, min = 0.5) => (laws[law] || 0) >= min;

// --- run ---
let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => { cond ? pass++ : fail++; if (!cond || process.argv.includes("-v")) console.log(`${cond ? "✓" : "✗"} ${name}${detail ? "\n    " + detail : ""}`); };

if (process.argv.includes("--table")) {
  for (const sign of [1, -1]) {
    for (let i = 0; i < CORE_NAMES.length; i++) for (let j = i; j < CORE_NAMES.length; j++) {
      const mix = i === j ? [{ core: CORE_NAMES[i], share: 1 }] : [{ core: CORE_NAMES[i], share: 0.5 }, { core: CORE_NAMES[j], share: 0.5 }];
      const r = simulate(mix, sign);
      const pred = predictLaws(mix, sign < 0 ? "inflow" : "outflow");
      console.log(`${sign > 0 ? "out" : "in "} ${mix.map((m) => m.core).join("+").padEnd(13)} | ${top(r.kinds, 4).padEnd(44)} | sim ${Object.entries(r.laws).filter(([, v]) => v >= 0.5).map(([k]) => k).join(",").padEnd(40)} | pred ${pred.laws.map((l) => l.law).join(",")}`);
    }
  }
}

const share = (r, ...ks) => ks.reduce((a, k) => a + (r.kinds[k] || 0), 0);
// 1. Every prediction the readout makes is borne out by the simulation (both polarities, 50/50).
const SIM_LAWS = ["combustion", "expansion", "advection", "refraction", "rigidity", "growth", "transport", "sink"];
for (const sign of [1, -1]) for (let i = 0; i < CORE_NAMES.length; i++) for (let j = i + 1; j < CORE_NAMES.length; j++) {
  const mix = [{ core: CORE_NAMES[i], share: 0.5 }, { core: CORE_NAMES[j], share: 0.5 }];
  const r = simulate(mix, sign), pred = predictLaws(mix, sign < 0 ? "inflow" : "outflow");
  const want = pred.laws.map((l) => l.law).filter((l) => SIM_LAWS.includes(l));
  const spent = share(r, "cold", "dust", "crush", "still", "dark", "withered", "recall");
  const missing = want.filter((l) => (l === "sink" ? spent < 0.2 : !fired(r.laws, l)));
  ok(`${sign > 0 ? "Outflow" : "Inflow"} ${mix.map((m) => m.core).join(" + ")}: predicted laws fire`, !missing.length, `missing ${missing.join(", ")} · sim ${JSON.stringify(r.laws)} · ${top(r.kinds)}`);
}

// 2. The doc's compounds (SRS §10), each checked for the thing its one line promises.
const mixOf = (...xs) => xs.map(([core, share]) => ({ core, share }));
const CASES = [
  ["Steam: a scalding cloud (vapour dominates)", mixOf(["ember", 0.5], ["rime", 0.5]), 1, (r) => share(r, "vapour") > 0.4],
  ["Hot steam: big Ember, small Rime still boils", mixOf(["ember", 0.7], ["rime", 0.3]), 1, (r) => share(r, "vapour") > 0.25],
  ["Cold fog: big Rime, small Ember doesn't boil (SRS §10 blend ratio)", mixOf(["rime", 0.79], ["ember", 0.21]), 1, (r) => share(r, "fog") > share(r, "vapour") && share(r, "fog") > 0.3],
  ["Blast: explosion (expansion fires)", mixOf(["ember", 0.5], ["force", 0.5]), 1, (r) => fired(r.laws, "expansion", 1)],
  ["Wildfire: fire carried and spreading on the wind", mixOf(["ember", 0.5], ["gale", 0.5]), 1, (r) => fired(r.laws, "advection") && share(r, "flame") > 0.2],
  ["Flare: white-hot light", mixOf(["ember", 0.5], ["lumen", 0.5]), 1, (r) => share(r, "flare") > 0.3],
  ["Cinderseed: burns, then the ash sprouts", mixOf(["ember", 0.5], ["bloom", 0.5]), 1, (r) => fired(r.laws, "combustion") && fired(r.laws, "sprout", 3), { dur: 3 }],
  ["Shard: ice made rigid", mixOf(["rime", 0.55], ["force", 0.45]), 1, (r) => share(r, "shard") > 0.3],
  ["Blizzard: ice in moving air", mixOf(["rime", 0.5], ["gale", 0.5]), 1, (r) => share(r, "ice") > 0.3 && fired(r.laws, "advection")],
  ["Prism: light split by ice", mixOf(["rime", 0.5], ["lumen", 0.5]), 1, (r) => fired(r.laws, "refraction", 3)],
  ["Rain: liquid water that grows life", mixOf(["rime", 0.5], ["bloom", 0.5]), 1, (r) => share(r, "rain") > 0.2 && fired(r.laws, "growth", 3)],
  ["Stasis: cold held still by space", mixOf(["rime", 0.5], ["span", 0.5]), 1, (r) => fired(r.laws, "transport", 3)],
  ["Hardlight: light made solid", mixOf(["force", 0.5], ["lumen", 0.5]), 1, (r) => share(r, "hardlight") > 0.3],
  ["Thornroot: life made rigid", mixOf(["force", 0.5], ["bloom", 0.5]), 1, (r) => share(r, "thorn") > 0.3],
  ["Gravity well: everything falls in", mixOf(["force", 0.5], ["span", 0.5]), 1, (r) => fired(r.laws, "transport", 3)],
  ["Mirage: light shimmering in moving air", mixOf(["gale", 0.5], ["lumen", 0.5]), 1, (r) => fired(r.laws, "refraction", 3)],
  ["Sunbloom: life growing in light", mixOf(["lumen", 0.5], ["bloom", 0.5]), 1, (r) => fired(r.laws, "growth", 3) && share(r, "sunleaf") > 0.15],
  ["Shockwave: mass rolling on the wind", mixOf(["force", 0.5], ["gale", 0.5]), 1, (r) => fired(r.laws, "advection", 1)],
  // polarity changes the substance, not just the direction (Law VII)
  ["Quench (Inflow Ember): heat drawn out, cold at the end", mixOf(["ember", 1]), -1, (r) => share(r, "cold") > 0.3],
  ["Siphon (Inflow Bloom): life withers on its way in", mixOf(["bloom", 1]), -1, (r) => share(r, "withered") > 0.3],
  ["Darkness (Inflow Lumen)", mixOf(["lumen", 1]), -1, (r) => share(r, "dark") > 0.3],
  // three cores: nobody authored these
  ["Geyser (Ember + Rime + Force, SRS §10): steam held by mass bursts out", mixOf(["rime", 0.44], ["ember", 0.38], ["force", 0.19]), 1, (r) => share(r, "vapour") > 0.25 && fired(r.laws, "expansion", 1)],
];
for (const [name, mix, sign, test, opts] of CASES) {
  const r = simulate(mix, sign, opts);
  ok(name, test(r), `${top(r.kinds, 4)} · laws ${JSON.stringify(Object.fromEntries(Object.entries(r.laws).map(([k, v]) => [k, Math.round(v * 10) / 10])))}`);
}

// 3. Spell meets spell: Ember fired into standing cold fog makes steam where it passes.
{
  const fogWorld = (emit, rnd) => { for (let i = 0; i < 700; i++) { const st = newState("rime", 1); st.h = -0.05; emit("state", 400 + (rnd() - 0.5) * 160, 400 + (rnd() - 0.5) * 160, 0, 0, { st, life: 2.5 }); } };
  const alone = simulate(mixOf(["ember", 1]), 1, { rate: 500 });
  const into = simulate(mixOf(["ember", 1]), 1, { rate: 500, world: fogWorld });
  ok("Ember into fog: the fog boils where the fire meets it", share(into, "vapour") > 0.1 && share(alone, "vapour") === 0, `alone ${top(alone.kinds)} · into fog ${top(into.kinds)}`);
  // and quench into a burning room puts the fire out
  const fire = (emit, rnd) => { for (let i = 0; i < 500; i++) emit("state", 400 + (rnd() - 0.5) * 120, 400 + (rnd() - 0.5) * 120, 0, -20, { st: newState("ember", 1), life: 1.6 }); };
  const burning = simulate(mixOf(["force", 1]), 1, { rate: 1, world: fire });
  const quenched = simulate(mixOf(["ember", 1]), -1, { rate: 700, world: fire });
  ok("Quench into fire: the flames go out and smoke", share(quenched, "flame") < share(burning, "flame") * 0.6 && share(quenched, "smoke") > 0.05, `burning ${top(burning.kinds)} · quenched ${top(quenched.kinds)}`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
