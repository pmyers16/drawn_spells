// predictions.js — what each spell should do, written before the engine that does it.
//
// Every sigil here goes the whole way: a plan is drawn as lines, the lines are read by the same
// reader that reads a hand, and the reading is cast. Every check measures the valley afterwards.
// None of them asks the engine what it thinks it did.
//
//   Set A   one law at a time, and the marks. The engine may be tuned against these.
//   Set B   things nobody writes a rule for: two laws meeting, or one law meeting something odd.
//           Run once, after the engine is frozen. Whatever comes out is written down.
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
  { name: "Stone raised over the lake", say: "The water sets hard. Something heavy can stand on it.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "force", rings: 2 }, LAKE); run(w, 3); const y = w.surface(...LAKE), d = w.add("brute", ...LAKE); run(w, 3); return { under: y - d.p[1], speed: w.flow(...LAKE, 10) }; }, ok: (m) => m.under < 0.3 && m.speed < 0.02 },
  { name: "Stone lowered under the hill", say: "Bedrock flows, and the hill slumps. No land is lost.",
    do: ({ world, cast, run }) => { const w = world(), y = w.top(...HILL), v = w.land(); cast(w, { core: "force", take: true, rings: 3 }, HILL); run(w, 22); return { left: w.top(...HILL) / y, kept: w.land() / v }; }, ok: (m) => m.left < 0.72 && Math.abs(m.kept - 1) < 0.01 },
  { name: "Life raised on barren ground", say: "It turns to forest, and stays one.",
    do: ({ world, cast, run }) => { const w = world(), g = w.green(...PLAIN, 20); cast(w, { core: "bloom", rings: 2 }, PLAIN); run(w, 45); return { before: g, after: w.green(...PLAIN, 20), trees: w.grown(...PLAIN, 28) }; }, ok: (m) => m.after > m.before + 0.5 && m.trees >= 12 },
  { name: "Life lowered on a forest", say: "It turns to dust.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "bloom", rings: 2 }, PLAIN); run(w, 20); const n = w.grown(...PLAIN, 20); cast(w, { core: "bloom", take: true, rings: 2 }, PLAIN); run(w, 20); return { before: n, after: w.grown(...PLAIN, 20) }; }, ok: (m) => m.before >= 8 && m.after <= m.before * 0.1 },
  { name: "Space raised round a walker", say: "A step becomes a mile. It walks and gets nowhere.",
    do: ({ world, cast, run }) => { const w = world(), free = w.add("walker", -40, 40, [1, 0]), d = w.add("walker", PLAIN[0], PLAIN[1], [1, 0]); cast(w, { core: "span", rings: 2 }, PLAIN); run(w, 2.5); const x = d.p[0], f = free.p[0]; run(w, 4); return { share: Math.abs(d.p[0] - x) / Math.abs(free.p[0] - f) }; }, ok: (m) => m.share < 0.25 },
  { name: "Space lowered: a tear", say: "What goes in at the first place falls out at the second.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0], PLAIN[1], [0, 0]); cast(w, { core: "span", take: true }, PLAIN, [-50, 30]); run(w, 4); return { from: dist(d.p, -50, 30) }; }, ok: (m) => m.from < 6 },
  { name: "Outside the edge", say: "Nothing changes past the edge of a law.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("walker", PLAIN[0] + 14, PLAIN[1], [0, 0]); cast(w, { core: "gravity", take: true }, PLAIN); run(w, 4); return { rose: d.p[1] - w.top(d.p[0], d.p[2]) }; }, ok: (m) => m.rose < 0.05 },
  { name: "No dice", say: "The same shaky sigil, cast twice in the same place, does exactly the same.",
    do: ({ world, cast, run }) => { const one = () => { const w = world(); cast(w, { core: "gravity", take: true, rings: 2, shake: 0.03 }, LAKE); run(w, 8); return w.fingerprint(); }; return { a: one(), b: one() }; }, ok: (m) => m.a === m.b },
];

export const B = [
  { name: "The lake rises, then Stone is raised", say: "The water sets hard where it hangs. It doesn't come down while Stone holds, even after Gravity is back.",
    do: ({ world, cast, run }) => { const w = world(), all = w.water(); cast(w, { core: "gravity", take: true, rings: 3 }, LAKE); run(w, 12); cast(w, { core: "force", rings: 3, hold: true }, LAKE); run(w, 26); const up = w.aloft(8) / all, y = w.aloftHeight(); run(w, 3); return { up, drop: y - w.aloftHeight() }; }, ok: (m) => m.up > 0.3 && Math.abs(m.drop) < 0.1 },
  { name: "Loose land rises, and Stone returns first", say: "The land sets where it is. Islands stay in the sky after everything ends.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "force", take: true, rings: 2 }, HILL); run(w, 3); cast(w, { core: "gravity", take: true, rings: 2, curl: true }, HILL); run(w, 60); return { islands: w.islands(6) }; }, ok: (m) => m.islands > 200 },
  { name: "Loose land rises, and Gravity returns first", say: "It rains back down. Nothing is left up there.",
    do: ({ world, cast, run }) => { const w = world(), v = w.land(); cast(w, { core: "gravity", take: true, rings: 2 }, HILL); run(w, 0.5); cast(w, { core: "force", take: true, rings: 2, curl: true }, HILL); run(w, 60); return { islands: w.islands(6), kept: w.land() / v }; }, ok: (m) => m.islands < 20 && Math.abs(m.kept - 1) < 0.02 },
  { name: "Leaning Gravity, with Life", say: "The forest grows sideways, and keeps its lean after.",
    do: ({ world, cast, run }) => { const w = world(); cast(w, { core: "gravity", lean: 1, rings: 2, second: "bloom" }, PLAIN); run(w, 40); return { lean: w.treeLean(...PLAIN, 24), n: w.grown(...PLAIN, 24) }; }, ok: (m) => m.n >= 8 && m.lean > 25 },
  { name: "A forest, then the land under it rises", say: "The trees go up with the islands.",
    do: ({ world, cast, run }) => { const w = world(), at = [44, 0]; cast(w, { core: "bloom", rings: 2 }, at); run(w, 24); cast(w, { core: "gravity", second: "force", take: true, rings: 2 }, at); run(w, 8); return { aboard: w.treesAloft(6) }; }, ok: (m) => m.aboard >= 5 },
  { name: "A tear in the lake bed, over the plain", say: "The lake pours out of the sky onto the plain.",
    do: ({ world, cast, run }) => { const w = world(), a = w.pool(...LAKE, 34), b = w.pool(...PLAIN, 24); cast(w, { core: "span", take: true, rings: 3, hold: true }, LAKE, PLAIN); run(w, 25); return { lake: w.pool(...LAKE, 34) / a, plain: w.pool(...PLAIN, 24) - b }; }, ok: (m) => m.lake < 0.75 && m.plain > 100 },
  { name: "Gravity raised under a flyer", say: "It can't stay up.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("flyer", ...PLAIN), y = d.p[1]; cast(w, { core: "gravity", rings: 2 }, PLAIN); run(w, 5); return { was: y - w.top(d.p[0], d.p[2]), now: d.p[1] - w.top(d.p[0], d.p[2]) }; }, ok: (m) => m.was > 5 && m.now < 1.5 },
  { name: "Stone lowered under a brute, then it ends", say: "It sinks, and the ground closes on it.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("brute", PLAIN[0], PLAIN[1], [0, 0]); w.firm(d); cast(w, { core: "force", take: true }, PLAIN); run(w, 14); const p = [...d.p]; run(w, 3); return { depth: w.top(d.p[0], d.p[2]) - d.p[1], moved: Math.hypot(d.p[0] - p[0], d.p[1] - p[1], d.p[2] - p[2]) }; }, ok: (m) => m.depth > 1.2 && m.moved < 0.05 },
  { name: "A tear under a brute", say: "The fall breaks it.",
    do: ({ world, cast, run }) => { const w = world(), d = w.add("brute", PLAIN[0], PLAIN[1], [0, 0]); cast(w, { core: "span", take: true, rings: 2 }, PLAIN, [-50, 30]); run(w, 8); return { broken: d.state === "broken", y: d.p[1] }; }, ok: (m) => m.broken },
  { name: "Gravity lowered twice in one place", say: "One lifts loose earth. Two together tear up bedrock.",
    do: ({ world, cast, run }) => { const rise = (n) => { const w = world(), v = w.bed(...HILL, 20); for (let i = 0; i < n; i++) cast(w, { core: "gravity", take: true, rings: 2 }, HILL); run(w, 8); return v - w.bed(...HILL, 20); }; return { one: rise(1), two: rise(2) }; }, ok: (m) => m.one < 5 && m.two > 150 },
  { name: "One law against the Warden, then two", say: "It can refuse one law, not two.",
    do: ({ world, cast, run }) => { const up = (...S) => { const w = world(), d = w.add("warden", PLAIN[0], PLAIN[1], [0, 0]); for (const s of S) cast(w, s, PLAIN); run(w, 5); return d.p[1] - w.top(d.p[0], d.p[2]); }; const g = { core: "gravity", take: true, rings: 2 }, f = { core: "force", rings: 2 }, s = { core: "force", take: true, rings: 2 }; return { one: up(g), two: up(g, s), plain: up(f) }; }, ok: (m) => m.one < 0.3 && m.two > 2 },
  { name: "Falling through stretched space", say: "It takes far longer to land.",
    do: ({ world, cast, run }) => { const fall = (stretch) => { const w = world(); if (stretch) { cast(w, { core: "span", rings: 2, hold: true }, PLAIN); run(w, 3); } const d = w.add("walker", PLAIN[0], PLAIN[1], [0, 0]); d.p[1] += 12; let t = 0; while (t < 30 && d.p[1] - w.top(d.p[0], d.p[2]) > 0.2) { run(w, 0.1); t += 0.1; } return t; }; return { free: fall(false), far: fall(true) }; }, ok: (m) => m.far > 3 * m.free },
  { name: "Loose land under leaning Gravity", say: "The land slides the way it leans, and piles up on that side.",
    do: ({ world, cast, run }) => { const w = world(), side = () => { let r = 0, l = 0; for (let x = 4; x < 26; x += 2) for (let z = -16; z <= 16; z += 4) { r += w.top(PLAIN[0] + x, PLAIN[1] + z); l += w.top(PLAIN[0] - x, PLAIN[1] + z); } return (r - l) / 99; }, a = side(); cast(w, { core: "force", take: true, rings: 2, curl: true }, PLAIN); cast(w, { core: "gravity", lean: 1, rings: 2, curl: true }, PLAIN); run(w, 20); return { tipped: side() - a }; }, ok: (m) => m.tipped > 0.5 },
  { name: "A tear where Gravity is lowered", say: "Nothing drains: up is up, so the water goes to the sky instead of through the tear.",
    do: ({ world, cast, run }) => { const w = world(), b = w.pool(...PLAIN, 24); cast(w, { core: "gravity", take: true, rings: 3, hold: true }, LAKE); run(w, 4); cast(w, { core: "span", take: true, rings: 2, hold: true }, LAKE, PLAIN); run(w, 10); return { plain: w.pool(...PLAIN, 24) - b, up: w.aloft(8) }; }, ok: (m) => m.plain < 40 && m.up > 1000 },
];
