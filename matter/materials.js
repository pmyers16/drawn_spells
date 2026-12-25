// materials.js: what things are made of. A material is a row of numbers and nothing else.
// The engine never asks what a material is called. A new one is a new row here.
//
//   heavy    kilograms in a cubic metre
//   pull     how hard it can be pulled apart, in pascals (newtons on a square metre)
//   slide    how hard it can be sheared before it slides apart
//   squeeze  how hard it can be crushed
//   stiff    how fast a blow spreads through it, in pascals. Low, and only what's near feels it. Far softer than
//            the real thing, on purpose: walls that are punched through are more fun than walls that all go at once
//   tough    energy spent opening a square metre of crack, in joules
//   split    how much a sudden squeeze splits it sideways. High is brittle: ice bursts, iron doesn't
//   grip     friction; bounce: how much of a hit it gives back
//   pours    it's a liquid, so none of the numbers about holding together mean anything. syrup: how thick it is
//   carries  how easily heat runs through it; warms: how much heat a kilogram takes to get one degree hotter
//   swells   how many degrees hotter than its neighbour it can be before the swelling cracks them apart. Left out: it gives
//   softens  above this many degrees it starts to lose its strength
//   burns    at: how hot it must be. gives: joules a kilogram. lasts: seconds for a whole block, when it's going well
//   melts    at: how hot. takes: joules to melt a kilogram. into: what it turns into
//   sets     for a liquid: how cold before it goes solid, joules a kilogram it gives off doing so, and what it sets into
//   boils    for a liquid: how hot, joules a kilogram it takes. born: how hot it is when it's made, if not room warmth
//   drinks   how much water it can soak up, as a share of its weight
//   wires    how easily charge runs through it
//   (a liquid holds itself together and grips what it touches only if a law lends it pull or grip)
//   clear    you can see through it. Only the drawing reads this
//   look     colour outside, colour where it has broken, roughness. Only the drawing reads this
export const MATERIALS = {
  stone:  { heavy: 2500, pull: 4.0e5, slide: 7.0e5, squeeze: 9.0e6, stiff: 7.0e6, tough: 4000, split: 0.05,  grip: 0.70, bounce: 0.05, carries: 2.5, warms: 850, swells: 420, drinks: 0.02, wires: 2e-5, melts: { at: 1200, takes: 1.1e6, into: "lava" }, look: { skin: [0.40, 0.375, 0.35], core: [0.62, 0.585, 0.54], rough: 0.92 } },
  mortar: { heavy: 1900, pull: 1.6e5, slide: 1.3e5, squeeze: 3.0e6, stiff: 4.0e6, tough: 800, split: 0.05,   grip: 0.75, bounce: 0.02, carries: 1.0, warms: 900, swells: 500, drinks: 0.08, wires: 4e-5, melts: { at: 1250, takes: 1.1e6, into: "lava" }, look: { skin: [0.52, 0.48, 0.42], core: [0.60, 0.56, 0.50], rough: 0.98 } },
  brick:  { heavy: 1900, pull: 3.0e5, slide: 5.0e5, squeeze: 7.0e6, stiff: 5.0e6, tough: 3000, split: 0.06,  grip: 0.72, bounce: 0.05, carries: 0.8, warms: 850, swells: 700, drinks: 0.1, wires: 2e-5, melts: { at: 1400, takes: 1.1e6, into: "lava" }, look: { skin: [0.45, 0.235, 0.17], core: [0.60, 0.33, 0.24], rough: 0.95 } },
  clay:   { heavy: 1800, pull: 1.8e5, slide: 2.8e5, squeeze: 2.0e6, stiff: 3.0e6, tough: 1200, split: 0.03,  grip: 0.80, bounce: 0.01, carries: 1.2, warms: 900, swells: 900, drinks: 0.15, wires: 2e-3, melts: { at: 1250, takes: 1.1e6, into: "lava" }, look: { skin: [0.50, 0.30, 0.17], core: [0.62, 0.38, 0.22], rough: 1.0 } },
  ice:    { heavy: 920,  pull: 1.5e5, slide: 2.4e5, squeeze: 4.0e6, stiff: 8.0e6, tough: 300, split: 0.9,   grip: 0.10, bounce: 0.05, carries: 2.2, warms: 2100, swells: 160, drinks: 0, wires: 1e-5, melts: { at: 0, takes: 3.34e5, into: "water" }, look: { skin: [0.55, 0.72, 0.80], core: [0.80, 0.90, 0.94], rough: 0.18 } },
  wood:   { heavy: 620,  pull: 1.6e6, slide: 1.2e6, squeeze: 9.0e6, stiff: 5.0e6, tough: 20000, split: 0.02, grip: 0.55, bounce: 0.15, carries: 0.2, warms: 1700, drinks: 0.2, wires: 3e-6, burns: { at: 250, gives: 9e6, lasts: 45 }, look: { skin: [0.30, 0.19, 0.11], core: [0.62, 0.45, 0.27], rough: 0.85 } },
  iron:   { heavy: 7800, pull: 3.0e7, slide: 2.4e7, squeeze: 9.0e7, stiff: 40.0e6, tough: 200000, split: 0, grip: 0.50, bounce: 0.12, carries: 50, warms: 450, drinks: 0, wires: 10, softens: 550, melts: { at: 1500, takes: 2.7e5, into: "molten iron" }, look: { skin: [0.21, 0.215, 0.23], core: [0.42, 0.43, 0.45], rough: 0.42 } },
  glass:  { heavy: 2500, pull: 4.0e5, slide: 6.0e5, squeeze: 2.0e7, stiff: 9.0e6, tough: 60, split: 1.6, grip: 0.35, bounce: 0.08, clear: true, carries: 1.0, warms: 800, swells: 110, drinks: 0, wires: 1e-6, melts: { at: 1000, takes: 5e5, into: "molten glass" }, look: { skin: [0.50, 0.66, 0.64], core: [0.78, 0.92, 0.90], rough: 0.06 } },
  water:  { heavy: 1000, pours: true, syrup: 0.04, carries: 0.6, warms: 4186, wires: 0.05, boils: { at: 100, takes: 7e6 }, sets: { at: 0, gives: 3.34e5, into: "ice" }, look: { skin: [0.16, 0.36, 0.40], core: [0.75, 0.88, 0.90], rough: 0.05 } },
  lava:   { heavy: 2600, pours: true, syrup: 0.3, born: 1300, carries: 1.5, warms: 1000, wires: 2e-3, sets: { at: 950, gives: 1.1e6, into: "stone" }, look: { skin: [0.10, 0.05, 0.04], core: [1.0, 0.35, 0.06], rough: 0.8 } },
  "molten iron":  { heavy: 7000, pours: true, syrup: 0.05, born: 1650, carries: 30, warms: 800, wires: 7, sets: { at: 1500, gives: 2.7e5, into: "iron" }, look: { skin: [0.12, 0.07, 0.05], core: [1.0, 0.55, 0.16], rough: 0.5 } },
  "molten glass": { heavy: 2400, pours: true, syrup: 0.45, born: 1250, carries: 1.5, warms: 1200, wires: 1e-2, sets: { at: 1000, gives: 5e5, into: "glass" }, look: { skin: [0.10, 0.06, 0.04], core: [1.0, 0.45, 0.10], rough: 0.3 } },
};

