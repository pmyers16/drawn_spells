// glyphs.js — example marks, drawn with drawings.js. The page shows them to trace, the tests cast them.
import * as D from "./drawings.js";
const seg = (a, b) => D.line([a, b]), poly = (pts) => D.line([...pts, pts[0]]), put = (s, k, x, y) => D.transform(s, { s: k, dx: x, dy: y }), star = (n, r, q = 0) => Array.from({ length: n }, (_, i) => { const a = (Math.PI * i) / n + q; return seg([-r * Math.cos(a), -r * Math.sin(a)], [r * Math.cos(a), r * Math.sin(a)]); });
const ngon = (n, r, q = 0) => poly(Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n + q; return [r * Math.cos(a), r * Math.sin(a)]; }));
export const RING = 0.66, ring = (r = RING) => D.arc(0, 0, r);
export const MARK = { // all about one unit across, centred on nothing
  rock: () => [poly([[-0.05, 0.5], [0.45, 0.16], [0.32, -0.42], [-0.32, -0.45], [-0.5, 0.08]])],
  fire: () => [D.line([[-0.5, -0.3], [-0.3, 0.28], [-0.12, -0.22], [0.05, 0.5], [0.2, -0.22], [0.34, 0.24], [0.5, -0.3]])],
  water: () => [D.curve((u) => [-0.5 + u, 0.14 * Math.sin(u * 20)], 110)],
  well: () => [D.spiral(0, 0, 0.5, 0.04, -2.8, 90)], burst: () => [D.spiral(0, 0, 0.04, 0.5, 2.8, 90)],
  silk: () => [...star(3, 0.52, 0.25), ngon(6, 0.24, 0.25), ngon(6, 0.42, 0.25)], net: () => [-0.33, 0, 0.33].flatMap((v) => [seg([v, -0.5], [v, 0.5]), seg([-0.5, v], [0.5, v])]),
  vine: () => [seg([-0.17, -0.55], [-0.17, 0.55]), seg([0.17, -0.55], [0.17, 0.55]), ...[-0.4, -0.13, 0.13, 0.4].map((y) => seg([-0.17, y], [0.17, y]))], tree: () => [seg([0, -0.55], [0, 0.5]), D.line([[0, -0.1], [0.35, 0.3]]), D.line([[0, 0.05], [-0.33, 0.42]])],
  pit: () => [ngon(7, 0.52, 0.2), ngon(7, 0.34, 0.2), ngon(7, 0.17, 0.2)],
  gate: () => [D.arc(-0.29, 0, 0.23), D.arc(0.29, 0, 0.23)], thread: () => [seg([-0.5, -0.2], [0.5, 0.25])], dot: () => [D.dot(0, 0)],
};
// a page: a ring and marks in it, [name, size, x, y] in ring radii
export const page = (...m) => [ring(), ...m.flatMap(([k, s = 1, x = 0, y = 0]) => put(MARK[k](), s * RING, x * RING, y * RING))];
export const GUIDE = { rock: "Closed line", fire: "Peaks", water: "Waves", well: "Spiral", silk: "Crossing lines", vine: "Branching lines", pit: "Nested outlines", gate: "Side by side" };
