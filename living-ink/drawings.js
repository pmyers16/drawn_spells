// drawings.js — pen strokes for example, test and invented sigils.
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
// shapes used by the predictions and the page
// ---------------------------------------------------------------------------
export const teardrop = (rot = 0, s = 1) => transform([curve((u) => { // point at the top
  const a = u * TAU; return [0.42 * Math.sin(a) * Math.sin(a / 2) ** 1.6, 0.62 * Math.cos(a)];
})], { rot, s });
export const heart = () => [curve((u) => { const a = u * TAU; return [0.6 * Math.sin(a) ** 3, 0.04 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; }, 140)];
export const star = (n = 5, R = 0.75, r = 0.3) => [line(Array.from({ length: 2 * n + 1 }, (_, i) => { const a = Math.PI / 2 - (i * Math.PI) / n, q = i % 2 ? r : R; return [q * Math.cos(a), q * Math.sin(a)]; }))];
export const net = (n = 4, R = 0.7) => { const out = []; for (let i = 0; i < n; i++) { const k = -R * 0.75 + (1.5 * R * i) / (n - 1); out.push(line([[-R, k], [R, k]]), line([[k, R], [k, -R]])); } return out; };
export const web = () => { const out = []; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; out.push(line([[-0.8 * Math.cos(a), -0.8 * Math.sin(a)], [0.8 * Math.cos(a), 0.8 * Math.sin(a)]])); } for (const r of [0.25, 0.45, 0.65]) out.push(arc(0, 0, r)); return out; };
export const sun = (n = 8) => [arc(0, 0, 0.35), ...Array.from({ length: n }, (_, i) => { const a = (i * TAU) / n; return line([[0.45 * Math.cos(a), 0.45 * Math.sin(a)], [0.85 * Math.cos(a), 0.85 * Math.sin(a)]]); })];
export const wave = (n = 3) => [curve((u) => [-0.9 + 1.8 * u, 0.2 * Math.sin(u * TAU * n)], 140)];
export const fern = () => [curve((u) => u < 0.4 ? [0, -0.9 + 2.5 * u * 0.9] : (() => { const v = (u - 0.4) / 0.6, a = Math.PI - v * TAU * 1.9, r = 0.38 * (1 - 0.8 * v); return [0.38 + r * Math.cos(a), r * Math.sin(a)]; })(), 180)];
export const eye = () => [curve((u) => [-0.8 + 1.6 * u, 0.42 * Math.sin(Math.PI * u)]), curve((u) => [0.8 - 1.6 * u, -0.42 * Math.sin(Math.PI * u)]), dot(0, 0)];
export const eight = () => [curve((u) => { const a = u * TAU; return [0.42 * Math.sin(2 * a), 0.8 * Math.cos(a)]; }, 140)];
export const crescent = () => [curve((u) => { const a = (-125 + 250 * u) * Math.PI / 180; return [-0.65 * Math.cos(a), 0.65 * Math.sin(a)]; }), curve((u) => { const a = (125 - 250 * u) * Math.PI / 180; return [0.373 - 0.0 + (-0.6 * Math.cos(a * 0.62)) + 0.223, 0.546 * Math.sin(a * 0.62) ]; })];
export const fish = () => [curve((u) => { const a = u * 1.0; return [0.8 - 1.5 * a, 0.42 * Math.sin(Math.PI * Math.min(1, a * 1.18)) - (a > 0.847 ? (a - 0.847) * 1.9 : 0)]; }), curve((u) => [0.8 - 1.5 * u, -0.42 * Math.sin(Math.PI * Math.min(1, u * 1.18)) + (u > 0.847 ? (u - 0.847) * 1.9 : 0)]), line([[-0.7, -0.29], [-0.7, 0.29]])];
export const hourglass = () => [line([[-0.45, 0.7], [0.45, 0.7], [-0.45, -0.7], [0.45, -0.7], [-0.45, 0.7]])];
export const bolt = () => [line([[0.2, 0.85], [-0.25, 0.05], [0.2, 0.1], [-0.2, -0.85]])];
export const tally = (n = 4) => Array.from({ length: n }, (_, i) => line([[-0.45 + (0.9 * i) / (n - 1), 0.45], [-0.45 + (0.9 * i) / (n - 1), -0.45]]));
// An invented mark with no conventional meaning.
export const squiggle = () => [line([[-0.5, -0.5], [-0.1, 0.55], [0.15, -0.1], [0.5, 0.35]]), arc(0.42, -0.35, 0.16)];
export const twice = (mark, a, b) => [...transform(mark, a), ...transform(mark, b)];
export const trident = () => [line([[0, -0.85], [0, 0.75]]), curve((u) => { const a = Math.PI + u * Math.PI; return [0.42 * Math.cos(a), 0.15 + 0.42 * Math.sin(a) + 0.45 * Math.abs(Math.cos(a)) ** 6]; })];
export const house = () => [line([[-0.5, 0.05], [-0.5, -0.7], [0.5, -0.7], [0.5, 0.05]]), line([[-0.62, 0.0], [0, 0.75], [0.62, 0.0], [-0.62, 0.0]])];
export const kite = () => [line([[0, 0.8], [0.35, 0.3], [0, -0.45], [-0.35, 0.3], [0, 0.8]]), curve((u) => [0.12 * Math.sin(u * TAU * 1.5), -0.45 - 0.45 * u])];
export const scribble = () => [curve((u) => [0.55 * Math.sin(u * 61) * (0.6 + 0.4 * Math.cos(u * 23)), 0.5 * Math.cos(u * 47 + 1) * (0.7 + 0.3 * Math.sin(u * 31))], 420)];
export const pac = (from, open) => [arc(0, 0, 0.6, from + open / 2, 360 - open)];

