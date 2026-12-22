// fresh.js — a second set of glyphs, written after tuning stopped and run once (node tests/fresh.js).
import { read } from "../reader.js"; import * as D from "../drawings.js"; const { line: L, arc: A, curve: C, RUNE: R } = D, ring = (g) => [...D.vessel(), ...D.heart(g)];
const S = [
  ["a fishbone", ["grow", "weave", "echo"], [L([[0, -0.9], [0, 0.9]]), ...[-0.5, 0, 0.5].map((y) => L([[-0.5, y + 0.3], [0, y], [0.5, y + 0.3]]))]],
  ["a keyhole: circle on a wedge", ["hollow", "weigh"], [A(0, 0.4, 0.4), L([[-0.15, 0.03], [-0.4, -0.8], [0.4, -0.8], [0.15, 0.03]])]],
  ["a snake", ["flow"], [C((u) => [-0.9 + 1.8 * u, 0.35 * Math.sin(u * 15)], 140)]],
  ["a hexagon", ["weigh"], [L(Array.from({ length: 7 }, (_, i) => [0.9 * Math.cos(i * Math.PI / 3), 0.9 * Math.sin(i * Math.PI / 3)]))]],
  ["a ladder", ["echo", "weave", "grow"], [L([[-0.35, -0.9], [-0.35, 0.9]]), L([[0.35, -0.9], [0.35, 0.9]]), ...[-0.6, -0.2, 0.2, 0.6].map((y) => L([[-0.35, y], [0.35, y]]))]],
  ["five dots", ["shine"], [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map((p) => D.dot(...p))],
  ["a snail: spiral with a foot", ["coil"], [D.spiral(0, 0.2, 0.06, 0.6, 2.2), L([[-0.9, -0.55], [0.9, -0.55]])]],
  ["a lightning bolt", ["leap"], [L([[0.3, 0.9], [-0.3, 0.1], [0.25, 0.1], [-0.3, -0.9]])]],
  ["a chain of four rings", ["join"], [-0.75, -0.25, 0.25, 0.75].map((x) => A(x, 0, 0.2))],
  ["an eight-armed asterisk", ["order"], [0, 45, 90, 135].map((d) => { const a = d * Math.PI / 180; return L([[-0.9 * Math.cos(a), -0.9 * Math.sin(a)], [0.9 * Math.cos(a), 0.9 * Math.sin(a)]]); })],
  ["a teardrop", ["hollow", "pierce"], [C((u) => { const a = u * 2 * Math.PI; return [0.55 * Math.sin(a) * Math.sin(a / 2) ** 1.6, 0.85 * Math.cos(a)]; })]],
  ["a trident", ["grow", "pierce"], [L([[0, -0.9], [0, 0.9]]), L([[-0.5, 0.8], [-0.5, 0], [0.5, 0], [0.5, 0.8]])]],
];
let n = 0; for (const [name, ok, g] of S) { const r = read(ring(g)), y = ok.includes(r.body); n += y; console.log(`${y ? "  yes" : "✗ NO "}  ${name}: ${r.body} of ${r.of}, ${r.moves}   (expected ${ok.join(" or ")})`); } console.log(`${n} of ${S.length}`);
