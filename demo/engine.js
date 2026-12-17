// engine.js — reads a drawing as a sigil, following docs/SIGIL_SYSTEM.md.
//
//   read(rawStrokes, opts) -> { ok, parse, spell, readout, parts, heart, notes }
//
// Pipeline (v1 demo):
//   1. Capture        y-up, resampled strokes with time and pressure
//   2. Vessel         arcs grouped into rings (pen lifts allowed), squares into seats;
//                     tiers, direction (polarity), gap (Law IV)
//   3. Whole fit      affine fit of the outer vessel -> stretch/shear; crown core -> rotation
//   4. Belonging      heart / rim / stray (§4)
//   5. Heart          strokes split into cores (contiguous in draw order), each recognised by
//                     topology (loops, dots, free ends) and confirmed by a template fit
//   6. Rim            barb, lance, spoke, bead, bar; clock angle; fore / aft / flank
//   7. Measure        residual -> q per part -> Q (§12.3); shear/rotation/stretch steer (§12.2)
//   8. Hand           speed, pressure, hesitations, overshoot, tremor (§12.4)
//   9. Interpret      §11.3 steps, carrier table §8.3, modifiers §8.2, budget §14.2
//  10. Readout        §11.4

import { mixOf, predictLaws } from "./substance.js";
import {
  CORES, CAT, CAT_NAME, RESOURCE, glyph, rimMark, RIM_EXTENT, squarePt, clock, vesselBoundary,
} from "./sigil.js";

// ---------------------------------------------------------------------------
// tuning constants (doc §24 plus demo-specific device values)
// ---------------------------------------------------------------------------
export const TUNE = {
  // device / demo
  noiseFloorDeg: 4,        // closure-gap noise floor for finger/pencil on glass
  noisePx: 1.5,            // residual noise floor, screen px
  armRadiusFrac: 0.25,     // vessel radius = this × short side of canvas  ==> Arm class, r = 25 cm
  // doc
  sealedDeg: 3, leakPerDeg: 1 / 120, mouthDeg: 60, sprayEff: 0.5,
  qPlateau: 0.03, qZero: 0.25, fizzle: 0.25, masterwork: 0.95,
  tierCeil: 1.6, tierCost: 2, maxTiers: 3, rawLeak: 0.5,
  tax: 0.15, maxPerSector: 4,
  shearGain: 1.5, shearDead: 2, shearCap: 40, rotDead: 10, stretchDead: [0.9, 1.1], stretchCap: [0.5, 2],
  offsetDead: 0.05,
};

const BASE = { projectile: 20, beam: 12, burst: 30, ward: 15, sentinel: 15, sustained: 8, fountain: 15 };
const UPKEEP = { ward: 3, sentinel: 0, sustained: 8, fountain: 3 };

const COMPOUNDS = {
  "ember+rime": ["Steam", "Scalding cloud; blocks sight."],
  "ember+force": ["Blast", "Explosion with knockback."],
  "ember+gale": ["Wildfire", "Fire that spreads downwind and jumps gaps."],
  "ember+lumen": ["Flare", "Blinding flash with a burn."],
  "bloom+ember": ["Cinderseed", "Burns, then the ash sprouts."],
  "ember+span": ["Hearthgate", "Fire delivered through space."],
  "force+rime": ["Shard", "Ice spikes; pierces naturally."],
  "gale+rime": ["Blizzard", "Slowing sleet storm."],
  "lumen+rime": ["Prism", "An ice lens that bends light."],
  "bloom+rime": ["Rain", "Healing water; douses fire."],
  "rime+span": ["Stasis", "Holds a thing still in place and time."],
  "force+gale": ["Shockwave", "A concussive wave along the ground."],
  "force+lumen": ["Hardlight", "Solid light: platforms, bridges, plates."],
  "bloom+force": ["Thornroot", "Roots and thorns that bind."],
  "force+span": ["Gravity well", "A point that pulls everything toward it."],
  "gale+lumen": ["Mirage", "An illusion or decoy image."],
  "bloom+gale": ["Spore", "A drifting cloud: poison (Inflow) or balm (Outflow)."],
  "gale+span": ["Slipstream", "A dash along the carrier's path."],
  "bloom+lumen": ["Sunbloom", "Healing radiance."],
  "lumen+span": ["Window", "See and hear through a linked point."],
  "bloom+span": ["Graft", "Moves life between two targets."],
};
const POLARITY_VERB = {
  ember: ["Scorch, ignite", "Quench: draws heat out"],
  rime: ["Freeze, chill", "Desiccate: dries, withers ice"],
  force: ["Push, strike", "Pull, crush inward"],
  gale: ["Gust, lift", "Vacuum, silence"],
  lumen: ["Flare, reveal", "Swallow light: darkness"],
  bloom: ["Mend, grow", "Siphon: harm target, heal caster"],
  span: ["Send, blink", "Summon, recall"],
};
// core symmetry (crown known up to this many degrees; 0 = none, 360 = unique)
const CORE_SYM = { ember: 360, force: 120, bloom: 360, gale: 180, span: 180, rime: 60, lumen: 0 };
const CORE_TOPO = {
  ember: { holes: 0, dots: 0, ends: 2 }, rime: { holes: 0, dots: 0, ends: 6 },
  force: { holes: 1, dots: 0, ends: 0 }, gale: { holes: 0, dots: 0, ends: 4 },
  lumen: { holes: 1, dots: 1, ends: 0 }, bloom: { holes: 0, dots: 0, ends: 4 },
  span: { holes: 2, dots: 0, ends: 0 },
};

// ---------------------------------------------------------------------------
// small vector / 2x2 helpers
// ---------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const mul = (a, s) => [a[0] * s, a[1] * s];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const norm = (a) => Math.hypot(a[0], a[1]);
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wrap180 = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const wrap360 = (a) => ((a % 360) + 360) % 360;
const app = (A, p) => [A[0][0] * p[0] + A[0][1] * p[1], A[1][0] * p[0] + A[1][1] * p[1]];
const mm = (A, B) => [
  [A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
  [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]],
];
const det = (A) => A[0][0] * A[1][1] - A[0][1] * A[1][0];
const inv = (A) => { const d = det(A); return [[A[1][1] / d, -A[0][1] / d], [-A[1][0] / d, A[0][0] / d]]; };
const rotM = (th) => [[Math.cos(th), -Math.sin(th)], [Math.sin(th), Math.cos(th)]];
const centroid = (P) => { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; };
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const clockOf = (p) => wrap360(deg(Math.atan2(p[0], p[1])));
function sqrtSPD(M) { // sqrt of a 2x2 symmetric positive-definite matrix
  const s = Math.sqrt(det(M)), t = Math.sqrt(M[0][0] + M[1][1] + 2 * s);
  return [[(M[0][0] + s) / t, M[0][1] / t], [M[1][0] / t, (M[1][1] + s) / t]];
}
function pathLen(P) { let L = 0; for (let i = 1; i < P.length; i++) L += dist(P[i], P[i - 1]); return L; }
function resample(P, step) {
  if (P.length < 2) return P.slice();
  const out = [P[0]];
  let acc = 0;
  for (let i = 1; i < P.length; i++) {
    let a = P[i - 1];
    const b = P[i];
    let d = dist(a, b);
    while (acc + d >= step) {
      const t = (step - acc) / d;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      out.push(a);
      d = dist(a, b);
      acc = 0;
    }
    acc += d;
  }
  if (dist(out[out.length - 1], P[P.length - 1]) > step * 0.3) out.push(P[P.length - 1]);
  return out;
}
function bbox(P) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, diag: Math.hypot(x1 - x0, y1 - y0), c: [(x0 + x1) / 2, (y0 + y1) / 2] };
}
function hullArea(P) {
  if (P.length < 3) return 0;
  const pts = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.reverse()) { while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  const h = lo.slice(0, -1).concat(hi.slice(0, -1));
  let A = 0;
  for (let i = 0; i < h.length; i++) { const a = h[i], b = h[(i + 1) % h.length]; A += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(A) / 2;
}
function nearest(p, P) {
  let bi = 0, bd = Infinity;
  for (let i = 0; i < P.length; i++) {
    const dx = P[i][0] - p[0], dy = P[i][1] - p[1], d = dx * dx + dy * dy;
    if (d < bd) { bd = d; bi = i; }
  }
  return [bi, bd];
}

// ---------------------------------------------------------------------------
// fitting
// ---------------------------------------------------------------------------
function kasaCircle(P) {
  // least squares x^2+y^2 + D x + E y + F = 0
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sz = 0, sxz = 0, syz = 0;
  const n = P.length;
  for (const [x, y] of P) {
    const z = x * x + y * y;
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sz += z; sxz += x * z; syz += y * z;
  }
  const M = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, n]];
  const b = [-sxz, -syz, -sz];
  const sol = solve3(M, b);
  if (!sol) return null;
  const [D, E, F] = sol;
  const c = [-D / 2, -E / 2];
  const R = Math.sqrt(Math.max(0, c[0] * c[0] + c[1] * c[1] - F));
  let e = 0;
  for (const p of P) e += (dist(p, c) - R) ** 2;
  return { c, R, resid: Math.sqrt(e / n) / (R || 1) };
}
function solve3(M, b) {
  const A = M.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < 3; i++) {
    let piv = i;
    for (let k = i + 1; k < 3; k++) if (Math.abs(A[k][i]) > Math.abs(A[piv][i])) piv = k;
    if (Math.abs(A[piv][i]) < 1e-12) return null;
    [A[i], A[piv]] = [A[piv], A[i]];
    for (let k = 0; k < 3; k++) {
      if (k === i) continue;
      const f = A[k][i] / A[i][i];
      for (let j = i; j < 4; j++) A[k][j] -= f * A[i][j];
    }
  }
  return [A[0][3] / A[0][0], A[1][3] / A[1][1], A[2][3] / A[2][2]];
}