// Lending. A law may lend one stuff the numbers of another: { grip: "ice" } makes a place slippery, { melts: { at: 500 } }
// gives it a melting point of its own. Lending a number the lender doesn't have takes it away: wood that burns like ice
// doesn't burn. What a stuff turns into stays its own if it has one, so ice that melts like stone still melts to water.
const rows = new WeakMap();
export function lent(base, lend) {
  if (!lend) return base; let by = rows.get(base); if (!by) rows.set(base, (by = new WeakMap())); let r = by.get(lend); if (r) return r; r = { ...base };
  for (const [k, v] of Object.entries(lend)) { const q = typeof v === "string" ? MATERIALS[v][k] : v; if (q === undefined || q === null) delete r[k]; else if (typeof q === "object") r[k] = { ...base[k], ...q, ...(base[k]?.into ? { into: base[k].into } : {}) }; else r[k] = q; }
  if (lend.burns) for (const k of ["melts", "boils"]) if (!(k in lend)) delete r[k]; // it burns, rather than melting or boiling away first
  by.set(lend, r); return r;
}
/** Numbers that only make sense together, so a spell can lend them by one name */
export const TRAITS = { weight: ["heavy"], strength: ["pull", "slide", "squeeze", "tough", "split", "stiff"], grip: ["grip", "bounce"], burning: ["burns"], melting: ["melts", "sets"], heat: ["carries", "warms", "swells", "softens"], charge: ["wires"], thirst: ["drinks"], looks: ["look", "clear"] };
/** the lending that gives a trait the way `of` has it. A solid and the liquid it melts into count as one stuff */
export function trait(name, of) {
  const M = MATERIALS[of], other = MATERIALS[(M.melts || M.sets)?.into], out = {}; for (const k of TRAITS[name]) out[k] = M[k] ?? other?.[k] ?? null; return out;
}
