// sigil.js — the sigil spec model and its ideal geometry.
// A JavaScript port of tools/sigil_render.py (the generator behind every figure in
// docs/SIGIL_SYSTEM.md), restricted to the v1 demo vocabulary.
//
// Conventions (same as the Python renderer):
//   * Sigil-local units: the innermost vessel has radius 1. y points UP.
//   * Clock angles: 0 deg = fore (12 o'clock), increasing clockwise.

export const CORES = ["ember", "rime", "force", "gale", "lumen", "bloom", "span"];
export const V1_RIM = ["barb", "lance", "spoke", "bead", "bar"];
export const FORM_MARKS = ["barb", "lance"];
export const MODIFIER_MARKS = ["spoke", "bead", "bar"];

export const CAT = {
  ember: "#d4532a", rime: "#2f9fd6", force: "#4d5fb8", gale: "#3fa592",
  lumen: "#d9a514", bloom: "#4f9a34", span: "#9a4fcb", none: "#8a7a66",
};
export const CAT_NAME = {
  ember: "Ember", rime: "Rime", force: "Force", gale: "Gale",
  lumen: "Lumen", bloom: "Bloom", span: "Span",
};
export const RESOURCE = {
  ember: "Heat", rime: "Moisture", force: "Surge", gale: "Moving air",
  lumen: "Light", bloom: "Growth", span: "Ley",
};

export const CORE_SCALE = 1.3;
const rad = (d) => (d * Math.PI) / 180;

export function clock(theta, r = 1) {
  const t = rad(theta);
  return [r * Math.sin(t), r * Math.cos(t)];
}
export function tangentCw(theta) {
  const t = rad(theta);
  return [Math.cos(t), -Math.sin(t)];
}
export function linspace(a, b, n) {
  if (n <= 1) return [a];
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}
function arc(r, a0, a1, step = 2, c = [0, 0]) {
  const n = Math.max(2, Math.floor(Math.abs(a1 - a0) / step) + 1);
  return linspace(a0, a1, n).map((a) => {
    const p = clock(a, r);
    return [c[0] + p[0], c[1] + p[1]];
  });
}
export function squarePt(theta, h) {
  const v = clock(theta, 1);
  const m = Math.max(Math.abs(v[0]), Math.abs(v[1]));
  return [(v[0] / m) * h, (v[1] / m) * h];
}
function squareArc(h, a0, a1, step = 1) {
  const n = Math.max(2, Math.floor(Math.abs(a1 - a0) / step) + 1);
  return linspace(a0, a1, n).map((a) => squarePt(a, h));
}

const line = (pts, extra = {}) => ({ kind: "line", pts, ...extra });
const dot = (c, r, extra = {}) => ({ kind: "dot", pts: [c], r, ...extra });

// ---------------------------------------------------------------------------
// core glyphs — canonical stroke order
// ---------------------------------------------------------------------------
export function glyph(cat, scale = 1, offset = [0, 0], rot = 0) {
  const raw = [];
  if (cat === "ember") {
    raw.push([[-0.32, -0.2], [-0.21, 0.17], [-0.1, -0.06], [0.0, 0.32], [0.1, -0.06], [0.21, 0.17], [0.32, -0.2]]);
  } else if (cat === "rime") {
    for (const a of [0, 60, 120]) {
      const p = clock(a, 0.32);
      raw.push([p, [-p[0], -p[1]]]);
    }
  } else if (cat === "force") {
    raw.push([0, 120, 240, 360].map((a) => clock(a, 0.32)));
  } else if (cat === "gale") {
    for (const y0 of [0.1, -0.1]) {
      raw.push(linspace(-0.32, 0.32, 40).map((x) => [x, y0 + 0.07 * Math.sin((2 * Math.PI * (x + 0.32)) / 0.32)]));
    }
  } else if (cat === "lumen") {
    raw.push(arc(0.22, 0, 360, 6));
    raw.push({ dot: [0, 0], r: 0.045 });
  } else if (cat === "bloom") {
    raw.push([[0, -0.33], [0, 0.33]]);
    raw.push(linspace(-0.22, 0.22, 30).map((x) => [x, -0.03 + 6.8 * x * x]));
  } else if (cat === "span") {
    raw.push(arc(0.1, 0, 360, 10, [-0.22, 0]));
    raw.push([[-0.12, 0], [0.12, 0]]);
    raw.push(arc(0.1, 0, 360, 10, [0.22, 0]));
  } else throw new Error("unknown core " + cat);

  const r = rad(-rot); // rot > 0 = clockwise
  const c = Math.cos(r), s = Math.sin(r);
  const T = (p) => {
    const x = p[0] * scale, y = p[1] * scale;
    return [c * x - s * y + offset[0], s * x + c * y + offset[1]];
  };
  return raw.map((st) =>
    st.dot ? dot(T(st.dot), st.r * scale, { role: "core", cat }) : line(st.map(T), { role: "core", cat })
  );
}