// Affine fit of an analytic ideal curve (unit circle / square of half-side 0.9) to drawn points.
// Model: drawn ≈ A·ideal + c. Correspondence: nearest ideal point to A⁻¹(d − c).
const nearestCircle = (q) => { const n = norm(q) || 1; return [q[0] / n, q[1] / n]; };
const nearestSquare = (q) => {
  const h = 0.9, x = clamp(q[0], -h, h), y = clamp(q[1], -h, h);
  if (Math.abs(q[0]) <= h && Math.abs(q[1]) <= h) { // inside: push to nearest side
    const dx = h - Math.abs(q[0]), dy = h - Math.abs(q[1]);
    return dx < dy ? [Math.sign(q[0] || 1) * h, q[1]] : [q[0], Math.sign(q[1] || 1) * h];
  }
  return [x, y];
};
function fitAffineAnalytic(D, nearestFn, A0, c0, iters = 25) {
  let A = A0, c = c0;
  for (let it = 0; it < iters; it++) {
    const Ai = inv(A);
    const P = D.map((d) => nearestFn(app(Ai, sub(d, c))));
    ({ A, c } = solveAffine(P, D));
  }
  const Ai = inv(A);
  let e = 0;
  for (const d of D) { const p = nearestFn(app(Ai, sub(d, c))); e += dist(d, add(app(A, p), c)) ** 2; }
  return { A, c, err: Math.sqrt(e / D.length) };
}
function solveAffine(P, Q) {
  const mp = centroid(P), mq = centroid(Q);
  let a = 0, b = 0, d = 0, q00 = 0, q01 = 0, q10 = 0, q11 = 0;
  for (let i = 0; i < P.length; i++) {
    const p = sub(P[i], mp), q = sub(Q[i], mq);
    a += p[0] * p[0]; b += p[0] * p[1]; d += p[1] * p[1];
    q00 += q[0] * p[0]; q01 += q[0] * p[1]; q10 += q[1] * p[0]; q11 += q[1] * p[1];
  }
  const Spp = [[a + 1e-9, b], [b, d + 1e-9]];
  const A = mm([[q00, q01], [q10, q11]], inv(Spp));
  return { A, c: sub(mq, app(A, mp)) };
}
// Umeyama similarity: Q ≈ s R(th) P + t. If fixTh is a number, rotation is held there.
function solveSimilarity(P, Q, fixTh = null) {
  const mp = centroid(P), mq = centroid(Q);
  let sxx = 0, sxy = 0, syx = 0, syy = 0, vp = 0;
  for (let i = 0; i < P.length; i++) {
    const p = sub(P[i], mp), q = sub(Q[i], mq);
    sxx += q[0] * p[0]; sxy += q[0] * p[1]; syx += q[1] * p[0]; syy += q[1] * p[1];
    vp += p[0] * p[0] + p[1] * p[1];
  }
  const th = fixTh ?? Math.atan2(syx - sxy, sxx + syy);
  const s = Math.max(1e-6, (Math.cos(th) * (sxx + syy) + Math.sin(th) * (syx - sxy)) / (vp || 1));
  const t = sub(mq, mul(app(rotM(th), mp), s));
  return { s, th, t };
}
// Symmetric ICP of template points T onto drawn points D (similarity).
function icpSimilarity(D, T, th0, { fixRot = false, iters = 14, s0 = null, t0 = null } = {}) {
  const mD = centroid(D), mT = centroid(T);
  const rr = (P, m) => Math.sqrt(P.reduce((s, p) => s + dist(p, m) ** 2, 0) / P.length) || 1;
  let s = s0 ?? rr(D, mD) / rr(T, mT), th = th0;
  let t = t0 ?? sub(mD, mul(app(rotM(th), mT), s));
  let err = Infinity;
  for (let it = 0; it <= iters; it++) {
    const R = rotM(th);
    const Tp = T.map((p) => add(mul(app(R, p), s), t));
    const P = [], Q = [];
    let e = 0;
    for (const d of D) { const [j, dd] = nearest(d, Tp); P.push(T[j]); Q.push(d); e += dd; }
    for (let j = 0; j < Tp.length; j++) { const [i, dd] = nearest(Tp[j], D); P.push(T[j]); Q.push(D[i]); e += dd; }
    err = Math.sqrt(e / (D.length + Tp.length));
    if (it === iters) break;
    ({ s, th, t } = solveSimilarity(P, Q, fixRot ? th0 : null));
  }
  return { s, th, t, err, eps: err / s };
}
function icpAffine(D, T, init, iters = 14) {
  let A = init.A, c = init.c, err = Infinity;
  for (let it = 0; it <= iters; it++) {
    const Tp = T.map((p) => add(app(A, p), c));
    const P = [], Q = [];
    let e = 0;
    for (const d of D) { const [j, dd] = nearest(d, Tp); P.push(T[j]); Q.push(d); e += dd; }
    for (let j = 0; j < Tp.length; j++) { const [i, dd] = nearest(Tp[j], D); P.push(T[j]); Q.push(D[i]); e += dd; }
    err = Math.sqrt(e / (D.length + Tp.length));
    if (it === iters) break;
    ({ A, c } = solveAffine(P, Q));
  }
  return { A, c, err };
}

// ---------------------------------------------------------------------------
// templates (from the same geometry that draws the guides)
// ---------------------------------------------------------------------------
function strokesToPoints(strokes, step) {
  const out = [];
  for (const st of strokes) {
    if (st.kind === "dot") { out.push(st.pts[0]); continue; }
    for (const p of resample(st.pts, step)) out.push(p);
  }
  return out;
}
const CORE_TEMPLATES = {};
for (const c of CORES) {
  const strokes = glyph(c, 1);
  // normalise so the template's max radius is 1
  const all = strokes.flatMap((s) => s.pts);
  const R = Math.max(...all.map(norm));
  const sc = strokes.map((s) => ({ ...s, pts: s.pts.map((p) => mul(p, 1 / R)), r: (s.r || 0) / R }));
  CORE_TEMPLATES[c] = { strokes: sc, pts: strokesToPoints(sc, 0.035), R };
}
// A barb's stem may be any length (the SRS fixes none): fit a template with the drawn stem
// and a head of the ideal proportions, so a long stem isn't scored as a flaw.
function barbTemplate(g, theta, r0, kind) {
  const pts = g.flatMap((s) => s.F);
  const u = clock(theta, 1), t = [Math.cos(rad(theta)), -Math.sin(rad(theta))];
  const b = vesselBoundary(kind, theta, 1);
  const L = Math.max(0.15, Math.max(...pts.map((p) => p[0] * u[0] + p[1] * u[1] - b)) - 0.04);
  const h = Math.min(L, 0.42);
  const P = (d, w = 0) => [u[0] * (r0 + d) + t[0] * w, u[1] * (r0 + d) + t[1] * w];
  const tip = P(L);
  const st = [
    { kind: "line", pts: [P(0), tip] },
    { kind: "line", pts: [P(L - (0.14 / 0.42) * h, (0.13 / 0.42) * h), tip, P(L - (0.14 / 0.42) * h, -(0.13 / 0.42) * h)] },
  ];
  return { strokes: st, pts: strokesToPoints(st, 0.015) };
}
function rimTemplate(kind, theta, r0) {
  const st = rimMark(kind, theta, r0);
  return { strokes: st, pts: strokesToPoints(st, 0.015) };
}

