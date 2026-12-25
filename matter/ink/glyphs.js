// glyphs.js — the cores and marks as your doc draws them, for the page to show and the tests to cast.
import * as D from "./drawings.js"; import { PRINTED as R } from "./spell.js";
const seg = (a, b) => D.line([a, b]), put = (s, k, x = 0, y = 0, rot = 0) => D.transform(s, { s: k, dx: x, dy: y, rot }), clock = (deg, r) => [r * Math.sin((deg * Math.PI) / 180), r * Math.cos((deg * Math.PI) / 180)];
// a thread that loops over itself: down one side, round, and out the other
const KNOT = (c = 0.75, e = 1.27) => D.curve((u) => { const t = (2 * u - 1) * e; return [t * (t * t - 1) * c * 0.62, (1 - t * t) * 0.62 - 0.12]; }, 90);
export const GLYPH = { // about one unit tall
  force: () => [D.line([0, 120, 240, 360].map((a) => clock(a, 0.5)))], ember: () => [[-0.3, 0.5, -0.5], [0, 0.95, -0.5], [0.3, 0.5, -0.5]].map(([x, h, y]) => D.curve((u) => [x + 0.055 * Math.sin(u * 2 * Math.PI) * (h > 0.6 ? 1.3 : 1), y + h * u], 40)),
  rime: () => [0, 60, 120].map((a) => seg(clock(a, 0.5), clock(a + 180, 0.5))), gale: () => [0.17, -0.17].map((y) => D.curve((u) => [-0.5 + u, y + 0.11 * Math.sin(u * 4 * Math.PI)], 90)), volt: () => [D.line([[0.14, 0.5], [-0.26, -0.04], [0.26, 0.07], [-0.14, -0.5]])], lumen: () => [D.arc(0, 0, 0.42), D.dot(0, 0)],
  bloom: () => [seg([0, -0.5], [0, 0.5]), D.curve((u) => { const x = -0.34 + 0.68 * u; return [x, -0.05 + 4.2 * x * x]; }, 40)], span: () => [D.arc(-0.33, 0, 0.17), seg([-0.16, 0], [0.16, 0]), D.arc(0.33, 0, 0.17)],
silk: () => [KNOT()], gravity: () => [D.spiral(0, 0, 0.5, 0.05, -2.6, 90)],
};
const rim = (mark, deg, lift, s) => { const p = clock(deg, R + lift); return D.transform(mark, { s, rot: -deg, dx: p[0], dy: p[1] }); };
export const MARK = {
  arrow: (deg = 0) => rim([seg([0, -1], [0, 1]), D.line([[-0.55, 0.35], [0, 1], [0.55, 0.35]])], deg, 0.17, 0.13), line: (deg = 0) => rim([seg([0, -1], [0, 1])], deg, 0.21, 0.18), inward: (deg = 60) => rim([seg([0, -1], [0, 1]), D.line([[-0.55, -0.35], [0, -1], [0.55, -0.35]])], deg, 0.15, 0.11),
  square: () => [D.line([[-0.4, -0.4], [-0.4, 0.4], [0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]])], tick: (deg = 40) => rim([seg([0, -1], [0, 1])], deg, 0.08, 0.055), bead: (deg = 140) => rim([D.dot(0, 0)], deg, 0.1, 1), bar: (deg = 180) => rim([seg([-1, 0], [1, 0])], deg, 0.09, 0.13), coil: (deg = 220) => rim([D.spiral(0, 0, 1, 0.1, 1.9, 0)], deg, 0.14, 0.085), loop: (deg = 315) => rim([D.arc(0, 0, 1)], deg, 0.02, 0.085), sill: () => [seg([-0.6, -0.75], [0.6, -0.75])], rings: () => [D.arc(0, 0, R), D.arc(0, 0, R - 0.08)], gap: () => [D.arc(0, 0, R, 40, 300)], then: (_, x = 0, y = 0) => [seg([x, y - 0.15], [x, y + 0.15])],
};
export const ring = (r = R) => D.arc(0, 0, r);
// page("silk", "arrow", ["tick", 40]) — a core (or [core, size, x, y]) and marks
const printedBy = (L) => { for (const s of L) s.made = true; return L; }; // the tome's own hand: true, but never a masterwork
export { printedBy };
export const page = (...parts) => { const box = parts.includes("square"); return printedBy(parts.flatMap((p) => { const [k, ...a] = Array.isArray(p) ? p : [p]; return GLYPH[k] ? put(GLYPH[k](), (a[0] ?? 0.5) * (box ? 0.8 : 1), a[1] ?? 0, a[2] ?? 0) : MARK[k](...a); })); };