// ---------------------------------------------------------------------------
// rim marks (v1): placed outside the outermost vessel at clock angle theta
// ---------------------------------------------------------------------------
export const RIM_EXTENT = { barb: 0.42, lance: 1.0, spoke: 0.2, bead: 0.17, bar: 0.12 };

export function rimMark(kind, theta, r0, opts = {}) {
  const length = opts.length ?? 1.0, bend = opts.bend ?? 0.0;
  const u = clock(theta, 1), t = tangentCw(theta);
  const P = (d, w = 0) => [u[0] * (r0 + d) + t[0] * w, u[1] * (r0 + d) + t[1] * w];
  const ex = { role: "rim", mark: kind };
  if (kind === "barb") {
    const tip = P(0.42 * length, bend * 0.12);
    return [
      line([P(0), P(0.2 * length, bend * 0.03), tip], ex),
      line([P(0.28 * length, 0.13 + bend * 0.05), tip, P(0.28 * length, -0.13 + bend * 0.05)], ex),
    ];
  }
  if (kind === "lance") return [line([P(0), P(0.5 * length, bend * 0.1), P(1.0 * length, bend * 0.35)], ex)];
  if (kind === "spoke") return [line([P(0), P(0.2 * length)], ex)];
  if (kind === "bead") return [dot(P(0.13), 0.042, ex)];
  if (kind === "bar") return [line([P(0.12, -0.14), P(0.12, 0.14)], ex)];
  throw new Error("unknown rim mark " + kind);
}

// ---------------------------------------------------------------------------
// the sigil
// ---------------------------------------------------------------------------
// spec = {
//   vessel: "ring" | "seat" | "none", tiers: 1..3,
//   direction: "cw" | "ccw" | ["cw","ccw",...] (per tier, inner first),
//   gap: null | [clockCentreDeg, widthDeg]          (on the outermost tier)
//   cores: [[cat, scale, [dx, dy], {rot}]],
//   rim:   [[kind, thetaDeg, {length, bend}]],
//   closureAt: 200,                                   (where the ring stroke starts)
// }
export function outerRadius(spec) {
  return spec.vessel === "none" ? 0.7 : 1.0 + 0.2 * ((spec.tiers || 1) - 1);
}
export function vesselBoundary(kind, theta, r = 1) {
  return kind === "seat" ? Math.hypot(...squarePt(theta, 0.9 * r)) : r;
}

export function sigilStrokes(spec, { showDir = false } = {}) {
  const out = [];
  const tiers = spec.vessel === "none" ? 0 : spec.tiers || 1;
  const main = spec.cores?.[0]?.[0] || "none";
  const dirs = Array.isArray(spec.direction) ? spec.direction : Array(tiers).fill(spec.direction || "cw");
  const closureAt = spec.closureAt ?? 200;
  for (let k = 0; k < tiers; k++) {
    const r = 1.0 + 0.2 * k;
    const g = spec.gap && k === tiers - 1 ? spec.gap : null;
    let pts;
    if (spec.vessel === "ring") {
      if (g) { const a0 = g[0] + g[1] / 2; pts = arc(r, a0, a0 + 360 - g[1], 2); }
      else pts = arc(r, closureAt, closureAt + 360, 2);
    } else {
      const h = 0.9 * r;
      if (g) { const a0 = g[0] + g[1] / 2; pts = squareArc(h, a0, a0 + 360 - g[1]); }
      else pts = squareArc(h, 45, 405);
    }
    if ((dirs[k] || "cw") === "ccw") pts = pts.slice().reverse();
    out.push(line(pts, { role: "vessel", cat: main, tier: k }));
  }
  if (showDir && tiers) {
    const r = outerRadius(spec), a = 135;
    const p = spec.vessel === "ring" ? clock(a, r) : squarePt(a, 0.9 * r);
    const sgn = (dirs[tiers - 1] || "cw") === "cw" ? 1 : -1;
    const td = tangentCw(a).map((v) => v * sgn), n = clock(a, 1);
    out.push(line([
      [p[0] - td[0] * 0.13 + n[0] * 0.08, p[1] - td[1] * 0.13 + n[1] * 0.08], p,
      [p[0] - td[0] * 0.13 - n[0] * 0.08, p[1] - td[1] * 0.13 - n[1] * 0.08],
    ], { role: "aux", cat: main }));
  }
  for (const c of spec.cores || []) {
    const [cat, sc = 1, off = [0, 0], kw = {}] = c;
    out.push(...glyph(cat, sc * CORE_SCALE, [off[0] * CORE_SCALE, off[1] * CORE_SCALE], kw.rot || 0));
  }
  const R = outerRadius(spec);
  for (const m of spec.rim || []) {
    const [kind, theta, opts = {}] = m;
    const r0 = spec.vessel === "seat" ? vesselBoundary("seat", theta, R) + 0.04 : R + 0.04;
    out.push(...rimMark(kind, theta, r0, opts).map((s) => ({ ...s, cat: main })));
  }
  return out;
}