// ---------------------------------------------------------------------------
// topology of a set of strokes (in local units): holes, dots, free ends
// ---------------------------------------------------------------------------
function topology(strokes, scaleHint) {
  const lines = strokes.filter((s) => !s.isDot);
  const dots = strokes.filter((s) => s.isDot).length;
  const allPts = lines.flatMap((s) => s.L);
  if (!allPts.length) return { holes: 0, dots, ends: 0 };
  const bb = bbox(allPts);
  const cell = Math.max(bb.w, bb.h, 0.05) / 44;
  const pad = 3;
  const W = Math.ceil(bb.w / cell) + 2 * pad + 1, H = Math.ceil(bb.h / cell) + 2 * pad + 1;
  const grid = new Uint8Array(W * H);
  const stamp = (p, rr = 1) => {
    const gx = Math.round((p[0] - bb.x0) / cell) + pad, gy = Math.round((p[1] - bb.y0) / cell) + pad;
    for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
      const x = gx + dx, y = gy + dy;
      if (x >= 0 && y >= 0 && x < W && y < H) grid[y * W + x] = 1;
    }
  };
  const seg = (a, b) => { const n = Math.max(1, Math.ceil(dist(a, b) / (cell * 0.5))); for (let k = 0; k <= n; k++) stamp([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); };
  for (const s of lines) for (let i = 1; i < s.L.length; i++) seg(s.L[i - 1], s.L[i]);
  // free ends: endpoints not touching other ink; near-misses get closed in the raster
  const snap = 0.12 * scaleHint;
  let ends = 0;
  for (const s of lines) {
    const len = pathLen(s.L);
    for (const end of [0, s.L.length - 1]) {
      const p = s.L[end];
      let best = Infinity, bestPt = null;
      for (const o of lines) {
        for (let i = 0; i < o.L.length; i++) {
          if (o === s) { // ignore own neighbourhood along the stroke
            const along = Math.abs(i - end) * (len / Math.max(1, s.L.length - 1));
            if (along < 0.25 * scaleHint) continue;
          }
          const d = dist(p, o.L[i]);
          if (d < best) { best = d; bestPt = o.L[i]; }
        }
      }
      if (best < snap) seg(p, bestPt); else ends++;
    }
  }
  // flood fill the background from the border; remaining background regions are holes
  const seen = new Uint8Array(W * H);
  const fill = (sx, sy) => {
    const st = [[sx, sy]];
    let n = 0;
    while (st.length) {
      const [x, y] = st.pop();
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (seen[i] || grid[i]) continue;
      seen[i] = 1; n++;
      st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    return n;
  };
  for (let x = 0; x < W; x++) { fill(x, 0); fill(x, H - 1); }
  for (let y = 0; y < H; y++) { fill(0, y); fill(W - 1, y); }
  // a real hole is a sizeable part of the glyph; tremor makes only tiny self-loops
  const minHole = Math.max(3, 0.04 * (W - 2 * pad) * (H - 2 * pad));
  let holes = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!grid[y * W + x] && !seen[y * W + x]) { if (fill(x, y) >= minHole) holes++; }
  return { holes, dots, ends };
}

// ---------------------------------------------------------------------------
// core recognition for a set of strokes (local frame: vessel radius 1)
// ---------------------------------------------------------------------------
function rotationInits(cat) {
  const sym = CORE_SYM[cat];
  if (sym === 0) return [0];
  const out = [];
  for (let a = -sym / 2; a < sym / 2 - 1e-6; a += 30) out.push(a + 15 - (sym === 60 ? 15 : 0));
  return sym === 60 ? [-15, 15] : out;
}
function classifyCore(strokes) {
  const pts = strokes.flatMap((s) => (s.isDot ? [s.Lc] : s.L));
  const bb = bbox(pts);
  const size = Math.max(bb.w, bb.h, 0.02);
  const D = strokes.flatMap((s) => (s.isDot ? [s.Lc] : resample(s.L, size / 34)));
  const topo = topology(strokes, size);
  const results = [];
  for (const cat of CORES) {
    const T = CORE_TEMPLATES[cat];
    let best = null;
    for (const a of rotationInits(cat)) {
      // template rotation th (CCW) = −clock rotation
      const r = icpSimilarity(D, T.pts, rad(-a), { fixRot: cat === "lumen", iters: 10 });
      if (!best || r.err < best.err) best = r;
    }
    best = icpSimilarity(D, T.pts, best.th, { fixRot: cat === "lumen", iters: 8, s0: best.s, t0: best.t });
    const exp = CORE_TOPO[cat];
    const penalty = 0.12 * Math.abs(exp.holes - topo.holes) + 0.15 * Math.abs(exp.dots - Math.min(topo.dots, 2)) +
      0.015 * Math.abs(exp.ends - topo.ends);
    results.push({ cat, fit: best, eps: best.eps, score: best.eps + penalty, topoMatch: penalty < 0.05 });
  }
  results.sort((a, b) => a.score - b.score);
  const win = results[0];
  // reduce the crown by symmetry: take the copy nearest world-up (doc §6, "the crown")
  let crown = wrap180(-deg(win.fit.th));
  const sym = CORE_SYM[win.cat];
  if (sym === 0) crown = 0;
  else if (sym < 360) crown = wrap180(crown - sym * Math.round(crown / sym));
  return {
    cat: win.cat, eps: win.eps, score: win.score, topo, topoMatch: win.topoMatch, crown,
    fit: win.fit, runnerUp: results[1], area: hullArea(pts), centre: bb.c, size,
    confidence: clamp(1 - win.score / Math.max(results[1].score, 1e-6), 0, 1),
  };
}

// Split heart strokes into 1–3 cores, contiguous in drawing order.
function segmentHeart(strokes) {
  const n = strokes.length;
  if (!n) return [];
  const cache = new Map();
  const cls = (i, j) => {
    const k = i + ":" + j;
    if (!cache.has(k)) {
      const sub = strokes.slice(i, j);
      cache.set(k, sub.every((s) => s.isDot) ? null : classifyCore(sub));
    }
    return cache.get(k);
  };
  let best = null;
  const consider = (cuts) => {
    const parts = [];
    let prev = 0;
    for (const c of [...cuts, n]) { const r = cls(prev, c); if (!r) return; parts.push({ r, from: prev, to: c }); prev = c; }
    const tot = parts.reduce((s, p) => s + p.r.score * (p.to - p.from), 0) / n + 0.06 * (parts.length - 1);
    if (!best || tot < best.tot) best = { tot, parts };
  };
  consider([]);
  for (let a = 1; a < n; a++) consider([a]);
  if (n <= 9) for (let a = 1; a < n; a++) for (let b = a + 1; b < n; b++) consider([a, b]);
  return best ? best.parts.map((p) => ({ ...p.r, strokes: strokes.slice(p.from, p.to) })) : [];
}

