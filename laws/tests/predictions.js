// predictions.js — what each spell should do, written before the engine that does it.
//
// Every sigil here goes the whole way: a plan is drawn as lines, the lines are read by the same
// reader that reads a hand, and the reading is cast. Every check measures the valley afterwards.
// None of them asks the engine what it thinks it did.
//
//   Set A   one law at a time, and the marks. The engine may be tuned against these.
//   Set S   "spent": the first held-out set, already run once. Now they only guard against breakage.
//           The ones that were about the old Stone and Space are gone, with the old Stone and Space.
//   Set B   things nobody writes a rule for: two laws meeting, or one law meeting something odd.
//           Written before Stone and Space were rebuilt. Already run once, so spent as well.
//   Set C   the third held-out set: Pressure, Chaos, the new Space, and two laws going opposite ways.
//           Written before any of them was built. Run once, after the engine is frozen.
//
// What was called Space in sets A, S and B is now called Void. Space is a tear in time.
//
// say     what a player who knows the laws should be able to say beforehand
// do      cast and wait; returns the measurements
// ok      is that what happened?

export const LAKE = [-12, -34], HILL = [62, -30], PLAIN = [30, 22];
const dist = (a, x, z) => Math.hypot(a[0] - x, a[2] - z);

export const A = [
  { name: "Gravity lowered over the lake", say: "The lake rises.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "gravity", take: true, rings: 3 }, LAKE); run(w, 11); return { up: w.aloft(8) / all }; }, ok: (m) => m.up > 0.5 },
  { name: "…and when the law ends", say: "It all comes down again, and none is lost.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "gravity", take: true, rings: 3 }, LAKE); run(w, 50); return { up: w.aloft(4) / all, kept: w.water() / all }; }, ok: (m) => m.up < 0.02 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Gravity lowered over bare rock", say: "Bedrock is firm. It stays.",
    do: ({ world, cast, run }) => { const w = world(), y = w.rock(HILL[0], HILL[1]); cast(w, { core: "gravity", take: true, rings: 2 }, HILL); run(w, 9); return { moved: Math.abs(w.rock(HILL[0], HILL[1]) - y) }; }, ok: (m) => m.moved < 0.05 },
  { name: "Gravity raised on the plain", say: "The ground sinks, and walkers can hardly move.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...PLAIN), d = w.add("walker", PLAIN[0], PLAIN[1], [1, 0]); cast(w, { core: "gravity", rings: 2 }, PLAIN); run(w, 3); const x = d.p[0]; run(w, 4); return { sank: y - w.top(...PLAIN), walked: Math.abs(d.p[0] - x) / 4 }; }, ok: (m) => m.sank > 0.8 && m.walked < 0.45 },
  { name: "Life raised on barren ground", say: "It turns to forest, and stays one.",
    do: ({ world, cast, run }) => { const w = world(), g = w.green(...PLAIN, 20); cast(w, { core: "bloom", rings: 2 }, PLAIN); run(w, 45); return { before: g, after: w.green(...PLAIN, 20), trees: w.grown(...PLAIN, 28) }; }, ok: (m) => m.after > m.before + 0.5 && m.trees >= 12 },
  { name: "Life lowered on a forest", say: "It turns to dust.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "bloom", rings: 2 }, PLAIN); run(w, 20); const n = w.grown(...PLAIN, 20); cast(w, { core: "bloom", take: true, rings: 2 }, PLAIN); run(w, 20); return { before: n, after: w.grown(...PLAIN, 20) }; }, ok: (m) => m.before >= 8 && m.after <= m.before * 0.1 },
  { name: "Stone raised on the plain", say: "A mountain grows there, and it's still there after.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...PLAIN); cast(w, { core: "force", rings: 2 }, PLAIN); run(w, 8); const up = w.top(...PLAIN) - y; run(w, 25); return { up, after: w.top(...PLAIN) - y }; }, ok: (m) => m.up > 15 && m.after > 15 },
  { name: "Stone lowered on the plain", say: "The ground falls away into a crater with a raised rim, and it's still there after.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...PLAIN), r = w.around(...PLAIN, 25); cast(w, { core: "force", take: true, rings: 2 }, PLAIN); run(w, 30); return { down: y - w.top(...PLAIN), rim: w.around(...PLAIN, 25) - r }; }, ok: (m) => m.down > 8 && m.rim > 0.5 },
  { name: "Void raised over the lake", say: "The water parts, and comes back when it ends.",
    do: ({ world, cast, run }) => { const w = world(), a = w.pool(...LAKE, 12), all = w.water(); cast(w, { core: "lumen", rings: 2 }, LAKE); run(w, 7); const mid = w.pool(...LAKE, 12) / a; run(w, 30); return { mid, back: w.pool(...LAKE, 12) / a, kept: w.water() / all }; }, ok: (m) => m.mid < 0.05 && m.back > 0.8 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Void raised round a walker", say: "It's driven out to the edge.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 5, PLAIN[1], [0, 0]); cast(w, { core: "lumen", rings: 2 }, PLAIN); run(w, 6); return { out: dist(d.p, ...PLAIN) }; }, ok: (m) => m.out > 20 },
  { name: "Void lowered over the lake", say: "A hole swallows the water, and throws it all back out when it closes.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "lumen", take: true, rings: 3 }, LAKE); run(w, 18); const inside = w.inside() / all; run(w, 25); return { inside, left: w.inside(), kept: w.water() / all, lake: w.pool(...LAKE, 60) / all }; }, ok: (m) => m.inside > 0.2 && m.left === 0 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Void lowered over a walker", say: "It goes in, and comes back out with a fall.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 6, PLAIN[1], [0, 0]); cast(w, { core: "lumen", take: true, rings: 2 }, PLAIN); run(w, 8); const was = d.state; run(w, 12); return { was, now: d.state }; }, ok: (m) => m.was === "swallowed" && m.now !== "swallowed" },
  { name: "Outside the edge", say: "Nothing changes past the edge of a law.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 14, PLAIN[1], [0, 0]); cast(w, { core: "gravity", take: true }, PLAIN); run(w, 4); return { rose: d.p[1] - w.top(d.p[0], d.p[2]) }; }, ok: (m) => m.rose < 0.05 },
  { name: "No dice", say: "The same shaky sigil, cast twice in the same place, does exactly the same.",
    do: ({ world, cast, run }) => { const one = () => { const w = world(); cast(w, { core: "gravity", take: true, rings: 2, shake: 0.03 }, LAKE); run(w, 8); return w.fingerprint(); }; return { a: one(), b: one() }; }, ok: (m) => m.a === m.b },
  // ---- written before Pressure, Chaos, the new Space and mixed directions were built
  { name: "Two cores, opposite ways", say: "An arrow lowers the core it points at, and only that one. Two arrows lower both.",
    do: ({ read }) => { const f = (o) => read({ core: "gravity", second: "lumen", ...o }).cores.map((c) => (c.take ? "down" : "up")).join(" "); return { first: f({ take: true, take2: false }), other: f({ take: false, take2: true }), both: f({ take: true, take2: true }), none: f({ take: false, take2: false }) }; }, ok: (m) => m.first === "down up" && m.other === "up down" && m.both === "down down" && m.none === "up up" },
  { name: "Gravity lowered and Void raised together", say: "With nothing to hold them down, things are flung much further than Void alone pushes them.",
    do: ({ world, cast, run }) => { const go = (o) => { const w = world(), d = w.add("walker", PLAIN[0] + 4, PLAIN[1], [0, 0]); cast(w, o, PLAIN); let far = 0; for (let i = 0; i < 140; i++) { run(w, 0.1); far = Math.max(far, dist(d.p, ...PLAIN)); } return far; }; return { alone: go({ core: "lumen", rings: 1 }), both: go({ core: "lumen", second: "gravity", take: false, take2: true, rings: 1 }) }; }, ok: (m) => m.both > m.alone * 2 },
  { name: "Pressure raised under the lake", say: "It builds, then the lake goes up as a geyser. None of it is lost.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "rime", rings: 2 }, LAKE); let up = 0, high = 0; for (let i = 0; i < 80; i++) { run(w, 0.1); up = Math.max(up, w.aloft(8)); high = Math.max(high, w.highest()); } run(w, 40); return { up, high, kept: w.water() / all }; }, ok: (m) => m.up > 1500 && m.high > 30 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Pressure raised under the old volcano", say: "It wakes. Lava comes out of the top, runs down and cools into new rock.",
    do: ({ world, cast, run }) => { const w = world(), v = w.landVolume(); cast(w, { core: "rime", rings: 2 }, HILL); let lava = 0; for (let i = 0; i < 24; i++) { run(w, 0.5); lava = Math.max(lava, w.lava()); } run(w, 70); return { lava, left: w.lava(), added: w.landVolume() - v }; }, ok: (m) => m.lava > 500 && m.left < m.lava * 0.1 && m.added > 500 },
  { name: "Pressure raised on the plain", say: "Magma is too deep there for two rings. The ground bursts, and throws a walker, but there's no lava.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...PLAIN), d = w.add("walker", PLAIN[0] + 7, PLAIN[1], [0, 0]); cast(w, { core: "rime", rings: 2 }, PLAIN); let up = 0, lava = 0; for (let i = 0; i < 90; i++) { run(w, 0.1); up = Math.max(up, d.gone ? 0 : d.p[1] - w.top(d.p[0], d.p[2])); lava = Math.max(lava, w.lava()); } return { up, lava, down: y - w.top(...PLAIN) }; }, ok: (m) => m.up > 4 && m.lava === 0 && m.down > 1 },
  { name: "Pressure lowered over the lake", say: "The water boils cold into a cloud, and rains back when the air returns.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "rime", take: true, rings: 3 }, LAKE); run(w, 14); const cloud = w.steam() / all; run(w, 60); return { cloud, left: w.steam() / all, kept: w.water() / all }; }, ok: (m) => m.cloud > 0.25 && m.left < 0.02 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Pressure lowered round a flyer", say: "There's no air to fly in. It falls.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("flyer", PLAIN[0], PLAIN[1], [0, 0]); run(w, 1); const was = d.p[1] - w.top(...PLAIN); cast(w, { core: "rime", take: true, rings: 2 }, PLAIN); run(w, 5); return { was, now: d.gone ? 0 : d.p[1] - w.top(d.p[0], d.p[2]) }; }, ok: (m) => m.was > 6 && m.now < 1 },
  { name: "The air comes back", say: "When lowered Pressure ends, everything there is thrown toward the middle.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 15, PLAIN[1], [0, 0]); cast(w, { core: "rime", take: true, rings: 2 }, PLAIN); run(w, 5); const was = dist(d.p, ...PLAIN); run(w, 14); return { was, now: dist(d.p, ...PLAIN) }; }, ok: (m) => m.was > 12 && m.now < m.was * 0.6 },
  { name: "Space lowered on the plain", say: "The old sea pours out of the tear, and stays.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "span", take: true, rings: 2 }, PLAIN); run(w, 30); return { more: w.water() - all }; }, ok: (m) => m.more > 800 },
  { name: "Space lowered on a walker", say: "It fell into the past. There's been a worn statue of it here all along.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0], PLAIN[1], [0, 0]); cast(w, { core: "span", take: true, rings: 1 }, PLAIN); run(w, 4); const p = [...d.p]; run(w, 10); return { state: d.state, moved: dist(d.p, p[0], p[2]) }; }, ok: (m) => m.state === "ancient" && m.moved < 0.01 },
  { name: "Space raised on a walker", say: "It skips ahead. It's nowhere for a while, then it comes back out, unharmed.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0], PLAIN[1], [0, 0]); cast(w, { core: "span", rings: 1 }, PLAIN); run(w, 4); const was = d.state; run(w, 12); return { was, now: d.state, off: dist(d.p, ...PLAIN) }; }, ok: (m) => m.was === "away" && ["well", "thrown", "lifted"].includes(m.now) && m.off < 12 },
  { name: "Space lowered with Stone raised", say: "The mountain was raised ages ago. It's simply there, old and green, and throws nobody.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(PLAIN[0], PLAIN[1]), d = w.add("walker", PLAIN[0] + 14, PLAIN[1], [0, 0]); cast(w, { core: "force", second: "span", take: false, take2: true, rings: 2 }, PLAIN); let up = 0; for (let i = 0; i < 60; i++) { run(w, 0.1); up = Math.max(up, d.p[1] - w.top(d.p[0], d.p[2])); } return { high: w.top(...PLAIN) - y, up, green: w.green(...PLAIN, 14) }; }, ok: (m) => m.high > 8 && m.up < 1.3 && m.green > 0.35 },
  { name: "Space raised with Stone raised", say: "Nothing happens yet. Then the whole mountain arrives at once.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...PLAIN); cast(w, { core: "force", second: "span", rings: 2 }, PLAIN); run(w, 5); const early = w.top(...PLAIN) - y; run(w, 9); return { early, late: w.top(...PLAIN) - y }; }, ok: (m) => m.early < 0.5 && m.late > 15 },
  { name: "Chaos raised on the plain", say: "Down points a different way in every piece. The same drawing gives the same chaos; a slightly different one doesn't.",
    do: ({ world, cast, run }) => { const go = (shake) => { const w = world(); cast(w, { core: "silk", rings: 2, shake }, PLAIN); run(w, 4); const L = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const o = w.law(PLAIN[0] + i * 7, w.top(PLAIN[0] + i * 7, PLAIN[1] + j * 7) + 1, PLAIN[1] + j * 7); L.push([o.x, o.y, o.z]); } return L; }; const a = go(0), b = go(0), c = go(0.012), d = (p, q) => p.reduce((t, v, i) => t + Math.hypot(v[0] - q[i][0], v[1] - q[i][1], v[2] - q[i][2]), 0) / p.length; let differ = 0; for (let i = 1; i < a.length; i++) differ += Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1], a[i][2] - a[i - 1][2]) > 0.4 ? 1 : 0; return { differ, same: d(a, b), other: d(a, c) }; }, ok: (m) => m.differ >= 14 && m.same === 0 && m.other > 0.3 },
  { name: "Chaos raised over the lake", say: "Things forget what they are. Some of the lake turns to stone, and some stone to water.",
    do: ({ world, cast, run }) => { const w = world(), c = w.snapshot(LAKE, 40); cast(w, { core: "silk", rings: 3 }, LAKE); run(w, 14); return w.turned(c); }, ok: (m) => m.toStone > 60 && m.toWater > 60 },
  { name: "Chaos lowered on the plain", say: "Order. The ground stands in flat-topped six-sided columns, and walkers lock into place.",
    do: ({ world, cast, run }) => { const w = world(), a = w.add("walker", PLAIN[0] + 3, PLAIN[1] + 1, [1, 0]), b = w.add("walker", PLAIN[0] - 6, PLAIN[1] - 4, [0, 1]); cast(w, { core: "silk", take: true, rings: 2 }, PLAIN); run(w, 6); const p = [...a.p]; run(w, 2); return { rough: w.unevenness(PLAIN, 14), states: `${a.state} ${b.state}`, moved: dist(a.p, p[0], p[2]), turned: Math.abs(a.face - b.face) }; }, ok: (m) => m.rough < 0.12 && m.states === "ranked ranked" && m.moved < 0.05 && m.turned < 0.1 },
  { name: "The rim of an ordered place", say: "Disorder has to go somewhere. It's thrown out to the edge.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "silk", take: true, rings: 2 }, PLAIN); run(w, 5); const wild = (r) => { let t = 0; for (let i = 0; i < 24; i++) { const x = PLAIN[0] + r * Math.cos(i * 0.2618), z = PLAIN[1] + r * Math.sin(i * 0.2618), o = w.law(x, w.top(x, z) + 1, z); t += Math.hypot(o.x, o.y + 1, o.z); } return t / 24; }; return { middle: wild(8), rim: wild(25) }; }, ok: (m) => m.middle < 0.35 && m.rim > 0.5 },
];


export const S = [
  { name: "Loose land rises, and Stone returns first", say: "The land sets where it is. Islands stay in the sky after everything ends.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "force", take: true, rings: 2 }, HILL); run(w, 3); cast(w, { core: "gravity", take: true, rings: 2, curl: true }, HILL); run(w, 60); return { islands: w.islands(6) }; }, ok: (m) => m.islands > 200 },
  { name: "Loose land rises, and Gravity returns first", say: "It rains back down. Nothing is left up there.",
    do: ({ world, cast, run }) => { const w = world(), v = w.land(); cast(w, { core: "gravity", take: true, rings: 2 }, HILL); run(w, 0.5); cast(w, { core: "force", take: true, rings: 2, curl: true }, HILL); run(w, 60); return { islands: w.islands(6), kept: w.land() / v }; }, ok: (m) => m.islands < 20 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Leaning Gravity, with Life", say: "The forest grows sideways, and keeps its lean after.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "gravity", lean: 1, rings: 2, second: "bloom" }, PLAIN); run(w, 40); return { lean: w.treeLean(...PLAIN, 24), n: w.grown(...PLAIN, 24) }; }, ok: (m) => m.n >= 8 && m.lean > 25 },
  { name: "A forest, then the land under it rises", say: "The trees go up with the islands.",
    do: ({ world, cast, run }) => { const w = world(), at = [44, 0]; cast(w, { core: "bloom", rings: 2 }, at); run(w, 24); cast(w, { core: "gravity", second: "force", take: true, rings: 2 }, at); run(w, 8); return { aboard: w.treesAloft(6) }; }, ok: (m) => m.aboard >= 5 },
  { name: "Gravity raised under a flyer", say: "It can't stay up.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("flyer", ...PLAIN), y = d.p[1]; cast(w, { core: "gravity", rings: 2 }, PLAIN); run(w, 5); return { was: y - w.top(d.p[0], d.p[2]), now: d.p[1] - w.top(d.p[0], d.p[2]) }; }, ok: (m) => m.was > 5 && m.now < 1.5 },
  { name: "Gravity lowered twice in one place", say: "One lifts loose earth. Two together tear up bedrock.",
    do: ({ world, cast, run }) => { const rise = (n) => { const w = world(), v = w.bed(...HILL, 20); for (let i = 0; i < n; i++) cast(w, { core: "gravity", take: true, rings: 2 }, HILL); run(w, 8); return v - w.bed(...HILL, 20); }; return { one: rise(1), two: rise(2) }; }, ok: (m) => m.one < 5 && m.two > 150 },
];

export const B = [
  { name: "A mountain through the lake", say: "It comes up out of the water, and the water runs off it.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "force", rings: 2 }, LAKE); run(w, 30); return { peak: w.top(...LAKE), wet: w.pool(...LAKE, 8), kept: w.water() / all }; }, ok: (m) => m.peak > 8 && m.wet < 5 && Math.abs(m.kept - 1) < 0.02 },
  { name: "A crater dug beside the lake", say: "The lake runs in and fills it.",
    do: ({ world, cast, run }) => { const w = world(), at = [22, -14], a = w.pool(...at, 16); cast(w, { core: "force", take: true, rings: 2 }, at); run(w, 35); return { before: a, after: w.pool(...at, 16) }; }, ok: (m) => m.after > m.before + 800 },
  { name: "A crater in the top of a mountain", say: "It makes a volcano: a peak with a bowl in it.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...PLAIN); cast(w, { core: "force", rings: 3 }, PLAIN); run(w, 9); cast(w, { core: "force", take: true, rings: 1 }, PLAIN); run(w, 8); return { bowl: w.top(...PLAIN) - y, lip: w.around(...PLAIN, 8) - y }; }, ok: (m) => m.bowl > 10 && m.lip > m.bowl + 2 },
  { name: "Stone raised under a walker", say: "It's thrown into the air, and the fall breaks it.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0], PLAIN[1], [0, 0]); cast(w, { core: "force", rings: 1 }, PLAIN); let up = 0; for (let i = 0; i < 60; i++) { run(w, 0.1); if (!d.gone) up = Math.max(up, d.p[1] - w.top(d.p[0], d.p[2])); } return { up, state: d.state }; }, ok: (m) => m.up > 3 && m.state === "broken" },
  { name: "Stone raised with an arrow", say: "It leaves a range of hills behind it, not one peak.",
    do: ({ world, cast, run }) => { const w = world(), P = [0.35, 0.55, 0.75, 1].map((k) => [-4 + (PLAIN[0] + 4) * k, 88 + (-20 - 88) * k]), y = P.map((q) => w.top(...q)); cast(w, { core: "force", rings: 2, form: "barb" }, [PLAIN[0], -20]); run(w, 14); return Object.fromEntries(P.map((q, i) => [`at${i}`, w.top(...q) - y[i]])); }, ok: (m) => m.at1 > 5 && m.at2 > 5 && m.at3 > 5 },
  { name: "A forest, then a mountain under it", say: "The forest goes up with the ground.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "bloom", rings: 2 }, PLAIN); run(w, 20); const n = w.grown(...PLAIN, 20); cast(w, { core: "force", rings: 2 }, PLAIN); run(w, 12); return { before: n, after: w.grown(...PLAIN, 20), height: w.treeHeight(...PLAIN, 12) }; }, ok: (m) => m.after >= m.before * 0.9 && m.height > 10 },
  { name: "Two holes: one over the lake, then one over the plain", say: "What the first takes in comes out of the second.",
    do: ({ world, cast, run }) => { const w = world(), a = w.pool(...LAKE, 34), b = w.pool(...PLAIN, 30); cast(w, { core: "lumen", take: true, rings: 3, hold: true }, LAKE); run(w, 2); cast(w, { core: "lumen", take: true, rings: 2, hold: true }, PLAIN); run(w, 25); return { lake: w.pool(...LAKE, 34) / a, plain: w.pool(...PLAIN, 30) - b }; }, ok: (m) => m.lake < 0.75 && m.plain > 300 },
  { name: "A hole where Gravity is raised", say: "Everything is too heavy for it. The lake stays.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "gravity", rings: 3, hold: true }, LAKE); run(w, 4); cast(w, { core: "lumen", take: true, rings: 2 }, LAKE); run(w, 9); const heavy = w.inside() / all, v = world(); cast(v, { core: "lumen", take: true, rings: 2 }, LAKE); run(v, 9); return { heavy, ordinary: v.inside() / all }; }, ok: (m) => m.heavy < 0.01 && m.ordinary > 0.02 },
  { name: "Void raised along a line across the lake", say: "A dry road through the water.",
    do: ({ world, cast, run }) => { const w = world(), road = () => { let v = 0; for (let k = 0.68; k < 1; k += 0.04) v += w.depth(-4 + (LAKE[0] + 4) * k, 88 + (LAKE[1] - 88) * k); return v / 8; }, a = road(); cast(w, { core: "lumen", rings: 2, form: "lance" }, LAKE); run(w, 7); return { before: a, during: road() }; }, ok: (m) => m.before > 1 && m.during < 0.15 },
  { name: "Rooted walkers and a hole", say: "Roots hold. The ones that aren't rooted go in.",
    do: ({ world, cast, run }) => { const go = (rooted) => { const w = world(), d = w.add("walker", PLAIN[0] + 4, PLAIN[1], [0, 0]); if (rooted) { cast(w, { core: "bloom", rings: 1, hold: true }, PLAIN); run(w, 5); } cast(w, { core: "lumen", take: true, rings: 1 }, PLAIN); run(w, 5); return d.state; }; return { rooted: go(true), loose: go(false) }; }, ok: (m) => m.rooted === "rooted" && m.loose === "swallowed" },
  { name: "The hanging lake, and Void raised in the middle of it", say: "The lake in the sky opens up like the one on the ground did.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "gravity", take: true, rings: 3, hold: true }, LAKE); run(w, 14); const a = w.over(...LAKE, 10); cast(w, { core: "lumen", rings: 3 }, LAKE); run(w, 7); return { before: a, during: w.over(...LAKE, 10) }; }, ok: (m) => m.before > 100 && m.during < m.before * 0.25 },
  { name: "The Warden and a hole", say: "It can refuse the hole alone. Loosen Stone as well and it goes in, or comes apart.",
    do: ({ world, cast, run }) => { const go = (...S) => { const w = world(), d = w.add("warden", PLAIN[0], PLAIN[1], [0, 0]); for (const s of S) cast(w, s, PLAIN); run(w, 8); return d.state; }; const h = { core: "lumen", take: true, rings: 2 }; return { one: go(h), two: go(h, { core: "force", take: true, rings: 2 }) }; }, ok: (m) => m.one === "well" && ["swallowed", "apart", "broken"].includes(m.two) },
];

// ================================================================ the third held-out set
export const C = [
  { name: "A crater on the plain, then Pressure under it", say: "The crater brings magma nearer. Two rings of Pressure reach it now, and it erupts.",
    do: ({ world, cast, run }) => { const go = (dig) => { const w = world(); if (dig) cast(w, { core: "force", take: true, rings: 3 }, PLAIN); run(w, 24); cast(w, { core: "rime", rings: 2 }, PLAIN); let v = 0; for (let i = 0; i < 20; i++) { run(w, 0.5); v = Math.max(v, w.lava()); } return v; }; return { flat: go(false), dug: go(true) }; }, ok: (m) => m.flat === 0 && m.dug > 100 },
  { name: "An eruption where Gravity is lowered", say: "The lava goes up and doesn't come down. It hangs at the edge of the law while the law holds.",
    do: ({ world, cast, run }) => { const go = (g) => { const w = world(); if (g) cast(w, { core: "gravity", take: true, rings: 3, hold: true }, HILL); run(w, 4); cast(w, { core: "rime", rings: 2 }, HILL); run(w, 13); return w.moltenAbove(20); }; return { ordinary: go(false), hung: go(true) }; }, ok: (m) => m.hung > 200 && m.hung > m.ordinary * 2 },
  { name: "A hole over an eruption", say: "Void swallows the lava as it comes out.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "lumen", take: true, rings: 3 }, HILL); run(w, 2); cast(w, { core: "rime", rings: 2 }, HILL); let took = 0; for (let i = 0; i < 24; i++) { run(w, 0.5); took = Math.max(took, w.swallowedLava()); } return { took }; }, ok: (m) => m.took > 100 },
  { name: "A forest on the volcano, then Pressure", say: "Lava burns what it reaches. Trees near the top are gone.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "bloom", rings: 3 }, HILL); run(w, 26); const a = w.green(...HILL, 16); cast(w, { core: "rime", rings: 2 }, HILL); run(w, 16); return { before: a, after: w.green(...HILL, 16) }; }, ok: (m) => m.before > 0.4 && m.after < m.before * 0.5 },
  { name: "A walker sent ahead, and a crater dug while it's gone", say: "It comes back out where the ground used to be, and falls.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0], PLAIN[1], [0, 0]); cast(w, { core: "span", rings: 1 }, PLAIN); run(w, 2.5); const was = d.state; cast(w, { core: "force", take: true, rings: 2 }, PLAIN); let up = 0; for (let i = 0; i < 160; i++) { run(w, 0.1); if (!d.gone && d.state !== "away") up = Math.max(up, d.p[1] - w.top(d.p[0], d.p[2])); } return { was, up, now: d.state }; }, ok: (m) => m.was === "away" && m.up > 4 },
  { name: "Space lowered with Life raised, on barren ground", say: "The forest was planted ages ago. It's full grown the moment the tear opens.",
    do: ({ world, cast, run }) => { const go = (o) => { const w = world(); cast(w, o, PLAIN); run(w, 2.5); return w.grown(...PLAIN, 24); }; return { now: go({ core: "bloom", rings: 2 }), ancient: go({ core: "bloom", second: "span", take: false, take2: true, rings: 2 }) }; }, ok: (m) => m.ancient >= 10 && m.ancient > m.now * 3 },
  { name: "Order over a hanging lake", say: "Order holds it in the sky, even after Gravity is back.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); const g = cast(w, { core: "gravity", take: true, rings: 3, hold: true }, LAKE); run(w, 13); cast(w, { core: "silk", take: true, rings: 3, hold: true }, LAKE); run(w, 5); w.let(g); run(w, 9); return { up: w.aloft(8) / all }; }, ok: (m) => m.up > 0.3 },
  { name: "Chaos raised with Stone raised, in one sigil", say: "Stone goes its own way in every piece. Some ground rises and some falls.",
    do: ({ world, cast, run }) => { const w = world(), s = w.snapshot(PLAIN, 22); cast(w, { core: "force", second: "silk", rings: 2 }, PLAIN); run(w, 9); return w.moved(s); }, ok: (m) => m.up > 4 && m.down > 4 },
  { name: "Pressure raised and lowered in the same place", say: "They cancel. Nothing bursts.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 5, PLAIN[1], [0, 0]); cast(w, { core: "rime", take: true, rings: 2, hold: true }, PLAIN); run(w, 3); cast(w, { core: "rime", rings: 2 }, PLAIN); let up = 0; for (let i = 0; i < 80; i++) { run(w, 0.1); up = Math.max(up, d.gone ? 9 : d.p[1] - w.top(d.p[0], d.p[2])); } return { up }; }, ok: (m) => m.up < 1 },
  { name: "The old sea, poured over fresh lava", say: "The lava sets hard, and the water goes up as steam.",
    do: ({ world, cast, run }) => { const go = (sea) => { const w = world(); cast(w, { core: "rime", rings: 2 }, HILL); run(w, 13); if (sea) cast(w, { core: "span", take: true, rings: 2 }, HILL); let steam = 0; for (let i = 0; i < 14; i++) { run(w, 0.5); steam = Math.max(steam, w.steam()); } return [w.lava(), steam]; }, a = go(false), b = go(true); return { dry: a[0], wet: b[0], steam: b[1] }; }, ok: (m) => m.wet < m.dry * 0.6 && m.steam > 100 },
  { name: "A geyser where Gravity is raised", say: "It's too heavy to go far.",
    do: ({ world, cast, run }) => { const go = (g) => { const w = world(); if (g) cast(w, { core: "gravity", rings: 3, hold: true }, LAKE); run(w, 4); cast(w, { core: "rime", rings: 2 }, LAKE); let high = 0; for (let i = 0; i < 70; i++) { run(w, 0.1); high = Math.max(high, w.highest()); } return high; }; return { ordinary: go(false), heavy: go(true) }; }, ok: (m) => m.heavy < m.ordinary * 0.6 },
  { name: "The Warden and Pressure", say: "It refuses the blast. With Gravity lowered as well, it can't refuse both.",
    do: ({ world, cast, run }) => { const go = (...S) => { const w = world(), d = w.add("warden", PLAIN[0] + 4, PLAIN[1], [0, 0]); for (const s of S) cast(w, s, PLAIN); let up = 0; const y = d.p[1]; for (let i = 0; i < 80; i++) { run(w, 0.1); up = Math.max(up, d.gone ? 9 : d.p[1] - y); } return up; }; const p = { core: "rime", rings: 2 }; return { one: go(p), two: go(p, { core: "gravity", take: true, rings: 2 }) }; }, ok: (m) => m.one < 1.6 && m.two > 3 } /* measured from where it stood: the ground is blown out from under it */,
  { name: "Gravity raised, but only in Void's company", say: "Gravity up and Void down in one sigil: heavy things stay put while the hole is open.",
    do: ({ world, cast, run }) => { const go = (o) => { const w = world(), d = w.add("brute", PLAIN[0] + 10, PLAIN[1], [0, 0]); cast(w, { core: "lumen", rings: 2, ...o }, PLAIN); run(w, 9); return d.state; }; return { alone: go({ take: true }), both: go({ take: true, second: "gravity", take2: false }) }; }, ok: (m) => m.alone === "swallowed" && m.both === "well" },
  { name: "Ranks, then a crater under them", say: "Order holds them in place. When it ends, they fall in.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 2, PLAIN[1], [0, 0]); const c = cast(w, { core: "silk", take: true, rings: 2, hold: true }, PLAIN); run(w, 5); const was = d.state, y = d.p[1]; cast(w, { core: "force", take: true, rings: 2 }, PLAIN); run(w, 8); const held = d.p[1] - y; w.let(c); run(w, 8); return { was, held, after: d.gone ? -99 : d.p[1] - y }; }, ok: (m) => m.was === "ranked" && m.held > -2 && m.after < -4 },
];