// ---------------------------------------------------------------------------
// flaws: how it was drawn (used by the tests, and handy for demos)
// ---------------------------------------------------------------------------
export function flawMatrix({ shear = 0, stretch = [1, 1], rotate = 0 } = {}) {
  const sh = Math.tan(rad(shear));
  const A = [[stretch[0], stretch[0] * sh], [0, stretch[1]]];
  const r = rad(-rotate), c = Math.cos(r), s = Math.sin(r);
  return [[c * A[0][0] - s * A[1][0], c * A[0][1] - s * A[1][1]], [s * A[0][0] + c * A[1][0], s * A[0][1] + c * A[1][1]]];
}

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function densify(pts, step) {
  const out = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.floor(d / step));
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

export function applyFlaws(strokes, flaw) {
  if (!flaw) return strokes;
  const A = flawMatrix(flaw);
  const rng = mulberry32(flaw.seed || 1);
  const only = flaw.only || null;
  return strokes.map((st) => {
    const useA = !only || only.includes(st.role);
    let pts = st.pts.map((p) => (useA ? [A[0][0] * p[0] + A[0][1] * p[1], A[1][0] * p[0] + A[1][1] * p[1]] : p));
    if (st.kind === "line" && (flaw.tremor || flaw.wobble) && pts.length > 1) {
      const dense = densify(pts, 0.015);
      const ph = Array.from({ length: 8 }, () => rng() * 2 * Math.PI);
      const fr = [14 + rng() * 12, 14 + rng() * 12];
      let s = 0;
      pts = dense.map((p, i) => {
        if (i) s += Math.hypot(p[0] - dense[i - 1][0], p[1] - dense[i - 1][1]);
        const tr = flaw.tremor || 0, wb = flaw.wobble || 0;
        return [
          p[0] + tr * (Math.sin(fr[0] * s + ph[0]) + 0.5 * Math.sin(2.3 * fr[0] * s + ph[1])) + wb * Math.sin(2.1 * s + ph[4]),
          p[1] + tr * (Math.sin(fr[1] * s + ph[2]) + 0.5 * Math.sin(2.1 * fr[1] * s + ph[3])) + wb * Math.sin(1.7 * s + ph[5]),
        ];
      });
    }
    return { ...st, pts };
  });
}

// Turn local strokes into "drawn" screen strokes ({pts:[{x,y,t,p}]}) — what the canvas records.
export function toScreenStrokes(strokes, cx, cy, scale, { speed = 0.9, pressure = 0.5, gapMs = 180 } = {}) {
  let t = 0;
  const out = [];
  for (const st of strokes) {
    if (st.role === "aux") continue;
    let pts;
    if (st.kind === "dot") {
      const r = Math.max(1.5, st.r * scale);
      const c = st.pts[0];
      // a filled scribble, the way people actually dot (spiral inwards)
      pts = linspace(0, 6 * Math.PI, 24).map((a, i) => { const rr = r * (1 - i / 24); return [cx + c[0] * scale + rr * Math.cos(a), cy - c[1] * scale + rr * Math.sin(a)]; });
    } else {
      pts = densify(st.pts.map((p) => [cx + p[0] * scale, cy - p[1] * scale]), 2);
    }
    const s = [];
    for (let i = 0; i < pts.length; i++) {
      if (i) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / speed;
      s.push({ x: pts[i][0], y: pts[i][1], t, p: pressure });
    }
    out.push({ pts: s, pointerType: "pen" });
    t += gapMs;
  }
  return out;
}