// ---------------------------------------------------------------------------
// main entry
// ---------------------------------------------------------------------------
export function read(raw, opts = {}) {
  const notes = [];
  const shortSide = opts.shortSide || 800;
  // 1. capture ---------------------------------------------------------------
  let strokes = raw
    .filter((s) => s.pts && s.pts.length)
    .map((s, i) => {
      const P = s.pts.map((q) => [q.x, -q.y]);
      const bb = bbox(P);
      const dur = (s.pts[s.pts.length - 1].t - s.pts[0].t) / 1000;
      const press = s.pointerType === "touch" || s.pointerType === "mouse" ? 0.5 : avg(s.pts.map((q) => q.p ?? 0.5));
      let hes = 0;
      for (let k = 1, still = 0; k < s.pts.length; k++) {
        const moved = Math.hypot(s.pts[k].x - s.pts[k - 1].x, s.pts[k].y - s.pts[k - 1].y);
        const dt = s.pts[k].t - s.pts[k - 1].t;
        still = moved < 1.5 ? still + dt : 0;
        if (still > 150 && k < s.pts.length - 2) { hes++; still = -1e9; }
        if (moved >= 1.5) still = 0;
      }
      return {
        id: i, raw: P, P: resample(P, 3), bb, dur: Math.max(dur, 0.001), press, hes,
        isDot: bb.diag < 14 || pathLen(P) < 16, c: bb.c,
      };
    });
  if (!strokes.length) return { ok: false, reason: "Nothing drawn yet." };

  // 2. vessels ----------------------------------------------------------------
  const vessels = findVessels(strokes);
  let outer = null;
  for (const v of vessels.sort((a, b) => b.R - a.R)) {
    const used = new Set(v.strokes.map((s) => s.id));
    const inside = strokes.filter((s) => !used.has(s.id) && dist(s.c, v.c) < 0.75 * v.R && (s.isDot ? false : s.bb.diag > 0.12 * v.R));
    if (inside.length) { outer = v; break; }
  }
  let tiers = [];
  if (outer) {
    tiers = vessels.filter((v) => v === outer || (v.kind === outer.kind && dist(v.c, outer.c) < 0.3 * outer.R && v.R / outer.R > 0.55 && v.R / outer.R < 0.97 &&
      !v.strokes.some((s) => outer.strokes.includes(s))));
    // keep the clearly nested chain, outer first
    tiers.sort((a, b) => b.R - a.R);
    const chain = [tiers[0]];
    for (const t of tiers.slice(1)) if (t.R < chain[chain.length - 1].R * 0.97) chain.push(t);
    tiers = chain;
  }
  const vesselIds = new Set(tiers.flatMap((t) => t.strokes.map((s) => s.id)));

  // 3. whole-sigil frame --------------------------------------------------------
  let P, c, Rpx, vesselFit = null;
  if (outer) {
    const D = outer.strokes.flatMap((s) => s.P);
    const nf = outer.kind === "seat" ? nearestSquare : nearestCircle;
    const r0 = outer.kind === "seat" ? outer.R : outer.R;
    vesselFit = fitAffineAnalytic(D, nf, [[r0, 0], [0, r0]], outer.c);
    c = vesselFit.c;
    P = outer.kind === "seat" ? vesselFit.A : sqrtSPD(mm(vesselFit.A, [[vesselFit.A[0][0], vesselFit.A[1][0]], [vesselFit.A[0][1], vesselFit.A[1][1]]]));
    Rpx = Math.sqrt(Math.abs(det(vesselFit.A)));
    if (outer.kind === "seat") {
      // the square's own orientation is only known mod 90°; keep its stretch/shear, drop the 90° ambiguity
      const th = Math.atan2(P[1][0], P[0][0]);
      const k = Math.round(th / (Math.PI / 2));
      P = mm(rotM(-k * Math.PI / 2), P);
    }
  } else {
    // no vessel: frame from the drawing itself (raw sigil)
    const all = strokes.flatMap((s) => s.P);
    const bb = bbox(all);
    c = bb.c;
    Rpx = Math.max(bb.w, bb.h) / 2 / (0.32 * 1.3) || 50;
    P = [[Rpx, 0], [0, Rpx]];
  }
  const Pi = inv(P);
  const cL0 = c.slice(); // origin of the L frame (screen, y-up)
  const toL = (p) => app(Pi, sub(p, cL0));
  for (const s of strokes) { s.L = s.P.map(toL); s.Lc = toL(s.c); s.Lbb = bbox(s.L); }
  // re-test dots relative to sigil size
  for (const s of strokes) {
    if (vesselIds.has(s.id)) continue;
    // a dot is a tap or a tiny scribble — never a clean line or a clean loop
    const big = Math.max(s.Lbb.w, s.Lbb.h);
    if (big < 0.06) { s.isDot = true; continue; }
    if (big < 0.13 && pathLen(s.L) > 2.2 * big) {
      const k = kasaCircle(s.L);
      const closed = dist(s.L[0], s.L[s.L.length - 1]) < 0.25 * big;
      if (!(k && k.resid < 0.08 && closed)) s.isDot = true;
    }
  }

  // 4. belonging (in L) ---------------------------------------------------------
  const kind = outer ? outer.kind : "none";
  const tierInfo = tiers.map((t) => {
    const pts = t.strokes.flatMap((s) => s.L);
    const rr = avg(pts.map((p) => norm(p) / vesselBoundary(kind, clockOf(p), 1)));
    return { t, pts, r: rr, centre: toL(t.c) };
  });
  const rIn = outer ? Math.min(...tierInfo.map((t) => t.r)) : Infinity;
  const heart = [], rimCand = [], strays = [];
  for (const s of strokes) {
    if (vesselIds.has(s.id)) continue;
    const ctr = s.isDot ? s.Lc : centroid(s.L);
    const rho = norm(ctr) / (outer ? vesselBoundary(kind, clockOf(ctr), 1) : 1);
    if (!outer || rho < rIn * 0.85) heart.push(s);
    else rimCand.push(s);
  }

  // 5. heart ---------------------------------------------------------------------
  let cores = segmentHeart(heart);
  const badCores = cores.filter((k) => k.eps > 0.32);
  for (const b of badCores) { strays.push(...b.strokes.map((s) => ({ s, where: "heart" }))); notes.push(`An unrecognised mark in the heart (closest: ${CAT_NAME[b.cat]}, too far off to count).`); }
  cores = cores.filter((k) => k.eps <= 0.32);
  if (!cores.length) {
    return { ok: false, reason: outer ? "The vessel is empty: draw a core glyph inside it." : "No sigil found: draw a core inside a ring.", debug: { vessels } };
  }
  // crown: from the largest orientation-bearing core (§6)
  const byPriority = cores.slice().sort((a, b) => {
    const pr = (k) => ({ 360: 0, 120: 1, 180: 2, 60: 3, 0: 4 })[CORE_SYM[k.cat]];
    return pr(a) - pr(b) || b.area - a.area;
  });
  const crownCore = byPriority[0];
  const crownDeg = CORE_SYM[crownCore.cat] === 0 ? 0 : crownCore.crown; // clockwise degrees
  const Rc = rotM(rad(-crownDeg));
  let W = mm(P, Rc); // whole-sigil linear transform (local canonical → screen y-up), translation c
  if (!outer) {
    // raw sigil: whole fit = affine fit of the crown core
    const D = crownCore.strokes.flatMap((s) => (s.isDot ? [s.Lc] : s.L)).map((p) => add(app(P, p), c));
    const T = CORE_TEMPLATES[crownCore.cat];
    const s = crownCore.fit.s, th = crownCore.fit.th;
    const A0 = mm(P, mul2(rotM(th), s));
    const fitA = icpAffine(D, T.pts, { A: A0, c: add(app(P, crownCore.fit.t), c) });
    // template radius 1 ↔ glyph radius 0.416 in vessel units: W maps canonical units
    const k = 1 / (0.32 * 1.3);
    W = mul2(fitA.A, k); // includes the crown core's rotation
    c = fitA.c;
    Rpx = Math.sqrt(Math.abs(det(W)));
  }
  const Wi = inv(W);
  const toF = (p) => app(Wi, sub(p, c)); // canonical frame: crown up, outer vessel radius 1
  for (const s of strokes) { s.F = s.P.map(toF); s.Fc = toF(s.c); }

  // 6. rim ----------------------------------------------------------------------
  const rimMarks = outer ? readRim(rimCand, kind, strays, notes) : [];
  if (!outer) for (const s of rimCand) strays.push({ s, where: "outside" });

  // 7. measure --------------------------------------------------------------------
  const whole = decompose(W, Rpx);
  const noise = TUNE.noisePx / Rpx; // in vessel units
  const qOf = (eps, compR) => 1 - smoothstep(TUNE.qPlateau, TUNE.qZero, Math.max(0, eps - noise / compR));
  // vessel tiers
  const vesselParts = [];
  if (outer) {
    for (const [i, ti] of tierInfo.entries()) {
      const D = ti.t.strokes.flatMap((s) => s.P);
      const nf = kind === "seat" ? nearestSquare : nearestCircle;
      const A0 = mm(W, [[ti.r, 0], [0, ti.r]]);
      const f = i === 0 ? vesselFit : fitAffineAnalytic(D, nf, A0, ti.t.c, 20);
      const rr = Math.sqrt(Math.abs(det(f.A)));
      // inconsistency: how far this tier's own fit is from the whole-sigil shape
      const Wn = mul2(W, 1 / Math.sqrt(Math.abs(det(W))));
      const An = mul2(f.A, 1 / rr);
      const incons = kind === "ring" ? ellipseMismatch(Wn, An) : 0;
      const eps = f.err / rr + 0.5 * incons;
      const gapInfo = measureGap(ti.t.strokes, toF, kind);
      vesselParts.push({
        kind, tier: i, rPx: rr, eps, q: qOf(eps, 1), dir: gapInfo.dir, gap: gapInfo,
        centreOffset: i === 0 ? 0 : dist(ti.t.c, outer.c) / outer.R,
        spacing: i === 0 ? 1 : rr / Math.sqrt(Math.abs(det(vesselFit.A))),
        fit: f, strokes: ti.t.strokes,
      });
    }
  }
  // cores
  const coreParts = cores.map((k) => {
    const incons = coreInconsistency(k, Wi, P, c);
    k.incons = incons;
    k.eps = k.eps + 0.4 * incons;
    return k;
  }).map((k) => ({
    cat: k.cat, eps: k.eps, incons: k.incons, q: qOf(k.eps, 1 * k.fit.s), crown: k.crown, topo: k.topo, topoMatch: k.topoMatch,
    area: k.area, centreL: toF(add(app(P, k.fit.t), cL0)), // glyph origin (fit translation), not its bbox confidence: k.confidence,
    runnerUp: k.runnerUp?.cat, fit: k.fit, strokes: k.strokes, order: orderInfo(k),
  }));
  // rim q already set
  // 8. hand -----------------------------------------------------------------------
  const vStrokes = outer ? vesselParts[0].strokes : coreParts[0].strokes;
  const vLen = vStrokes.reduce((s, st) => s + pathLen(st.F), 0);
  const vDur = vStrokes.reduce((s, st) => s + st.dur, 0);
  const speedRaw = vLen / vDur; // vessel radii per second
  const speed = clamp((speedRaw - 3) / (12 - 3), 0, 1);
  const heartStrokes = cores.flatMap((k) => k.strokes);
  const pressure = avg(heartStrokes.map((s) => s.press));
  const usedPen = raw.some((s) => s.pointerType === "pen");
  const hesitations = strokes.reduce((s, st) => s + st.hes, 0);
  const tremor = measureTremor(strokes.filter((s) => !s.isDot), Rpx);
  const overshoot = outer ? vesselParts[0].gap.overshoot : 0;

  // 9–10. interpret ------------------------------------------------------------------
  const sizeCm = (25 * Rpx) / (TUNE.armRadiusFrac * shortSide);
  const parse = buildParse({ outer, kind, vesselParts, coreParts, rimMarks, whole, speed, speedRaw, pressure, usedPen, hesitations, tremor, overshoot, sizeCm, strays, crownCore });
  const spell = interpret(parse, opts);
  // parts for overlay (fitted ideals in screen coords, y-down)
  const toScreen = (p) => ({ x: p[0], y: -p[1] });
  const parts = [];
  for (const v of vesselParts) {
    const ideal = [];
    for (let a = 0; a <= 360; a += 4) ideal.push(kind === "seat" ? squarePt(a, 0.9) : clock(a, 1));
    parts.push({ role: "vessel", label: `${kind} tier ${v.tier + 1}`, q: v.q, pts: ideal.map((p) => toScreen(add(app(v.fit.A, p), v.fit.c))) });
  }
  for (const k of coreParts) {
    const T = CORE_TEMPLATES[k.cat];
    const R = rotM(k.fit.th);
    const lines = T.strokes.map((st) => st.kind === "dot"
      ? { dot: toScreen(add(app(P, add(mul(app(R, st.pts[0]), k.fit.s), k.fit.t)), c)), r: st.r * k.fit.s * Rpx }
      : st.pts.map((p) => toScreen(add(app(P, add(mul(app(R, p), k.fit.s), k.fit.t)), c))));
    parts.push({ role: "core", cat: k.cat, label: CAT_NAME[k.cat], q: k.q, lines });
  }
  for (const m of rimMarks) {
    if (!m.fit) continue;
    const R = rotM(m.fit.th);
    const lines = m.template.strokes.map((st) => st.kind === "dot"
      ? { dot: toScreen(add(app(W, add(mul(app(R, st.pts[0]), m.fit.s), m.fit.t)), c)), r: st.r * m.fit.s * Rpx }
      : st.pts.map((p) => toScreen(add(app(W, add(mul(app(R, p), m.fit.s), m.fit.t)), c))));
    parts.push({ role: "rim", label: m.mark, q: m.q, lines });
  }
  const heartRegion = outer
    ? { c: toScreen(c), r: rIn * Rpx * 0.95 }
    : { c: toScreen(c), r: Rpx * 0.6 };
  const frame = { c: toScreen(c), W, Rpx };
  return { ok: true, parse, spell, readout: spell.readout, parts, heart: heartRegion, frame, notes: notes.concat(spell.notes) };
}

