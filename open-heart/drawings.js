// drawings.js — pen strokes: the twelve runes, whole sigils, and sigils nobody planned.
//
// A drawing is a list of strokes; a stroke is a list of {x, y, p, t}: position (the pad runs
// from -1 to 1, y is up), pressure 0..1 and time in ms. Nothing here says what a drawing means.

const TAU = Math.PI * 2;
let clock = 0;

// Ink a path of [x, y] points. speed is pad-units per second.
export function ink(pts, { p = 0.5, speed = 1.6, gap = 140 } = {}) {
  let t = (clock += gap);
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    if (i) t += (1000 * Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])) / speed;
    out.push({ x: pts[i][0], y: pts[i][1], p, t });
  }
  clock = t;
  return out;
}
export function line(pts, o = {}) { // straight segments through the points
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.025));
    for (let k = i ? 1 : 0; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return ink(out, o);
}
export function curve(fn, n = 90, o = {}) { // parametric, u in 0..1
  return ink(Array.from({ length: n + 1 }, (_, i) => fn(i / n)), o);
}
// Angles are degrees, counter-clockwise from the right. sweep > 0 is counter-clockwise.
export function arc(cx, cy, r, from = 90, sweep = -360, o = {}) {
  return curve((u) => { const a = ((from + sweep * u) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }, 90, o);
}
export function spiral(cx, cy, r0, r1, turns, from = 0, o = {}) { // turns > 0: counter-clockwise
  return curve((u) => { const a = (from * Math.PI) / 180 + turns * TAU * u, r = r0 + (r1 - r0) * u; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }, 160, o);
}
export const dot = (x, y, o = {}) => arc(x, y, 0.012, 0, 360, { p: 0.8, ...o });
export const arrow = (a, b, h = 0.28) => {
  const th = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const barb = (d) => [b[0] + h * Math.cos(th + Math.PI + d), b[1] + h * Math.sin(th + Math.PI + d)];
  return [line([a, b]), line([barb(0.6), b, barb(-0.6)])];
};

// Whole-drawing transforms, for the relation tests and for "say it again, bigger".
export function transform(strokes, { s = 1, rot = 0, mirror = false, dx = 0, dy = 0 } = {}) {
  const c = Math.cos((rot * Math.PI) / 180), n = Math.sin((rot * Math.PI) / 180);
  return strokes.map((st) => st.map((q) => {
    const x = mirror ? -q.x : q.x;
    return { ...q, x: s * (c * x - n * q.y) + dx, y: s * (n * x + c * q.y) + dy };
  }));
}
// A hand that isn't a machine: slow drift, small tremor.
export function wobble(strokes, amount, rnd) {
  return strokes.map((st) => {
    const ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU];
    return st.map((q, i) => ({ ...q,
      x: q.x + amount * (Math.sin(i * 0.13 + ph[0]) + 0.35 * Math.sin(i * 0.9 + ph[1])),
      y: q.y + amount * (Math.sin(i * 0.11 + ph[2]) + 0.35 * Math.sin(i * 0.8 + ph[3])) }));
  });
}
export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}