// ---------------------------------------------------------------------------
// layout helpers for crafted/random specs: place modifier marks in sectors
// ---------------------------------------------------------------------------
// mods = { fore: {spoke, bead, bar}, aft: {...}, flank: {...} }
export function layoutRim(form, formAngle, mods) {
  const rim = [];
  const fore = formAngle || 0;
  if (form === "barb" || form === "lance") rim.push([form, fore]);
  if (form === "barb+lance") { rim.push(["barb", fore]); rim.push(["lance", (fore + 180) % 360]); }
  const kinds = ["spoke", "bead", "bar"];
  const list = (sec) => kinds.flatMap((k) => Array(mods?.[sec]?.[k] || 0).fill(k));
  // fore
  const f = list("fore");
  if (f.length) {
    if (form && form !== "none") {
      const s = Math.min(26, 42 / Math.ceil(f.length / 2));
      f.forEach((k, i) => rim.push([k, fore + (i % 2 ? -1 : 1) * s * (Math.floor(i / 2) + 1)]));
    } else {
      const a = Math.min(40, 13 * (f.length - 1));
      linspace(-a, a, f.length).forEach((o, i) => rim.push([f[i], fore + o]));
    }
  }
  // aft — if a lance occupies the aft centre (barb+lance), leave its centre clear
  const af = list("aft");
  if (af.length) {
    const blocked = form === "barb+lance";
    if (blocked) {
      const s = Math.min(26, 40 / Math.ceil(af.length / 2));
      af.forEach((k, i) => rim.push([k, fore + 180 + (i % 2 ? -1 : 1) * s * (Math.floor(i / 2) + 1)]));
    } else {
      const a = Math.min(40, 13 * (af.length - 1));
      linspace(-a, a, af.length).forEach((o, i) => rim.push([af[i], fore + 180 + o]));
    }
  }
  // flank — alternate right / left
  const fl = list("flank");
  const right = fl.filter((_, i) => i % 2 === 0), left = fl.filter((_, i) => i % 2 === 1);
  for (const [side, arr] of [[90, right], [270, left]]) {
    const a = Math.min(36, 14 * (arr.length - 1));
    linspace(-a, a, arr.length).forEach((o, i) => arr.length && rim.push([arr[i], fore + side + o]));
  }
  return rim.map((m) => [m[0], ((m[1] % 360) + 360) % 360]);
}

// Build a spec from the craft form's attribute object.
export function specFromAttributes(a) {
  const cores = [];
  if (a.core2 && a.core2 !== "none") {
    const b = Math.min(0.8, Math.max(0.2, a.blend ?? 0.5)); // share of core 1
    const s1 = 0.55 + 0.45 * b, s2 = 0.55 + 0.45 * (1 - b);
    cores.push([a.core1, s1 * 0.85, [-0.24 * s1, 0.04]]);
    cores.push([a.core2, s2 * 0.85, [0.24 * s2, -0.04]]);
  } else cores.push([a.core1, 1.0, [0, 0]]);
  const gap = a.gap === "leak" ? [a.gapAt ?? 180, 30] : a.gap === "mouth" ? [a.gapAt ?? 0, 110] : null;
  const rim = a.vessel === "none" ? [] : layoutRim(a.form, a.formAngle || 0, a.mods);
  return {
    vessel: a.vessel, tiers: a.vessel === "none" ? 0 : a.tiers || 1,
    direction: a.direction || "cw", gap, cores, rim,
  };
}

export function randomAttributes(rnd = Math.random) {
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const wpick = (pairs) => {
    let x = rnd() * pairs.reduce((s, p) => s + p[1], 0);
    for (const [v, w] of pairs) { if ((x -= w) <= 0) return v; }
    return pairs[0][0];
  };
  const vessel = wpick([["ring", 70], ["seat", 25], ["none", 5]]);
  const core1 = pick(CORES);
  const core2 = rnd() < 0.3 ? pick(CORES.filter((c) => c !== core1)) : "none";
  const gap = vessel === "none" ? "none" : wpick([["none", 70], ["leak", 15], ["mouth", 15]]);
  const form = wpick([["barb", 50], ["lance", 20], ["none", 30]]);
  const formAngle = form === "barb" ? wpick([[0, 70], [45, 8], [315, 8], [90, 5], [270, 5], [180, 4]]) : 0;
  const mods = { fore: {}, aft: {}, flank: {} };
  const nMods = wpick([[0, 30], [1, 30], [2, 25], [3, 15]]);
  for (let i = 0; i < nMods; i++) {
    const sec = pick(["fore", "aft", "flank"]);
    const k = pick(["spoke", "bead", "bar"]);
    mods[sec][k] = Math.min(3, (mods[sec][k] || 0) + 1);
  }
  return {
    vessel, tiers: wpick([[1, 60], [2, 30], [3, 10]]),
    direction: rnd() < 0.7 ? "cw" : "ccw", gap, gapAt: pick([0, 90, 180, 270]),
    core1, core2, blend: 0.4 + rnd() * 0.2, form, formAngle, mods,
  };
}