const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const mul2 = (A, s) => [[A[0][0] * s, A[0][1] * s], [A[1][0] * s, A[1][1] * s]];

// How much extra shear/stretch a core has beyond the whole-sigil transform (Law I vs flaw, §12.2)
function coreInconsistency(k, Wi, P, c) {
  if (k.cat === "lumen") return 0; // a circle with a dot: its affine shape is the ring's business
  const D = k.strokes.flatMap((s) => (s.isDot ? [s.c] : s.P)).map((p) => app(Wi, sub(p, c)));
  const T = CORE_TEMPLATES[k.cat].pts;
  // similarity fit in the canonical frame, then free affine; compare
  const sim = icpSimilarity(D, T, 0, { iters: 10 });
  const fa = icpAffine(D, T, { A: mul2(rotM(sim.th), sim.s), c: sim.t }, 10);
  const An = mul2(fa.A, 1 / Math.sqrt(Math.abs(det(fa.A))));
  return ellipseMismatch([[1, 0], [0, 1]], An);
}

function ellipseMismatch(Wn, An) {
  // compare the ellipses W Wᵀ and A Aᵀ (both unit-determinant): 0 when identical
  const M1 = mm(Wn, [[Wn[0][0], Wn[1][0]], [Wn[0][1], Wn[1][1]]]);
  const M2 = mm(An, [[An[0][0], An[1][0]], [An[0][1], An[1][1]]]);
  return Math.sqrt((M1[0][0] - M2[0][0]) ** 2 + 2 * (M1[0][1] - M2[0][1]) ** 2 + (M1[1][1] - M2[1][1]) ** 2) / 2;
}

// Decompose W = R(ρ) · [[a, b], [0, d]]  (doc flaw model: rotation · stretch · shear)
function decompose(W, Rpx) {
  const rho = Math.atan2(W[1][0], W[0][0]);
  const U = mm(rotM(-rho), W);
  const a = U[0][0], b = U[0][1], d = U[1][1];
  const s = Math.sqrt(Math.abs(a * d));
  return {
    rotation_deg: round(wrap180(-deg(rho)), 1), // clockwise positive
    shear_deg: round(deg(Math.atan(b / a)), 1),  // + leans right
    stretch: [round(a / s, 3), round(d / s, 3)],
    aspect: round(a / d, 3),
    radius_px: round(Rpx, 1),
  };
}
const round = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;

function findVessels(strokes) {
  const arcs = [], seats = [];
  for (const s of strokes) {
    if (s.isDot || s.bb.diag < 60) continue;
    const k = kasaCircle(s.P);
    if (!k || k.R < 30) continue;
    const angs = s.P.map((p) => deg(Math.atan2(p[1] - k.c[1], p[0] - k.c[0])));
    const cover = 360 - maxAngularGap(angs);
    const corners = countCorners(s.P, k.R);
    let fc = null;
    if (cover > 180) fc = fitAffineAnalytic(s.P, nearestCircle, [[k.R, 0], [0, k.R]], k.c, 15);
    if (corners >= 2 && cover > 180) {
      // compare circle vs square affine fits (a seat with a wide mouth may show only 2 corners)
      const h = Math.max(s.bb.w, s.bb.h) / 2 / 0.9;
      const fs = fitAffineAnalytic(s.P, nearestSquare, [[h, 0], [0, h]], k.c, 15);
      const need = corners >= 3 ? 1 : 0.6;
      if (fs.err < need * fc.err) { seats.push({ kind: "seat", strokes: [s], c: fs.c, R: Math.sqrt(Math.abs(det(fs.A))), cover }); continue; }
    }
    const ellipseOk = fc && fc.err / Math.sqrt(Math.abs(det(fc.A))) < 0.06;
    if ((k.resid < 0.13 || ellipseOk) && cover >= 40 && cover / 360 * 2 * Math.PI * k.R < pathLen(s.P) * 1.6) arcs.push({ s, k: ellipseOk ? { ...k, c: fc.c, R: Math.sqrt(Math.abs(det(fc.A))) } : k, cover });
  }
  // group arcs into rings: same centre & radius
  const groups = [];
  for (const a of arcs.sort((x, y) => y.k.R - x.k.R)) {
    const g = groups.find((g) => dist(g.c, a.k.c) < 0.2 * g.R && Math.abs(a.k.R / g.R - 1) < 0.12);
    if (g) { g.arcs.push(a); } else groups.push({ c: a.k.c, R: a.k.R, arcs: [a] });
  }
  const rings = [];
  for (const g of groups) {
    const pts = g.arcs.flatMap((a) => a.s.P);
    const k = kasaCircle(pts);
    const angs = pts.map((p) => deg(Math.atan2(p[1] - k.c[1], p[0] - k.c[0])));
    const cover = 360 - maxAngularGap(angs);
    if (cover >= 190) rings.push({ kind: "ring", strokes: g.arcs.map((a) => a.s).sort((x, y) => x.id - y.id), c: k.c, R: k.R, cover });
  }
  return rings.concat(seats);
}
function maxAngularGap(angs) {
  const a = angs.map(wrap360).sort((x, y) => x - y);
  let g = 360 - a[a.length - 1] + a[0];
  for (let i = 1; i < a.length; i++) g = Math.max(g, a[i] - a[i - 1]);
  return g;
}
function countCorners(P, R) {
  const Q = resample(P, Math.max(4, R * 0.08));
  const k = 2, turn = [];
  for (let i = k; i < Q.length - k; i++) {
    const a = sub(Q[i], Q[i - k]), b = sub(Q[i + k], Q[i]);
    turn.push([i, Math.abs(wrap180(deg(Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]))))]);
  }
  let n = 0, last = -99;
  for (let j = 0; j < turn.length; j++) {
    const [i, t] = turn[j];
    if (t < 50) continue;
    const isMax = (j === 0 || turn[j - 1][1] <= t) && (j === turn.length - 1 || turn[j + 1][1] < t);
    if (isMax && i - last > 3) { n++; last = i; }
  }
  return n;
}

function measureGap(vStrokes, toF, kind) {
  // angles in the canonical frame (crown up), so the gap's clock position is meaningful
  const pts = vStrokes.flatMap((s) => s.P.map(toF));
  const angs = pts.map(clockOf).sort((a, b) => a - b);
  let g = 360 - angs[angs.length - 1] + angs[0], at = wrap360((angs[angs.length - 1] + angs[0] + 360) / 2);
  for (let i = 1; i < angs.length; i++) if (angs[i] - angs[i - 1] > g) { g = angs[i] - angs[i - 1]; at = (angs[i] + angs[i - 1]) / 2; }
  // direction: total clockwise sweep
  let sweep = 0;
  for (const s of vStrokes) {
    const F = s.P.map(toF);
    for (let i = 1; i < F.length; i++) sweep += wrap180(clockOf(F[i]) - clockOf(F[i - 1]));
  }
  const gEff = Math.max(0, g - TUNE.noiseFloorDeg);
  return {
    raw_deg: round(g, 1), gap_deg: round(gEff, 1), at_clock: round(wrap360(at), 0),
    sealed: gEff < TUNE.sealedDeg, dir: sweep >= 0 ? "cw" : "ccw",
    overshoot: round(Math.max(0, Math.abs(sweep) - 360), 0),
  };
}

function measureTremor(strokes, Rpx) {
  // high-frequency residual: distance to a moving-average smoothed copy
  let e = 0, n = 0;
  for (const s of strokes) {
    const P = resample(s.P, 2);
    const w = 4;
    for (let i = w; i < P.length - w; i++) {
      let x = 0, y = 0;
      for (let k = -w; k <= w; k++) { x += P[i + k][0]; y += P[i + k][1]; }
      e += dist(P[i], [x / (2 * w + 1), y / (2 * w + 1)]) ** 2; n++;
    }
  }
  return n ? round(Math.sqrt(e / n) / Rpx, 4) : 0;
}

function orderInfo(k) {
  // stroke order (§6): only meaningful for multi-stroke cores; v1 just reports it
  return k.strokes.length > 1 ? "drawn" : "single stroke";
}