// ---------------------------------------------------------------------------
// the twelve runes: the plainest drawing of each habit (reader.js). Seven are the Architect's
// Grammar cores (docs/SIGIL_SYSTEM.md §6), unchanged. They are landmarks, not a list to match.
// ---------------------------------------------------------------------------
const clockPt = (d, r) => [r * Math.sin((d * Math.PI) / 180), r * Math.cos((d * Math.PI) / 180)];
export const RUNE = {
  leap: () => [line([[-0.96, -0.6], [-0.63, 0.51], [-0.3, -0.18], [0, 0.96], [0.3, -0.18], [0.63, 0.51], [0.96, -0.6]])],
  order: () => [0, 60, 120].map((a) => { const p = clockPt(a, 0.95); return line([p, [-p[0], -p[1]]]); }),
  weigh: () => [line([0, 120, 240, 360].map((a) => clockPt(a, 0.95)))],
  flow: () => [0.3, -0.3].map((y) => curve((u) => [-0.95 + 1.9 * u, y + 0.2 * Math.sin(u * TAU * 2)])),
  shine: () => [arc(0, 0, 0.75), dot(0, 0)],
  grow: () => [line([[0, -0.95], [0, 0.95]]), curve((u) => { const x = -0.66 + 1.32 * u; return [x, -0.09 + 2.2 * x * x]; })],
  join: () => [arc(-0.65, 0, 0.32), line([[-0.33, 0], [0.33, 0]]), arc(0.65, 0, 0.32)],
  coil: () => [spiral(0, 0, 0.08, 0.9, 2.6)],
  weave: () => [-0.45, 0.1, 0.6].flatMap((k) => [line([[-0.9, k - 0.1], [0.9, k + 0.05]]), line([[k - 0.1, 0.9], [k + 0.05, -0.9]])]),
  echo: () => [-0.75, -0.25, 0.25, 0.75].map((x) => line([[x, 0.7], [x, -0.7]])),
  hollow: () => [curve((u) => { const a = u * TAU; return [0.62 * Math.sin(a), 0.9 * Math.cos(a)]; })],
  pierce: () => [line([[0, -0.95], [0, 0.95]]), line([[-0.26, 0.4], [0, 0.95], [0.26, 0.4]])],
};

// ---------------------------------------------------------------------------
// putting a sigil together: vessel, heart, rim, sill. Clock angles, 0 = top, clockwise.
// ---------------------------------------------------------------------------
export const RING = 0.56;
export const at = (mark, x, y, s, rot = 0) => transform(mark, { s, rot, dx: x, dy: y });
export function vessel({ sides = 0, tiers = 1, ccw = false, gap = 0, gapAt = 0, r = RING } = {}) {
  const out = [];
  for (let k = 0; k < tiers; k++) {
    const q = r * (1 - 0.17 * k);
    if (sides) { const off = sides % 2 ? 0 : 180 / sides, v = Array.from({ length: sides + 1 }, (_, i) => clockPt(off + ((ccw ? -1 : 1) * i * 360) / sides, q * (sides < 5 ? 1.2 : 1.08))); out.push(line(v)); }
    else out.push(arc(0, 0, q, 90 - gapAt + ((ccw ? 1 : -1) * gap) / 2, (ccw ? 1 : -1) * (360 - gap)));
  }
  return out;
}
// a mark standing on the rim, its own "up" pointing outward
export const rim = (mark, deg, { s = 0.13, lift = 0.17, r = RING } = {}) => { const p = clockPt(deg, r + lift); return transform(mark, { s, rot: -deg, dx: p[0], dy: p[1] }); };
export const barb = (deg) => rim([line([[0, -1], [0, 1]]), line([[-0.6, 0.1], [0, 1], [0.6, 0.1]])], deg, { s: 0.14, lift: 0.17 });
export const lance = (deg) => rim([line([[0, -1], [0, 1]])], deg, { s: 0.19, lift: 0.21 });
export const spoke = (deg) => rim([line([[0, -1], [0, 1]])], deg, { s: 0.055, lift: 0.075 });
export const bead = (deg) => rim([dot(0, 0)], deg, { s: 1, lift: 0.09 });
export const sill = (ticks = 0) => [line([[-0.72, -0.76], [0.72, -0.76]]), ...Array.from({ length: ticks }, (_, i) => line([[-0.12 * (ticks - 1) / 2 + 0.12 * i, -0.75], [-0.12 * (ticks - 1) / 2 + 0.12 * i, -0.66]]))];
export const heart = (mark, s = 0.36, x = 0, y = 0, rot = 0) => transform(mark, { s, rot, dx: x, dy: y });

