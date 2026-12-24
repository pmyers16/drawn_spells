// fight.js — node tests/fight.js   the first fight, checked without a screen.
// (One line has changed since: raised Stone was down as "hurt", and it also holds it up for a few seconds. FIGHT_FIRST_RUN.txt has the first run.)
// (Two Stones used to finish it. That changed when direct hits came in.)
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
  "Two one-ring Stone-lowered spells that land leave it nearly finished (0.7 or more), and don't finish it: Stone is mostly a trap now that there's Lightning.",
  "A mountain raised in the way of a charge stops it.",
];
// Lightning, and three things that went wrong when Pat played it. Written before any of it was built.
export const SECOND = [
  "A bolt cast at a brute that's walking misses it, or only grazes it (under 0.15).",
  "A bolt cast at a brute that's rooted hits it squarely (0.3 or more).",
  "The same with it locked in rank, and down in a crater.",
  "Trapped once, then two one-ring bolts and a crater finish it. One bolt never does.",
  "Lowered lightning wears down a rooted brute, less than a bolt does.",
  "A bolt in water reaches three times as far.",
  "Lightning kills a walker, cracks a brute, and a Warden refuses it, unless it's already refusing something else.",
  "A shaky one-ring Stone lowered, on target, still cracks it (0.15 or more).",
  "However badly it's cracked, at least five seconds pass between one charge and the next.",
];
// One law and then another, and direct hits. Written before any of it was built.
export const THIRD = [
  "A line between two cores is read as 'then', for every pair, whichever way each goes. Without the line, it isn't.",
  "The one on the left comes first, whichever was drawn first or bigger. One above the other: the top one.",
  "Void lowered, then Lightning: the brute is in the hole before the bolt falls, and the bolt hits it there.",
  "The same without the line: the bolt falls first, as before.",
  "Each more line between them adds two seconds.",
  "A bolt that lands on the brute itself does at least a third more than one that lands beside it.",
  "No one-ring sigil finishes a fresh brute by itself, even Stone or Void lowered and then a direct bolt.",
  "Stone raised, then Void lowered: the hole opens above the mountain, not inside it.",
];
THIRD.push("Aimed at the brute, the second law lands on it if the first still has hold of it: Life, Chaos and Stone, each then a bolt (0.3 or more from the bolt).");
// ---------------------------------------------------------------- the running of them
import { World, DT } from "../world.js"; import { Fight, FIGHT } from "../fight.js"; import { strikeAt } from "../lightning.js"; import { BROKEN } from "../lexicon.js"; import { GLYPH } from "../glyphs.js"; import { compose } from "../spell.js"; import { draft, blank } from "../plan.js";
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
  { const g = fresh(); let n = 0, first = null, next = 0; run(g, 60, (t) => { g.f.hurt = 0; if (n < 2 && t > next && ((g.f.mood === "stalk" && gap(g) < 27) || g.f.mood === "off")) { cast(g, { core: "force", take: true }); n++; next = t + 9; } if (n === 1 && t > next - 0.1) first = g.b.apart; }); say(!g.f.over && g.b.apart >= 0.7 && n === 2, RULES[4], `after one ${first?.toFixed(2)}, after ${n}: ${g.f.over || "still standing"}, cracked ${g.b.apart.toFixed(2)}`); }
  { const g = fresh(); while (g.f.mood !== "rear") { g.w.step(); } const m = [(g.b.p[0] + g.c.p[0]) / 2, (g.b.p[2] + g.c.p[2]) / 2]; const S = compose(draft({ ...blank("force"), rings: 1 })); g.w.cast(S, [m]); let s = null; run(g, 6, () => { if (g.f.hurt) s ||= "hit"; else if (g.f.mood === "off" || g.f.mood === "held") s ||= "stopped"; }); say(s === "stopped", RULES[5], String(s)); }
  // ---- the second set. aimed(): cast at the brute as the page does it, following it until her arm has the weight
  const eye = { right: [1, 0], fwd: [0, -1] }, stalked = (d = 24) => { const g = fresh(); while (gap(g) > d || g.f.mood !== "stalk") { g.w.step(); g.w.events.length = 0; if (g.f.over) break; } return g; };
  const aimed = (g, o, T = 0, S = compose(draft({ ...blank(o.core), rings: 1, ...o }))) => { const c = g.w.cast(S, [[g.b.p[0], g.b.p[2]]], eye), n = S.tiers; for (const p of c.patches) p.age -= WAIT[n - 1]; run(g, WAIT[n - 1], () => { g.f.hurt = 0; }); const d = g.w.recast(c, g.b, eye); if (T) run(g, T, () => { g.f.hurt = 0; }); return d; };
  const until = (g, st, T = 9) => run(g, T, () => { g.f.hurt = 0; if (g.b.state === st) throw st; }), wait = (g, st) => { try { until(g, st); } catch (e) { if (e !== st) throw e; } };
  { const L = [34, 28, 22, 17].map((d) => { const g = stalked(d); aimed(g, { core: "volt" }, 2.4); return g.b.apart; }); say(L.every((v) => v < 0.15), SECOND[0], L.map((v) => v.toFixed(2)).join(", ")); }
  const trap = (o, st) => { const g = stalked(); aimed(g, o); wait(g, st); const was = g.b.apart; aimed(g, { core: "volt" }, 1.8); return g.b.apart - was; };
  { const v = trap({ core: "bloom" }, "rooted"); say(v >= 0.3, SECOND[1], v.toFixed(2)); }
  { const a = trap({ core: "silk", take: true }, "ranked"), g = stalked(); aimed(g, { core: "force", take: true }, 1.6); const was = g.b.apart; aimed(g, { core: "volt" }, 1.8); const b = g.b.apart - was; say(a >= 0.3 && b >= 0.3, SECOND[2], `in rank ${a.toFixed(2)}, in the crater ${b.toFixed(2)} (with the crater's own)`); }
  { const g = stalked(); aimed(g, { core: "force", take: true }, 1.4); aimed(g, { core: "volt" }, 1.7); const one = g.f.over; aimed(g, { core: "volt" }, 6); say(!one && g.f.over === "won", SECOND[3], `${g.f.over || "still standing"}, cracked ${g.b.apart.toFixed(2)}, in ${g.w.t.toFixed(0)} s`); }
  { const g = stalked(); aimed(g, { core: "bloom" }); wait(g, "rooted"); aimed(g, { core: "volt", take: true }, 7); say(g.b.apart > 0.1 && g.b.apart < 0.42, SECOND[4], g.b.apart.toFixed(2)); }
  { const w = new World({ dummies: false }), out = []; for (const [x, z] of [[-12, -34], [8, 40]]) { const d = w.add("brute", x + 7, z, [0, 0]), was = d.apart; strikeAt(w, x, z, 2.8, 1); out.push(d.apart - was); d.gone = true; } say(out[0] > 0.05 && out[1] === 0, SECOND[5], `7 m away: in the lake ${out[0].toFixed(2)}, on land ${out[1].toFixed(2)}`); }
  { const w = new World({ dummies: false }), S = compose(draft({ ...blank("volt"), rings: 1 })), G = compose(draft({ ...blank("gravity"), rings: 1 })), go = (kind, x, both) => { const d = w.add(kind, x, 40, [0, 0]); if (both) { w.cast(G, [[x, 40]], eye); for (let i = 0; i < 50; i++) w.step(); } w.cast(S, [[d.p[0], d.p[2]]], eye); for (let i = 0; i < 60; i++) w.step(); return d; }; const a = go("walker", -20), b = go("brute", 0), c = go("warden", 20), d = go("warden", 45, true); say(a.gone && b.apart > 0.3 && c.apart === 0 && d.apart > 0.3, SECOND[6], `walker ${a.state}, brute ${b.apart.toFixed(2)}, Warden ${c.apart.toFixed(2)}, Warden under Gravity as well ${d.apart.toFixed(2)}`); }
  { const wob = (L, a, seed) => { let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5; return L.map((q) => { const f = 3 + R() * 4, h = R() * 6, ox = R() * a * 0.6, oy = R() * a * 0.6; return q.map((p, i) => ({ ...p, x: p.x + ox + sin(i / f + h) * a * 0.35 + R() * a * 0.12, y: p.y + oy + cos(i / f + h * 2) * a * 0.35 + R() * a * 0.12 })); }); }, out = []; for (const a of [0.04, 0.08]) for (const sd of [97, 194, 291, 388]) { const S = compose(wob(draft({ ...blank("force"), take: true, rings: 1 }), a, sd)); if (S.stage !== "ready" || S.cores[0].core !== "force" || !S.cores[0].take) continue; const g = stalked(); aimed(g, {core: "force"}, 7, S); out.push(g.b.apart); } say(out.length > 4 && out.every((v) => v >= 0.15), SECOND[7], out.map((v) => v.toFixed(2)).join(", ")); }
  { const T = [0, 0.8].map((k) => { const g = fresh(); let last = null, m = 99, was = ""; g.b.apart = k; run(g, 60, () => { g.f.hurt = 0; const F = g.f; if (was === "charge" && F.mood !== "charge") last = g.w.t; if (F.mood === "charge" && was !== "charge" && last !== null) m = Math.min(m, g.w.t - last); was = F.mood; }); return m; }); say(T.every((v) => v >= 5), SECOND[8], `unhurt ${T[0].toFixed(1)} s, badly cracked ${T[1].toFixed(1)} s`); }
  // ---- the third set
  const pair = (core, second, take, take2, then = 1, rings = 1) => compose(draft({ ...blank(core), second, take, take2, then, rings })), names = (S) => (S.cores || []).map((c) => c.core + (c.take ? "-" : "+")).join(" ");
  { let n = 0, bad = []; for (const a of BROKEN) for (const b of BROKEN) if (a !== b) for (const t of [false, true]) for (const t2 of [false, true]) for (const rings of [1, 2, 3]) for (const then of [0, 1, 2]) { n++; const S = pair(a, b, t, t2, then, rings); if (S.stage !== "ready" || (S.then || 0) !== then || (then ? names(S) !== `${a}${t ? "-" : "+"} ${b}${t2 ? "-" : "+"}` : S.cores.length !== 2)) bad.push(`${a}${t ? "-" : "+"} ${b}${t2 ? "-" : "+"} ${rings}r then${then}: ${names(S)} ${S.then || 0}`); } say(!bad.length, THIRD[0], `${n - bad.length} of ${n} ${bad.slice(0, 6).join("; ")}`); }
  { const L = draft({ ...blank("lumen"), second: "volt", then: 1 }), A = names(compose(L)), B = names(compose([...L].reverse())), up = L.map((s) => s.map((q) => ({ ...q, x: q.x, y: q.y }))), big = compose(draft({ ...blank("volt"), second: "lumen", then: 1 })), D = [...GLYPH.lumen().map((s) => s.map((q) => ({ ...q, x: q.x * 0.4, y: q.y * 0.4 + 0.24 }))), ...GLYPH.volt().map((s) => s.map((q) => ({ ...q, x: q.x * 0.34, y: q.y * 0.34 - 0.25 }))), [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ x: -0.15 + i * 0.0375, y: 0.01, p: 0.5, t: i }))], V = compose(D); void up; say(A === "lumen+ volt+" && B === A && names(big) === "volt+ lumen+" && names(V) === "lumen+ volt+" && V.then === 1, THIRD[1], `${A} | drawn backwards: ${B} | swapped: ${names(big)} | stacked: ${names(V)}`); }
  const watchBolt = (S, T = 14) => { const g = stalked(), c = g.w.cast(S, [[g.b.p[0], g.b.p[2]]], eye), n = S.tiers; for (const p of c.patches) p.age -= WAIT[n - 1]; run(g, WAIT[n - 1], () => { g.f.hurt = 0; }); g.w.recast(c, g.b, eye); let at = null, where = "", t0 = g.w.t; for (let i = 0; i < T / DT && !g.f.over; i++) { const was = g.b.inside ? "in the hole" : g.b.state, k = g.b.apart; g.f.hurt = 0; g.w.step(); for (const e of g.w.events) if (e.type === "bolt" && at === null) { at = g.w.t - t0; where = `${was}, cracked ${k.toFixed(2)} to ${g.b.apart.toFixed(2)}`; } g.w.events.length = 0; } return { at, where, g }; };
  { const r = watchBolt(pair("lumen", "volt", true, false)), q = watchBolt(pair("lumen", "volt", true, false, 1, 2)); say(r.where.startsWith("in the hole") && q.where.startsWith("in the hole") && r.g.b.apart > 0.5, THIRD[2], `one ring: ${r.at?.toFixed(1)} s, ${r.where}; two: ${q.at?.toFixed(1)} s, ${q.where}; ends ${r.g.f.over || r.g.b.apart.toFixed(2)} and ${q.g.f.over || q.g.b.apart.toFixed(2)}`); const o = watchBolt(pair("lumen", "volt", true, false, 0)); say(o.at < 1.6 && !o.where.startsWith("in the hole"), THIRD[3], `${o.at?.toFixed(1)} s, ${o.where}`); const two = watchBolt(pair("lumen", "volt", true, false, 2)); say(Math.abs(two.at - r.at - 2) < 0.1, THIRD[4], `${r.at.toFixed(1)} s, then ${two.at.toFixed(1)} s`); }
  { const w = new World({ dummies: false }), a = w.add("brute", 0, 40, [0, 0]), b = w.add("brute", 30, 40, [0, 0]); strikeAt(w, 0, 40, 2.2, 1); strikeAt(w, 31.7, 40, 2.2, 1); say(a.apart > b.apart * 1.33 && b.apart > 0.2, THIRD[5], `on it ${a.apart.toFixed(2)}, beside it ${b.apart.toFixed(2)}`); }
  { const out = []; for (const a of ["lumen", "force", "gravity", "bloom", "silk"]) for (const t of [true, false]) { const r = watchBolt(pair(a, "volt", t, false), 16); out.push([`${a}${t ? "-" : "+"}`, r.g.f.over === "won" ? 9 : r.g.b.apart]); } say(out.every((v) => v[1] < 1), THIRD[6], out.map((v) => `${v[0]} ${v[1] === 9 ? "FINISHED IT" : v[1].toFixed(2)}`).join(", ")); }
  { const out = [["bloom", false], ["silk", true], ["force", true]].map(([a, t]) => { const r = watchBolt(pair(a, "volt", t, false), 3.2), m = r.where.match(/cracked ([\d.]+) to ([\d.]+)/); return [a, m ? m[2] - m[1] : 0, r.where]; }); say(out.every((v) => v[1] >= 0.3), THIRD[8], out.map((v) => `${v[0]}: ${v[2]}`).join("; ")); }
  { const w = new World({ dummies: false }), c = w.cast(pair("force", "lumen", false, true, 1, 2), [[8, 36]], eye); let ok2 = false, by = 0; for (let i = 0; i < 300; i++) { w.step(); const h = c.patches[1].hole; if (h.R > 1) { by = h.y - w.land.top(h.x, h.z); ok2 = by > 5; break; } } say(ok2, THIRD[7], `${by.toFixed(1)} m above the top`); }
  console.log(`\n${ok} of ${all}`);
}
void FIGHT; void atan2;