// ---------------------------------------------------------------------------
// invent: a drawing nobody planned. Loose parts, no list of finished shapes.
// ---------------------------------------------------------------------------
export function invent(rnd) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], r = (a, b) => a + (b - a) * rnd();
  const parts = {
    blob: () => { // a closed line with random swells and points
      const k = [2, 3, 4, 5].map((f) => [f, r(-0.16, 0.16), r(0, TAU)]), sharp = rnd() < 0.5 ? r(0.3, 0.8) : 0, n = 1 + Math.floor(rnd() * 5), ph = r(0, TAU);
      return [curve((u) => { const a = u * TAU; let q = 0.42; for (const [f, m, p] of k) q += m * 0.6 * Math.cos(f * a + p); q += sharp * 0.6 * Math.abs(Math.cos((n * (a - ph)) / 2)) ** 14; return [q * Math.cos(a), q * Math.sin(a)]; }, 170)];
    },
    curl: () => [spiral(0, 0, r(0.04, 0.12), r(0.35, 0.6), pick([-1, 1]) * r(1.4, 3.2), r(0, 360))],
    bend: () => { const c = [r(-0.6, 0.6), r(-0.6, 0.6)], a = r(0, TAU), b = [0.6 * Math.cos(a), 0.6 * Math.sin(a)]; return [curve((u) => [-b[0] * (1 - u) ** 2 + 2 * u * (1 - u) * c[0] + b[0] * u * u, -b[1] * (1 - u) ** 2 + 2 * u * (1 - u) * c[1] + b[1] * u * u])]; },
    zag: () => { const n = 3 + Math.floor(rnd() * 4); return [line(Array.from({ length: n }, (_, i) => [-0.55 + (1.1 * i) / (n - 1), (i % 2 ? 1 : -1) * r(0.05, 0.3)]))]; },
    dots: () => Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, i) => dot(i * 0.16 - 0.16, 0)),
    dart: () => arrow([-0.4, 0], [0.45, 0]),
  };
  const kinds = Object.keys(parts), out = [], n = 1 + Math.floor(rnd() * 3), way = pick(["loose", "ring", "nest"]);
  const kind = pick(["blob", "blob", "curl", "bend", "zag", "dart"]);
  if (way === "ring") { // the same part repeated round a centre
    const m = 3 + Math.floor(rnd() * 4), part = parts[kind](), tilt = r(0, 360);
    for (let i = 0; i < m; i++) { const a = (i * 360) / m; out.push(...transform(transform(part, { s: 0.36, rot: tilt }), { rot: a, dx: 0.56 * Math.cos((a * Math.PI) / 180), dy: 0.56 * Math.sin((a * Math.PI) / 180) })); }
    if (rnd() < 0.5) out.push(...transform(parts[pick(kinds)](), { s: 0.4 }));
  } else {
    out.push(...transform(parts[kind](), { s: way === "nest" ? 1.35 : 1 }));
    for (let i = 0; i < n; i++) out.push(...transform(parts[pick(kinds)](), { s: r(0.35, 0.7), rot: r(0, 360), dx: r(-0.45, 0.45) * (way === "nest" ? 0.4 : 1.2), dy: r(-0.45, 0.45) * (way === "nest" ? 0.4 : 1.2) }));
  }
  const reach = Math.max(...out.flat().map((q) => Math.hypot(q.x, q.y)));
  return wobble(transform(out, { s: 0.88 / Math.max(0.88, reach) }), 0.004, rnd);
}