// ---------------------------------------------------------------------------
// invent: a glyph from loose parts, in a whole sigil. No finished shape is listed.
// ---------------------------------------------------------------------------
export function inventGlyph(rnd) {
  const r = (a, b) => a + (b - a) * rnd(), pick = (a) => a[Math.floor(rnd() * a.length)], out = [];
  const parts = {
    stem: () => [line([[0, -0.9], [r(-0.2, 0.2), 0.9]])],
    fork: () => { const h = r(-0.3, 0.3), w = r(0.35, 0.7); return [line([[0, -0.9], [0, h]]), line([[0, h], [-w, r(0.5, 0.95)]]), line([[0, h], [w, r(0.5, 0.95)]])]; },
    zag: () => { const n = 4 + Math.floor(rnd() * 4), h = r(0.25, 0.6); return [line(Array.from({ length: n }, (_, i) => [-0.85 + (1.7 * i) / (n - 1), i % 2 ? h : -h]))]; },
    poly: () => { const n = 3 + Math.floor(rnd() * 4), q = r(0.5, 0.85), o = r(0, 6); return [line(Array.from({ length: n + 1 }, (_, i) => [q * Math.cos(o + (i % n) * TAU / n), q * Math.sin(o + (i % n) * TAU / n)]))]; },
    loop: () => { const a = r(0.35, 0.8), b = r(0.35, 0.8); return [curve((u) => [a * Math.cos(u * TAU), b * Math.sin(u * TAU)])]; },
    curl: () => [spiral(0, 0, 0.08, r(0.55, 0.9), pick([-1, 1]) * r(1.5, 3), r(0, 360))],
    wave: () => { const n = r(1.2, 2.5), h = r(0.15, 0.35); return [curve((u) => [-0.9 + 1.8 * u, h * Math.sin(u * TAU * n)])]; },
    cross: () => { const a = r(0, 3), n = 2 + Math.floor(rnd() * 2); return Array.from({ length: n }, (_, i) => { const t = a + (i * Math.PI) / n; return line([[-0.85 * Math.cos(t), -0.85 * Math.sin(t)], [0.85 * Math.cos(t), 0.85 * Math.sin(t)]]); }); },
    bars: () => { const n = 2 + Math.floor(rnd() * 3); return Array.from({ length: n }, (_, i) => line([[-0.6 + (1.2 * i) / (n - 1), 0.6], [-0.6 + (1.2 * i) / (n - 1), -0.6]])); },
    pip: () => [dot(0, 0)], arch: () => [arc(0, -0.3, 0.75, 170, -160)],
    pair: () => [arc(-0.5, 0, 0.3), arc(0.5, 0, 0.3)],
  };
  const keys = Object.keys(parts).filter((k) => k !== "pip"), n = 1 + Math.floor(rnd() * 2.6);
  out.push(...parts[pick(keys)]());
  for (let i = 1; i < n; i++) out.push(...transform(parts[pick([...keys, "pip"])](), { s: r(0.35, 0.75), rot: pick([0, 0, 90, 180, r(0, 360)]), dx: r(-0.4, 0.4), dy: r(-0.5, 0.5) }));
  const reach = Math.max(...out.flat().map((q) => Math.hypot(q.x, q.y))); return transform(out, { s: 0.95 / reach });
}
export function invent(rnd) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], out = [], way = rnd();
  const v = way < 0.55 ? {} : way < 0.8 ? { sides: pick([3, 4, 4, 5, 6]) } : { gap: 60 + rnd() * 40, gapAt: pick([0, 45, 90, 270, 315]) };
  out.push(...vessel({ ...v, tiers: rnd() < 0.25 ? 2 : 1, ccw: rnd() < 0.2 })); out.push(...heart(inventGlyph(rnd), 0.33));
  if (way < 0.55) { const a = pick([0, 0, 30, 60, 90, 270, 330]), form = rnd(); if (form < 0.42) { out.push(...barb(a)); const n = pick([0, 0, 1, 2]); for (let i = 0; i < n; i++) out.push(...spoke(a + (i ? -1 : 1) * 32)); if (rnd() < 0.3) out.push(...rim(inventGlyph(rnd), a + 180, { s: 0.09, lift: 0.13 })); } else if (form < 0.65) out.push(...lance(a)); }
  if (rnd() < 0.25) for (let i = 0, n = pick([1, 2, 3]); i < n; i++) out.push(...bead(165 + 15 * i));
  return wobble(out, 0.0025, rnd);
}