// ---------------------------------------------------------------------------
// rim (v1: barb, lance, spoke, bead, bar)
// ---------------------------------------------------------------------------
function readRim(cands, kind, strays, notes) {
  const out = [];
  const boundaryDist = (p) => norm(p) - vesselBoundary(kind, clockOf(p), 1);
  const lines = [];
  for (const s of cands) {
    if (s.isDot) {
      const d = boundaryDist(s.Fc);
      if (d > -0.05 && d < 0.5) out.push(markFromGroup([s], "bead", kind));
      else strays.push({ s, where: "outside" });
      continue;
    }
    s.anchored = (() => { const dmin = Math.min(...s.F.map(boundaryDist)); return dmin > -0.25 && dmin < 0.3; })();
    lines.push(s);
  }
  // strokes that touch each other form one mark (a barb's head meets its stem)
  const parent = lines.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const minDist = (a, b) => { let m = Infinity; for (const p of a.F) { const [, d2] = nearest(p, b.F); m = Math.min(m, d2); } return Math.sqrt(m); };
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    if (minDist(lines[i], lines[j]) < 0.07) parent[find(i)] = find(j);
  }
  const byRoot = new Map();
  lines.forEach((s, i) => { const r = find(i); if (!byRoot.has(r)) byRoot.set(r, []); byRoot.get(r).push(s); });
  const groups = [];
  for (const g of byRoot.values()) {
    if (g.some((s) => s.anchored)) groups.push(g);
    else for (const s of g) strays.push({ s, where: centroid(s.F)[1] < -1 ? "below (sill: not in v1)" : "outside" });
  }
  for (const g of groups) {
    const m = classifyRim(g, kind);
    if (m.mark === "stray") { strays.push(...g.map((s) => ({ s, where: "rim" }))); notes.push("An unrecognised rim mark was ignored."); }
    else out.push(m);
  }
  return out.sort((a, b) => a.clock - b.clock);
}
function classifyRim(g, kind) {
  const pts = g.flatMap((s) => s.F);
  const ctr = centroid(pts);
  const theta = clockOf(ctr);
  const u = clock(theta, 1), t = [Math.cos(rad(theta)), -Math.sin(rad(theta))];
  const b = vesselBoundary(kind, theta, 1);
  const A = pts.map((p) => p[0] * u[0] + p[1] * u[1] - b), Tw = pts.map((p) => p[0] * t[0] + p[1] * t[1]);
  const amax = Math.max(...A), amin = Math.min(...A), dU = amax - amin, dT = Math.max(...Tw) - Math.min(...Tw);
  const head = headSpread(pts, A, amin, dU);
  let mark;
  if (dT > 1.4 * dU && dU < 0.14) mark = "bar";
  else if (dU > 0.15 && dU < 1.3 && head > Math.max(0.09, 0.2 * Math.min(dU, 0.5))) mark = "barb";
  else if (dU >= 0.45) mark = "lance";
  else if (dU > 0.05) mark = "spoke";
  else mark = "stray";
  if (mark === "stray") return { mark };
  const m = markFromGroup(g, mark, kind, theta);
  if (mark === "lance") {
    m.length = round(dU / 1, 2); // in vessel radii
    const outerHalf = Tw.filter((_, i) => A[i] > amin + dU / 2);
    const bendW = avg(outerHalf) - avg(Tw.filter((_, i) => A[i] < amin + 0.15 * dU));
    m.bend = round(bendW / Math.max(dU, 0.01), 2); // + = toward clockwise side
  }
  if (m.eps > 0.45) return { mark: "stray" };
  return m;
}
// A barb's head, measured at its tip: how far the ink near the tip strays sideways from the
// stem's own direction. Independent of stem length, of a one-sided or separate head, and of
// a mark that leans off the radial (all of which a lance can't fake: it stays on its line).
function headSpread(pts, A, amin, dU) {
  const inner = pts.filter((_, i) => A[i] < amin + 0.6 * dU);
  if (inner.length < 3) return 0;
  const c = centroid(inner);
  let sxx = 0, sxy = 0, syy = 0;
  for (const p of inner) { const d = sub(p, c); sxx += d[0] * d[0]; sxy += d[0] * d[1]; syy += d[1] * d[1]; }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const perp = [-Math.sin(ang), Math.cos(ang)];
  let ti = 0;
  for (let i = 1; i < A.length; i++) if (A[i] > A[ti]) ti = i;
  const tip = pts[ti], reach = Math.max(0.22, 0.3 * dU);
  let lo = 0, hi = 0;
  for (const p of pts) {
    if (dist(p, tip) > reach) continue;
    const w = (p[0] - tip[0]) * perp[0] + (p[1] - tip[1]) * perp[1];
    lo = Math.min(lo, w); hi = Math.max(hi, w);
  }
  return hi - lo;
}

function markFromGroup(g, mark, kind, theta = null) {
  const pts = g.flatMap((s) => (s.isDot ? [s.Fc] : s.F));
  const th = theta ?? clockOf(centroid(pts));
  const r0 = vesselBoundary(kind, th, 1) + 0.04;
  let tpl = rimTemplate(mark, th, r0);
  if (mark === "barb") tpl = barbTemplate(g, th, r0, kind);
  let fit = null, eps = 0;
  if (mark === "bead") {
    const c = centroid(pts), tc = tpl.pts[0];
    fit = { s: 1, th: 0, t: sub(c, tc), eps: 0 };
  } else {
    const D = g.flatMap((s) => resample(s.F, 0.012));
    // fit in a frame centred on the template, rotation free
    fit = icpSimilarity(D, tpl.pts, 0, { iters: 12 });
    eps = fit.eps / Math.max(RIM_EXTENT[mark] / 2, 0.08);
  }
  return {
    mark, clock: round(th, 0), eps, template: tpl, fit, strokes: g,
    q: mark === "bead" ? 1 : null,
  };
}

// ---------------------------------------------------------------------------
// parse tree (§11.2 shape) and interpretation (§11.3)
// ---------------------------------------------------------------------------
function buildParse(x) {
  const { outer, kind, vesselParts, coreParts, rimMarks, whole, speed, speedRaw, pressure, usedPen, hesitations, tremor, overshoot, sizeCm, strays, crownCore } = x;
  const noise = TUNE.noisePx / whole.radius_px;
  for (const m of rimMarks) {
    if (m.q == null) {
      const compR = Math.max(RIM_EXTENT[m.mark] / 2, 0.08);
      m.q = 1 - smoothstep(TUNE.qPlateau, TUNE.qZero, Math.max(0, m.eps - noise / compR));
    }
  }
  const totalArea = coreParts.reduce((s, k) => s + k.area, 0) || 1;
  const outerV = vesselParts[0];
  const gapV = vesselParts.reduce((g, v) => (v.gap.gap_deg > (g?.gap.gap_deg ?? -1) ? v : g), null);
  return {
    anchor: { kind: "air", note: "demo: the page faces the viewer; screen-up is world-up" },
    vessel: outer ? {
      kind, tiers: vesselParts.length,
      direction: vesselParts.map((v) => v.dir),
      gap_deg: gapV.gap.gap_deg, gap_clock: gapV.gap.at_clock, sealed: gapV.gap.sealed,
      tier_offset: round(Math.max(0, ...vesselParts.map((v) => v.centreOffset)), 3),
      spacing: vesselParts.slice(1).map((v, i) => round(v.rPx / vesselParts[i].rPx, 2)),
      q: round(Math.min(...vesselParts.map((v) => v.q)), 2),
      tiers_q: vesselParts.map((v) => round(v.q, 2)),
    } : { kind: "none" },
    heart: coreParts.map((k) => ({
      core: k.cat, area: round(k.area / totalArea, 2), q: round(k.q, 2),
      crown_deg: CORE_SYM[k.cat] === 0 ? null : round(k.crown, 0),
      offset: round(norm(k.centreL), 3), offset_clock: round(clockOf(k.centreL), 0),
      topology: k.topo, topology_ok: k.topoMatch, confidence: round(k.confidence, 2), runner_up: k.runnerUp,
    })),
    rim: rimMarks.map((m) => ({ mark: m.mark, clock: m.clock, q: round(m.q, 2), ...(m.mark === "lance" ? { length: m.length, bend: m.bend } : {}) })),
    sill: [],
    whole: {
      ...whole, crown_from: crownCore.cat,
      speed: round(speed, 2), speed_radii_per_s: round(speedRaw, 1),
      pressure: round(pressure, 2), pressure_source: usedPen ? "pencil" : "default 0.5 (finger)",
      hesitations, tremor, overshoot_deg: overshoot, size_cm: round(sizeCm, 1),
    },
    strays: strays.map((s) => ({ where: s.where })),
  };
}

