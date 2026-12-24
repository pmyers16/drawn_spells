// fight.js — node tests/fight.js   the first fight, checked without a screen.
// (One line has changed since: raised Stone was down as "hurt", and it also holds it up for a few seconds. FIGHT_FIRST_RUN.txt has the first run.)
// EXPECT was written before the brute could move for itself, and before any of these had been run.
// Each spell is one ring, cast from 24 m at a brute that is stalking her, a little ahead of where it is.
export const EXPECT = [
  // [core, lowered, what it should do to the brute: "hurt" (cracks), "hold" (stops it for 2 s or more), "both", or "none"]
  ["force", true, "both", "Stone lowered: it drops into the crater and starts to come apart, but one ring doesn't finish it."],
  ["force", false, "both", "Stone raised: the mountain throws it, and it lands hard."],
  ["bloom", false, "hold", "Life raised: roots hold it while the law lasts, then it tears free, unhurt."],
  ["bloom", true, "none", "Life lowered: stone has no life to lose."],
  ["gravity", true, "both", "Gravity lowered: it goes up, and is hurt when it comes down."],
  ["gravity", false, "hold", "Gravity raised: too heavy to charge. It crawls, unhurt."],
  ["rime", false, "hurt", "Pressure raised: the blast throws it, and it lands hard."],
  ["rime", true, "none", "Pressure lowered: stone doesn't breathe."],
  ["lumen", true, "both", "Void lowered: swallowed, held, thrown back out."],
  ["silk", true, "hold", "Chaos lowered: locked in rank until the law ends, unhurt."],
];
export const RULES = [
  "She stands still: it reaches her, and three hits end it.",
  "She walks sideways at the last moment: it still hits her.",
  "She floats sideways at the last moment: it misses, and is left off balance.",
  "A hit throws her at least 2 m and doesn't count twice.",
  "Two one-ring Stone-lowered spells that land finish it. One doesn't.",
  "A mountain raised in the way of a charge stops it.",
];
// ---------------------------------------------------------------- the running of them
import { World, DT } from "../world.js"; import { Fight, FIGHT } from "../fight.js"; import { compose } from "../spell.js"; import { draft, blank } from "../plan.js";
const { hypot, sin, cos, atan2, max } = Math, WAIT = [1.15, 1.57, 2.28];
export const fresh = () => { const w = new World({ dummies: false }), f = new Fight(w); return { w, f, b: f.brute, c: w.caster }; };
export const gap = ({ b, c }) => hypot(b.p[0] - c.p[0], b.p[2] - c.p[2]);
export function cast(g, o, ahead = 2.2) { const { w, b } = g, S = compose(draft({ ...blank(o.core), rings: 1, ...o })), n = S.tiers, on = b.hunt.go, c = w.cast(S, [[b.p[0] + on[0] * ahead, b.p[2] + on[1] * ahead]], { right: [1, 0], fwd: [0, -1] }); for (const p of c.patches) p.age -= WAIT[n - 1]; return c; }
const run = (g, T, f = () => {}) => { for (let i = 0; i < T / DT; i++) { f(i * DT); g.w.step(); g.w.events.length = 0; if (g.f.over) break; } };
const held = (g) => { const b = g.b; return b.inside || ["rooted", "ranked", "swallowed", "lifted", "thrown", "away"].includes(b.state) || !b.gone && hypot(b.v[0], b.v[2]) < 1.4 && !["notice", "rear", "off", "gloat"].includes(g.f.mood); };
if (process.argv[1]?.endsWith("fight.js")) {
  let ok = 0, all = 0; const say = (p, name, got) => { all++; ok += p ? 1 : 0; console.log(`${p ? "pass" : "MISS"}  ${name}\n      ${got}`); };
  for (const [core, take, want, why] of EXPECT) { const g = fresh(); while (gap(g) > 24 || g.f.mood !== "stalk") { g.w.step(); g.w.events.length = 0; if (g.f.over) break; } cast(g, { core, take }); let stop = 0; run(g, 16, () => { g.c.stun = 0; g.f.hurt = 0; if (held(g)) stop += DT; }); const hurt = g.b.apart > 0.08 || g.b.relic || g.b.gone, hold = stop >= 2, got = hurt && hold ? "both" : hurt ? "hurt" : hold ? "hold" : "none"; say(got === want && !g.b.gone, why, `expected ${want}, got ${got}: cracked ${g.b.apart.toFixed(2)}, held ${stop.toFixed(1)} s, ends ${g.b.relic ? "a statue" : g.b.state}`); }
  { const g = fresh(); run(g, 60); say(g.f.over === "lost" && g.f.hurt === 3, RULES[0], `${g.f.over}, ${g.f.hurt} hits in ${g.w.t.toFixed(0)} s`); }
  // she waits for the charge, then goes sideways once it's within `at` metres
  const dodge = (v, at) => { const g = fresh(); let hit = null; run(g, 40, () => { const F = g.f; if (F.mood === "charge" && gap(g) < at) { const a = F.dir + Math.PI / 2; g.c.want = [sin(a) * v, cos(a) * v]; } else if (F.mood !== "charge") g.c.want = [0, 0]; if (hit === null && (F.hurt || F.missed)) hit = F.hurt ? "hit" : "missed"; }); return hit; };
  { const r = dodge(1.7 / 5.2, 7); say(r === "hit", RULES[1], r); } { const r = dodge(1, 8); say(r === "missed", RULES[2], r); }
  { const g = fresh(); let at = null, far = 0; run(g, 30, () => { if (g.f.hurt === 1) { at ||= [...g.c.p]; far = max(far, hypot(g.c.p[0] - at[0], g.c.p[2] - at[2])); } }); say(far > 2, RULES[3], `thrown ${far.toFixed(1)} m`); }
  { const g = fresh(); let n = 0, first = null, next = 0; run(g, 60, (t) => { g.f.hurt = 0; if (n < 2 && t > next && ((g.f.mood === "stalk" && gap(g) < 27) || g.f.mood === "off")) { cast(g, { core: "force", take: true }); n++; next = t + 9; } if (n === 1 && t > next - 0.1) first = g.b.apart; }); say(g.f.over === "won" && n === 2, RULES[4], `after one ${first?.toFixed(2)}, after ${n}: ${g.f.over || "still standing"}, cracked ${g.b.apart.toFixed(2)}`); }
  { const g = fresh(); while (g.f.mood !== "rear") { g.w.step(); } const m = [(g.b.p[0] + g.c.p[0]) / 2, (g.b.p[2] + g.c.p[2]) / 2]; const S = compose(draft({ ...blank("force"), rings: 1 })); g.w.cast(S, [m]); let s = null; run(g, 6, () => { if (g.f.hurt) s ||= "hit"; else if (g.f.mood === "off" || g.f.mood === "held") s ||= "stopped"; }); say(s === "stopped", RULES[5], String(s)); }
  console.log(`\n${ok} of ${all}`);
}
void FIGHT; void atan2;
