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
//           Written before Stone and Space were rebuilt. Run once, after the engine is frozen.
//
// say     what a player who knows the four laws should be able to say beforehand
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
  { name: "Space raised over the lake", say: "The water parts, and comes back when it ends.",
    do: ({ world, cast, run }) => { const w = world(), a = w.pool(...LAKE, 12), all = w.water(); cast(w, { core: "span", rings: 2 }, LAKE); run(w, 7); const mid = w.pool(...LAKE, 12) / a; run(w, 30); return { mid, back: w.pool(...LAKE, 12) / a, kept: w.water() / all }; }, ok: (m) => m.mid < 0.05 && m.back > 0.8 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Space raised round a walker", say: "It's driven out to the edge.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 5, PLAIN[1], [0, 0]); cast(w, { core: "span", rings: 2 }, PLAIN); run(w, 6); return { out: dist(d.p, ...PLAIN) }; }, ok: (m) => m.out > 20 },
  { name: "Space torn over the lake", say: "A hole swallows the water, and throws it all back out when it closes.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "span", take: true, rings: 3 }, LAKE); run(w, 18); const inside = w.inside() / all; run(w, 25); return { inside, left: w.inside(), kept: w.water() / all, lake: w.pool(...LAKE, 60) / all }; }, ok: (m) => m.inside > 0.2 && m.left === 0 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Space torn over a walker", say: "It goes in, and comes back out with a fall.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 6, PLAIN[1], [0, 0]); cast(w, { core: "span", take: true, rings: 2 }, PLAIN); run(w, 8); const was = d.state; run(w, 12); return { was, now: d.state }; }, ok: (m) => m.was === "swallowed" && m.now !== "swallowed" },
  { name: "Outside the edge", say: "Nothing changes past the edge of a law.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 14, PLAIN[1], [0, 0]); cast(w, { core: "gravity", take: true }, PLAIN); run(w, 4); return { rose: d.p[1] - w.top(d.p[0], d.p[2]) }; }, ok: (m) => m.rose < 0.05 },
  { name: "No dice", say: "The same shaky sigil, cast twice in the same place, does exactly the same.",
    do: ({ world, cast, run }) => { const one = () => { const w = world(); cast(w, { core: "gravity", take: true, rings: 2, shake: 0.03 }, LAKE); run(w, 8); return w.fingerprint(); }; return { a: one(), b: one() }; }, ok: (m) => m.a === m.b },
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
    do: ({ world, cast, run }) => { const w = world(), a = w.pool(...LAKE, 34), b = w.pool(...PLAIN, 30); cast(w, { core: "span", take: true, rings: 3, hold: true }, LAKE); run(w, 2); cast(w, { core: "span", take: true, rings: 2, hold: true }, PLAIN); run(w, 25); return { lake: w.pool(...LAKE, 34) / a, plain: w.pool(...PLAIN, 30) - b }; }, ok: (m) => m.lake < 0.75 && m.plain > 300 },
  { name: "A hole where Gravity is raised", say: "Everything is too heavy for it. The lake stays.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "gravity", rings: 3, hold: true }, LAKE); run(w, 4); cast(w, { core: "span", take: true, rings: 2 }, LAKE); run(w, 9); const heavy = w.inside() / all, v = world(); cast(v, { core: "span", take: true, rings: 2 }, LAKE); run(v, 9); return { heavy, ordinary: v.inside() / all }; }, ok: (m) => m.heavy < 0.01 && m.ordinary > 0.02 },
  { name: "Space raised along a line across the lake", say: "A dry road through the water.",
    do: ({ world, cast, run }) => { const w = world(), road = () => { let v = 0; for (let k = 0.68; k < 1; k += 0.04) v += w.depth(-4 + (LAKE[0] + 4) * k, 88 + (LAKE[1] - 88) * k); return v / 8; }, a = road(); cast(w, { core: "span", rings: 2, form: "lance" }, LAKE); run(w, 7); return { before: a, during: road() }; }, ok: (m) => m.before > 1 && m.during < 0.15 },
  { name: "Rooted walkers and a hole", say: "Roots hold. The ones that aren't rooted go in.",
    do: ({ world, cast, run }) => { const go = (rooted) => { const w = world(), d = w.add("walker", PLAIN[0] + 4, PLAIN[1], [0, 0]); if (rooted) { cast(w, { core: "bloom", rings: 1, hold: true }, PLAIN); run(w, 5); } cast(w, { core: "span", take: true, rings: 1 }, PLAIN); run(w, 5); return d.state; }; return { rooted: go(true), loose: go(false) }; }, ok: (m) => m.rooted === "rooted" && m.loose === "swallowed" },
  { name: "The hanging lake, and Space raised in the middle of it", say: "The lake in the sky opens up like the one on the ground did.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "gravity", take: true, rings: 3, hold: true }, LAKE); run(w, 14); const a = w.over(...LAKE, 10); cast(w, { core: "span", rings: 3 }, LAKE); run(w, 7); return { before: a, during: w.over(...LAKE, 10) }; }, ok: (m) => m.before > 100 && m.during < m.before * 0.25 },
  { name: "The Warden and a hole", say: "It can refuse the hole alone. Loosen Stone as well and it goes in, or comes apart.",
    do: ({ world, cast, run }) => { const go = (...S) => { const w = world(), d = w.add("warden", PLAIN[0], PLAIN[1], [0, 0]); for (const s of S) cast(w, s, PLAIN); run(w, 8); return d.state; }; const h = { core: "span", take: true, rings: 2 }; return { one: go(h), two: go(h, { core: "force", take: true, rings: 2 }) }; }, ok: (m) => m.one === "well" && ["swallowed", "apart", "broken"].includes(m.two) },
];