export function interpret(parse, opts = {}) {
  const notes = [];
  const v = parse.vessel, h = parse.heart, w = parse.whole;
  const kind = v.kind;
  const tiers = kind === "none" ? 1 : v.tiers;
  // 1. VESSEL
  const persistence = kind === "seat" ? "Hold" : "Release";
  const dirs = kind === "none" ? [] : v.direction;
  const polarity = !dirs.length ? "Outflow" : dirs.every((d) => d === "cw") ? "Outflow" : dirs.every((d) => d === "ccw") ? "Inflow" : "Turning";
  let L = kind === "none" ? TUNE.rawLeak : Math.min(1, v.gap_deg * TUNE.leakPerDeg);
  const isRime = h.some((k) => k.core === "rime");
  if (isRime && kind !== "none" && L > 0) { L /= 2; notes.push("Rime is viscous: its leak is halved."); }
  const mouth = kind !== "none" && v.gap_deg >= TUNE.mouthDeg;
  // 2. HEART
  const cats = h.map((k) => k.core);
  const uniq = [...new Set(cats)];
  let payloadName, blend = {}, compound = null, twin = false, rawBlend = false;
  for (const k of h) blend[k.core] = round((blend[k.core] || 0) + k.area, 2);
  if (uniq.length === 1) {
    payloadName = CAT_NAME[uniq[0]];
    twin = cats.length === 2;
    if (cats.length >= 3) rawBlend = true;
  } else if (uniq.length === 2 && cats.length === 2) {
    const key = uniq.slice().sort().join("+");
    compound = COMPOUNDS[key];
    payloadName = compound ? compound[0] : uniq.map((c) => CAT_NAME[c]).join("–");
  } else {
    rawBlend = true;
    payloadName = "Raw blend (" + uniq.map((c) => CAT_NAME[c]).join("–") + ")";
  }
  // 3. FORE
  const forms = parse.rim.filter((m) => m.mark === "barb" || m.mark === "lance");
  const primary = forms.slice().sort((a, b) => Math.abs(wrap180(a.clock)) - Math.abs(wrap180(b.clock)))[0];
  const foreAt = primary ? primary.clock : 0;
  const sectorOf = (cl) => {
    const r = wrap180(cl - foreAt);
    if (Math.abs(r) <= 45) return "fore";
    if (Math.abs(r) >= 135) return "aft";
    return r > 0 ? "flank-right" : "flank-left";
  };
  // 4. CARRIER (§8.3)
  const carriers = [];
  const formsAll = forms.length ? forms : [null];
  for (const f of formsAll) {
    let c;
    if (mouth) c = kind === "seat" ? "fountain" : "cone";
    else if (!f) c = kind === "seat" ? "ward" : "burst";
    else if (f.mark === "barb") c = kind === "seat" ? "sentinel" : "projectile";
    else c = kind === "seat" ? "sustained" : "beam";
    const base = f?.mark === "barb" ? "projectile" : f?.mark === "lance" ? (kind === "seat" ? "sustained" : "beam") : (kind === "seat" ? "ward" : "burst");
    const car = { kind: c, from: f, baseKind: mouth ? base : c };
    if (f?.mark === "barb") {
      let beta = wrap180(f.clock);
      if (Math.abs(beta) <= 10) beta = 0;
      car.curve = round(Math.sin(rad(beta)), 2);
      car.loft = round(Math.max(0, -Math.cos(rad(beta))), 2);
    }
    if (f?.mark === "lance") {
      car.range_m = round(6 * f.length, 1);
      // sweep (§8.1): a bent lance sweeps toward its bend; the fore lance's own position
      // sweeps toward its side, like a barb's curve: strength sin(β), dead zone ±10° at the crown
      let k = Math.abs(f.bend) > 0.08 ? Math.sign(f.bend) : 0;
      if (f === primary) {
        let beta = wrap180(f.clock);
        if (Math.abs(beta) <= 10) beta = 0;
        k += Math.sin(rad(beta));
      }
      k = round(clamp(k, -1, 1), 2);
      if (k) { car.sweep_k = k; car.sweep = `sweeps ${k > 0 ? "right" : "left"}`; }
    }
    carriers.push(car);
  }
  // 5. MODIFIERS (§8.2)
  const groups = {};
  for (const m of parse.rim.filter((m) => !(m.mark === "barb" || m.mark === "lance"))) {
    let sec = sectorOf(m.clock);
    const role = sec.startsWith("flank") ? "flank" : sec;
    const key = m.mark + "@" + role;
    (groups[key] ||= { mark: m.mark, sector: role, n: 0, clocks: [] });
    groups[key].n++;
    groups[key].clocks.push(m.clock);
  }
  const mods = Object.values(groups);
  let overload = mods.some((g) => g.n > TUNE.maxPerSector) || tiers > TUNE.maxTiers || cats.length > 3;
  const behaviors = [];
  let shots = 1, spread = 0, speedMul = 1;
  for (const g of mods) {
    const n = g.n;
    if (g.mark === "spoke") {
      if (g.sector === "fore") {
        shots += n;
        const cl = g.clocks.map((c) => wrap180(c - foreAt));
        if (primary) cl.push(0);
        spread = Math.round(Math.max(...cl) - Math.min(...cl));
        behaviors.push({ kind: "split", n, text: `fore Spoke×${n}: split into ${shots} (spread ${spread}°)` });
      } else if (g.sector === "aft") behaviors.push({ kind: "shatter", n, text: `aft Spoke×${n}: shatters into ${n + 1} fragments` });
      else behaviors.push({ kind: "widen", n, text: `flank Spoke×${n}: ${30 * n}% wider` });
    } else if (g.mark === "bead") {
      if (g.sector === "fore") behaviors.push({ kind: "echo", n, text: `fore Bead×${n}: echoes ${n}× (0.4 s apart, 70% each)` });
      else if (g.sector === "aft") behaviors.push({ kind: "pulse", n, text: `aft Bead×${n}: pulses ${n}× (1 s apart)` });
      else behaviors.push({ kind: "orbit", n, text: `flank Bead×${n}: ${n} orbiting mote${n > 1 ? "s" : ""}` });
    } else if (g.mark === "bar") {
      if (g.sector === "fore") { speedMul *= Math.pow(0.75, n); behaviors.push({ kind: "brace", n, text: `fore Bar×${n}: braced (−${25 * n}% speed, +50% knockback)` }); }
      else if (g.sector === "aft") behaviors.push({ kind: "stagger", n, text: `aft Bar×${n}: staggers (knockback ×${round(1.5 ** n, 2)})` });
      else behaviors.push({ kind: "wall", n, text: `flank Bar×${n}: ${carriers.some((c) => c.kind === "burst") ? "burst becomes a line" : carriers.some((c) => c.kind === "ward") ? "ward becomes a long wall" : "stretched sideways into a wall"}` });
    }
  }
  if (shots > 1) for (const c of carriers) if (c.kind === "projectile" || c.kind === "sentinel" || c.kind === "beam") { c.count = shots; c.spread_deg = spread; }
  // 8. MEASURE (§12.2)
  const shear = w.shear_deg;
  const deflect = Math.abs(shear) <= TUNE.shearDead ? 0 : clamp(TUNE.shearGain * shear, -TUNE.shearCap, TUNE.shearCap);
  const isLumen = cats.length && cats.every((c) => c === "lumen");
  let rot = w.rotation_deg;
  if (cats.includes("rime") && w.crown_from === "rime") rot = clamp(rot, -30, 30);
  const spin = isLumen || Math.abs(rot) <= TUNE.rotDead ? 0 : rot;
  let aspect = w.aspect;
  const shape = aspect > TUNE.stretchDead[1] ? "wide" : aspect < TUNE.stretchDead[0] ? "long" : "even";
  aspect = clamp(aspect, ...TUNE.stretchCap);
  // §12.4 hand
  const hh = 2 * w.speed - 1; // −1 cold … +1 hot
  const emberHot = cats.includes("ember"), bloomCold = cats.includes("bloom");
  let handPower = 1;
  if (bloomCold && !emberHot) handPower = hh < 0 ? 1 + 0.1 * -hh : 1;
  else handPower = hh > 0 ? 1 + (emberHot ? 0.2 : 0.1) * hh : 1;
  const launch = (hh > 0 ? 1 + 0.4 * hh : 1 + 0.3 * hh) * speedMul * (1 + 0.1 * (opts.strikeForce || 0));
  const temperament = hh > 0.33 ? "hot" : hh < -0.33 ? "cold" : "even";
  // Q (§12.3)
  const vq = kind === "none" ? 1 : v.q;
  const others = [...h.map((k) => ({ q: k.q, w: 2 })), ...parse.rim.map((m) => ({ q: m.q, w: 1 }))];
  const wm = others.reduce((s, o) => s + o.q * o.w, 0) / (others.reduce((s, o) => s + o.w, 0) || 1);
  let Q = Math.min(vq, wm);
  if (rawBlend) Q = Math.min(Q, 0.8);
  if (overload) { Q = Math.min(Q, 0.5); notes.push("Overload: too many tiers, cores or marks in one sector. Q is capped at 0.5."); }
  const allParts = [
    ...(kind === "none" ? [] : (v.tiers_q || [v.q]).map((q, i) => ({ name: `${kind} tier ${i + 1}`, q }))),
    ...h.map((k) => ({ name: CAT_NAME[k.core], q: k.q })),
    ...parse.rim.map((m) => ({ name: `${m.mark}@${m.clock}°`, q: m.q })),
  ];
  const worst = allParts.slice().sort((a, b) => a.q - b.q)[0];
  const stamp = overload ? (Q < TUNE.fizzle ? "Fizzle" : "Unstable") : Q >= TUNE.masterwork ? "Masterwork" : Q >= 0.8 ? "Clean" : Q >= 0.5 ? "Rough" : Q >= TUNE.fizzle ? "Unstable" : "Fizzle";
  const fizzle = Q < TUNE.fizzle;
  // 9. BUDGET (§14.2)
  const r = w.size_cm;
  const sizeF = Math.pow(r / 25, 1.5);
  const sizeClass = r < 15 ? "Palm" : r <= 40 ? "Arm" : r <= 90 ? "Body" : "Grand";
  const marks = parse.rim.filter((m) => !(m.mark === "barb" || m.mark === "lance")).length;
  const p = w.pressure;
  const pressCost = 0.8 + 0.4 * p;
  const pressStrength = cats.includes("force") ? 0.6 + 0.8 * p : pressCost;
  const twinCost = twin ? 1.5 : 1, twinPow = twin ? 1.3 : 1;
  const turning = polarity === "Turning" ? 1.25 : 1;
  const eta = 0.5 + 0.5 * Q;
  const masterF = Q >= TUNE.masterwork ? 1.15 : 1;
  const base = Math.max(...carriers.map((c) => BASE[c.baseKind] ?? 20));
  const costMul = sizeF * Math.pow(TUNE.tierCost, tiers - 1) * (1 + TUNE.tax * marks) * pressCost * twinCost * turning;
  const drainTotal = fizzle ? 0 : (base * costMul) / eta;
  const P0 = base * sizeF * Math.pow(TUNE.tierCeil, tiers - 1) * Math.pow(Q, 1.5) * masterF * pressStrength * twinPow * handPower;
  const potency = fizzle ? 0 : P0 * (1 - L);
  const spray = fizzle ? 0 : P0 * L * TUNE.sprayEff;
  const perCarrier = potency / carriers.length;
  const perShot = perCarrier / shots;
  const upkeepKinds = carriers.filter((c) => UPKEEP[c.kind]);
  const upkeep = fizzle ? 0 : upkeepKinds.reduce((s, c) => s + UPKEEP[c.kind], 0) * sizeF * Math.pow(TUNE.tierCost, tiers - 1);
  const drain = {};
  for (const k of h) drain[RESOURCE[k.core]] = round((drain[RESOURCE[k.core]] || 0) + drainTotal * k.area, 1);
  // room: the Old Forge (§14.3)
  const FORGE = { Heat: 400, Moisture: 120, Surge: 250, "Moving air": 60, Light: 180, Growth: 20, Ley: 40 };
  const casts = Object.entries(drain).map(([res, d]) => (d > 0 ? FORGE[res] / d : Infinity));
  const castsInForge = Math.floor(Math.min(...casts));
  // payload verbs
  const verb = uniq.length === 1 ? POLARITY_VERB[uniq[0]][polarity === "Inflow" ? 1 : 0] : compound ? compound[1] : "";
  // 10. READOUT (§11.4)
  const tierWord = tiers <= 1 ? "" : tiers === 2 ? "two-tier " : tiers === 3 ? "three-tier " : `${tiers}-tier `;
  const vesselText = kind === "none" ? "no vessel (raw: 50% sprays all round)" :
    `${tierWord}${kind === "ring" ? "Ring" : "Seat"}, ${polarity}, ${v.sealed ? "sealed" : mouth ? `Mouth ${Math.round(v.gap_deg)}° at ${clockName(v.gap_clock)}` : `gap ${Math.round(v.gap_deg)}° at ${clockName(v.gap_clock)} (leaks ${Math.round(L * 100)}%)`}`;
  const carrierText = carriers.map((c) => {
    let s = CARRIER_NAME[c.kind];
    if (c.count > 1) s += ` ×${c.count}`;
    const extra = [];
    if (c.curve) extra.push(c.loft > 0.5 ? "lobbed" : `curves ${c.curve > 0 ? "right" : "left"}`);
    else if (c.loft) extra.push("lobbed");
    if (c.range_m) extra.push(`range ${c.range_m} m`);
    if (c.sweep) extra.push(c.sweep);
    return `**${s}**${extra.length ? " (" + extra.join(", ") + ")" : ""}`;
  }).join(" + ");
  const blendText = uniq.length > 1 ? ` (${h.map((k) => `${CAT_NAME[k.core]} ${Math.round(k.area * 100)}`).join(" / ")})` : twin ? " (twin cores)" : "";
  const aimBits = [];
  if (deflect) aimBits.push(`aim ${deflect > 0 ? "+" : ""}${Math.round(deflect)}° ${deflect > 0 ? "right" : "left"} (shear ${Math.round(shear)}°)`);
  if (spin) aimBits.push(`spin ${Math.round(spin)}°`);
  if (shape !== "even") aimBits.push(`${shape} (stretch ${aspect.toFixed(2)})`);
  const off = h[0]?.offset || 0;
  if (h.length === 1 && off > TUNE.offsetDead) aimBits.push(`biased toward ${clockName(h[0].offset_clock)}`);
  const costText = fizzle ? "nothing spent" : Object.entries(drain).map(([res, d]) => `${Math.round(d)} ${res}`).join(" + ") + (upkeep ? `, then ${round(upkeep, 1)}/s` : "");
  const readout = [
    `**${payloadName}**${blendText}`,
    vesselText,
    carrierText,
    ...behaviors.map((b) => b.text),
    ...aimBits,
    `Q ${Q.toFixed(2)} **${stamp}**`,
    `cost ${costText}`,
  ].join(" · ");
  if (L > 0 && kind !== "none" && !fizzle) notes.push(`Leak: ${Math.round(L * 100)}% leaves through the gap at ${clockName(v.gap_clock)} as spray (${polarity === "Inflow" ? "backward, toward you" : "forward"}).`);
  if (stamp === "Unstable" || stamp === "Fizzle" || stamp === "Rough") notes.push(`Weakest part: ${worst.name} (q ${worst.q.toFixed(2)}).`);
  if (w.hesitations) notes.push(`${w.hesitations} hesitation${w.hesitations > 1 ? "s" : ""}: +${(0.1 * w.hesitations).toFixed(1)} s release jitter.`);
  if (w.overshoot_deg > 10) notes.push(`Overshoot of ${w.overshoot_deg}° at the closure: stray sparks there (5% power).`);
  // what the heart is made of, and which laws of the mixture it sets off (substance.js, SDS §24.4)
  const substance = predictLaws(mixOf(parse), polarity);
  if (!fizzle && (uniq.length > 1 || polarity !== "Outflow")) notes.push("Laws: " + substance.laws.map((l) => `${l.law} (${l.text})`).join("; ") + ".");
  return {
    name: payloadName, verb, polarity, persistence, stamp, Q: round(Q, 3), fizzle,
    substance: { laws: substance.laws.map((l) => l.law), H: round(substance.H, 2), phase: substance.phase },
    carriers: carriers.map((c) => ({ kind: c.kind, count: c.count || 1, spread_deg: c.spread_deg || 0, curve: c.curve || 0, loft: c.loft || 0, sweep: c.sweep_k || 0, range_m: c.range_m, speed: round(launch, 2) })),
    payload: { compound: compound ? compound[0].toLowerCase() : null, blend, polarity: polarity.toLowerCase(), potency: round(potency, 1), per_shot: round(perShot, 1) },
    behaviors,
    aim: { deflect_deg: round(deflect, 1), spin_deg: spin, shape, aspect },
    leak: { fraction: round(L, 3), spray_potency: round(spray, 1), mouth },
    drain, upkeep_per_s: round(upkeep, 2),
    size: { cm: w.size_cm, class: sizeClass, factor: round(sizeF, 2) },
    hand: { temperament, launch_speed: round(launch, 2), power: round(handPower, 2) },
    quality: { Q: round(Q, 3), stamp, worst_part: worst?.name, eta: round(eta, 3), power_mult: round(Math.pow(Q, 1.5) * masterF, 3) },
    forge: { castsBeforeEmpty: Number.isFinite(castsInForge) ? castsInForge : null },
    readout, notes, parts: allParts,
  };
}
const CARRIER_NAME = {
  projectile: "Projectile", beam: "Beam", burst: "Burst", cone: "Cone", ward: "Ward / Field",
  sentinel: "Sentinel", sustained: "Sustained beam", fountain: "Fountain",
};
function clockName(cl) {
  const h = Math.round(wrap360(cl) / 30) % 12;
  return `${h === 0 ? 12 : h} o'clock`;
}

