// expectations.js — what a sigil should be read as. Written and committed before reader.js.
//
// KNOWN: the seven cores of docs/SIGIL_SYSTEM.md §6 must keep their meanings, reached by general
// rules about shape and not by matching the glyph.
// UNSEEN: glyphs that are in no document. `body` and `of` list what a person could reasonably
// expect to lead; `in` is a habit that must be among the top three.
import * as D from "../drawings.js";
const L = D.line, A = D.arc, C = D.curve;
const inRing = (g, o) => [...D.vessel(o), ...D.heart(g)];
export const KNOWN = { ember: "leap", rime: "order", force: "weigh", gale: "flow", lumen: "shine", bloom: "grow", span: "join" };
export const RUNES = ["leap", "order", "weigh", "flow", "shine", "grow", "join", "coil", "weave", "echo", "hollow", "pierce"];

export const UNSEEN = [
  { name: "a bare tree with four twigs", body: ["grow"], draw: () => inRing([L([[0, -0.9], [0, 0.8]]), L([[0, -0.2], [-0.5, 0.3]]), L([[0, 0.1], [0.5, 0.6]]), L([[0, 0.4], [-0.35, 0.8]])]) },
  { name: "a square with a cross in it", body: ["weigh", "order"], in: ["weigh", "order"], draw: () => inRing([L([[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7]]), L([[-0.4, 0], [0.4, 0]]), L([[0, -0.4], [0, 0.4]])]) },
  { name: "three circles in a triangle", body: ["join"], draw: () => inRing([A(0, 0.55, 0.3), A(-0.5, -0.35, 0.3), A(0.5, -0.35, 0.3)]) },
  { name: "a sun with seven rays", body: ["shine"], draw: () => inRing([A(0, 0, 0.35), ...Array.from({ length: 7 }, (_, i) => { const a = (i * 2 * Math.PI) / 7; return L([[0.5 * Math.cos(a), 0.5 * Math.sin(a)], [0.92 * Math.cos(a), 0.92 * Math.sin(a)]]); })]) },
  { name: "a big spiral beside a small star of lines", body: ["coil"], in: ["order"], draw: () => inRing([...D.at(D.RUNE.coil(), -0.2, 0, 0.75), ...D.at(D.RUNE.order(), 0.72, 0.4, 0.28)]) },
  { name: "a big star of lines beside a small spiral", body: ["order"], in: ["coil"], draw: () => inRing([...D.at(D.RUNE.order(), -0.2, 0, 0.75), ...D.at(D.RUNE.coil(), 0.72, 0.4, 0.28)]) },
  { name: "a jagged crown over an egg", in: ["leap", "hollow"], draw: () => inRing([...D.at(D.RUNE.leap(), 0, 0.55, 0.6), ...D.at(D.RUNE.hollow(), 0, -0.4, 0.5)]) },
  { name: "nested triangles", body: ["weigh"], draw: () => inRing([...D.RUNE.weigh(), ...D.at(D.RUNE.weigh(), 0, 0, 0.5)]) },
  { name: "nested circles", body: ["shine", "hollow"], draw: () => inRing([A(0, 0, 0.9), A(0, 0, 0.6), A(0, 0, 0.3)]) },
  { name: "a harp: five strings and a bow", body: ["echo"], draw: () => inRing([...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => L([[x, 0.6 - 0.25 * Math.abs(x)], [x, -0.6]])), C((u) => [-0.8 + 1.6 * u, 0.75 + 0.2 * Math.sin(Math.PI * u)])]) },
  { name: "a tangled knot", body: ["weave"], draw: () => inRing([C((u) => { const a = u * 2 * Math.PI; return [0.8 * Math.sin(3 * a + 0.5), 0.8 * Math.sin(4 * a)]; }, 260)]) },
  { name: "a river: one long meander", body: ["flow"], draw: () => inRing([C((u) => [0.4 * Math.sin(u * 14), 0.9 - 1.8 * u], 140)]) },
  { name: "a dagger", body: ["pierce"], draw: () => inRing([L([[0, 0.95], [-0.12, -0.25], [0.12, -0.25], [0, 0.95]]), L([[0, -0.25], [0, -0.8]])]) },
];
export const DELIVERY = [
  { name: "barb at two o'clock", form: "throw", deg: 60, draw: () => [...inRing(D.RUNE.order()), ...D.barb(60)] },
  { name: "lance at the top", form: "beam", deg: 0, draw: () => [...inRing(D.RUNE.shine()), ...D.lance(0)] },
  { name: "square vessel", form: "ward", posts: 4, draw: () => inRing(D.RUNE.grow(), { sides: 4 }) },
  { name: "six-sided vessel", form: "ward", posts: 6, draw: () => inRing(D.RUNE.weigh(), { sides: 6 }) },
  { name: "a wide gap to the right", form: "cone", deg: 90, draw: () => inRing(D.RUNE.flow(), { gap: 80, gapAt: 90 }) },
  { name: "a plain ring", form: "burst", draw: () => inRing(D.RUNE.leap()) },
  { name: "barb with two spokes", form: "throw", count: 3, draw: () => [...inRing(D.RUNE.leap()), ...D.barb(0), ...D.spoke(32), ...D.spoke(-32)] },
  { name: "counter-clockwise ring", form: "burst", inward: true, draw: () => inRing(D.RUNE.shine(), { ccw: true }) },
  { name: "double ring", form: "burst", tiers: 2, draw: () => inRing(D.heart(D.RUNE.grow(), 0.9), { tiers: 2 }) },
  { name: "three beads", form: "burst", echoes: 3, draw: () => [...inRing(D.RUNE.coil()), ...D.bead(165), ...D.bead(180), ...D.bead(195)] },
  { name: "a sill with two ticks", form: "burst", waits: 2, draw: () => [...inRing(D.RUNE.pierce()), ...D.sill(2)] },
];
// Variety, over 400 invented sigils: the failure of the last version was sameness.
export const VARIETY = { bodies: 12, maxShare: 0.2, substances: 12, maxSubstance: 0.2, distinct: 0.45 };