// Expected reading of a spec (for guide comparison): what a perfect drawing should parse to.
export function expectedFromSpec(spec) {
  const kind = spec.vessel;
  const tiers = kind === "none" ? 0 : spec.tiers || 1;
  const dirs = Array.isArray(spec.direction) ? spec.direction : Array(tiers).fill(spec.direction || "cw");
  const cores = spec.cores.map((c) => c[0]);
  return {
    vessel: kind, tiers, polarity: !tiers ? "Outflow" : dirs.every((d) => d === "cw") ? "Outflow" : dirs.every((d) => d === "ccw") ? "Inflow" : "Turning",
    gap: !spec.gap || kind === "none" ? "sealed" : spec.gap[1] >= TUNE.mouthDeg ? "mouth" : "leak",
    cores: cores.slice().sort(), rim: (spec.rim || []).map((m) => m[0]).sort(),
  };
}
export function summarize(result) {
  const p = result.parse;
  return {
    vessel: p.vessel.kind, tiers: p.vessel.kind === "none" ? 0 : p.vessel.tiers, polarity: result.spell.polarity,
    gap: p.vessel.kind === "none" ? "sealed" : p.vessel.sealed ? "sealed" : p.vessel.gap_deg >= TUNE.mouthDeg ? "mouth" : "leak",
    cores: p.heart.map((k) => k.core).sort(), rim: p.rim.map((m) => m.mark).sort(),
  };
}
