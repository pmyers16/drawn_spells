// substance.js — what the cores are made of, and the laws that combine them (SDS §24.4).
//
// A core is not a look. It is a vector over seven channels, one per room resource:
//   h heat · w water · m mass · a air · l light · f life · s space
// Polarity is the sign (Law VII): an Outflow core adds its channels to the world, an Inflow
// core takes them away ("sinks" them). A compound is simply both cores' particles in the same
// place, in the ratio of their drawn areas. Nothing here knows any compound's name: Steam,
// Blast, Cinderseed and the rest come out of eight laws acting on the channels.
//
// Two consumers:
//   - fx.js runs createChemistry() every frame over its particles (visual physics, SDS §24.3).
//   - engine.js calls predictLaws() for the readout, and the tests compare the two.
// Pure module: no DOM, so it runs in node.

// ---------------------------------------------------------------------------
// the cores
// ---------------------------------------------------------------------------
export const CHANNELS = ["h", "w", "m", "a", "l", "f", "s"];
export const CHANNEL_NAME = { h: "heat", w: "water", m: "mass", a: "air", l: "light", f: "life", s: "space" };
export const CORES = {
  ember: { v: { h: 3.0 }, speed: 1.0, spark: 0.2 },
  rime: { v: { w: 1, h: -0.35 }, speed: 0.8, spark: 0 },
  force: { v: { m: 1 }, speed: 1.35, spark: 0.3 },
  gale: { v: { a: 1 }, speed: 1.15, spark: 0 },
  lumen: { v: { l: 1 }, speed: 1.2, spark: 0.15 },
  bloom: { v: { f: 1, h: 0.2 }, speed: 0.75, spark: 0 },
  span: { v: { s: 1 }, speed: 1.1, spark: 0.1 },
};

// Every number the laws use. Distances in px, rates per second. (SDS §24.13 lists them.)
export const LAW_TUNE = {
  cell: 20,                          // field cell size, px
  phase: { vapour: 0.1, ice: -0.25, wet: 0.15, steamUp: 1.5 },  // heat thresholds for water; water above `wet` counts as water; how fast fire in water takes it up
  conduct: 4,                        // how fast a particle's heat moves toward its cell's mean
  cool: 0.55,                        // dry hot particles lose this much heat per second (flames cool to smoke)
  sink: 6,                           // how fast an Inflow sink drains its channel from neighbours
  bind: 3,                           // how fast matter takes on the mass of its cell (Rigidity)
  combustion: { heat: 0.5, rate: 1.6, sparks: 0.15 },
  expansion: { threshold: 5, minHeat: 0.3, vapourK: 0.6, radius: [50, 14], kick: 70, cooldown: 0.45, spend: 0.55 },
  advection: { k: 2.6, full: 3, spread: 0.9, smother: 1.6, wave: 0.5 },
  refraction: { rays: 2.5, ghosts: 1.4, ice: 0.6, air: 0.6 },
  growth: { rate: 1.2, maxGen: 2, sproutLife: [0.9, 1.5] },
  seed: { cool: 0.25, delay: 0.45, rate: 6, decay: 0.12, perSprout: 0.18 },
  transport: { stasisHeat: -0.1, stasisDrag: 10, stasisSlow: 0.75, gravity: 2600, gravityR: 200, gravityMin: 1.5 },
};
const LT = LAW_TUNE;

// A particle's substance. `sink` marks an Inflow particle: it is spent, not added.
export function newState(core, sign = 1) {
  const v = CORES[core].v;
  const st = { h: 0, w: 0, m: 0, a: 0, l: 0, f: 0, s: 0, core, sink: sign < 0, burnt: false, liquid: false, stasis: false, dim: 0, gen: 0 };
  for (const k of CHANNELS) st[k] = (v[k] || 0) * (sign < 0 ? -1 : 1);
  return st;
}
// How much a particle holds heat. Light, space and mass carry no temperature of their own
// (mass is the Surge, not stone), so they never cool a mixture.
export function heatCap(st) {
  return 0.5 * Math.min(1, Math.abs(st.h)) + 1.5 * Math.abs(st.w) + Math.abs(st.f) + 0.3 * Math.abs(st.a);
}

// The heart's mixture: each core's share by drawn area (twins merge).
export function mixOf(parse) {
  const by = {};
  for (const k of parse.heart || []) by[k.core] = (by[k.core] || 0) + (k.area || 1);
  const tot = Object.values(by).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(by).map(([core, a]) => ({ core, share: a / tot })).sort((x, y) => y.share - x.share);
}

// ---------------------------------------------------------------------------
// prediction: which laws a mixture should set off, without simulating (for the readout)
// ---------------------------------------------------------------------------
export function mixtureSummary(mix, polarity = "outflow") {
  const sign = /inflow/i.test(polarity) ? -1 : 1;
  const mean = { h: 0, w: 0, m: 0, a: 0, l: 0, f: 0, s: 0 };
  let hc = 0, cap = 0;
  for (const { core, share } of mix) {
    const st = newState(core, sign);
    for (const k of CHANNELS) mean[k] += st[k] * share;
    const c = heatCap(st) * share;
    hc += st.h * c; cap += c;
  }
  const H = cap > 0 ? hc / cap : mean.h; // the mixture's temperature
  return { mean, H, sign };
}
export function waterPhase(H, wet, life) {
  if (wet <= 0) return null;
  if (H > LT.phase.vapour) return "vapour";
  if (H < LT.phase.ice && life <= 0.05) return "ice";
  return life > 0.05 ? "liquid" : "fog";
}
export function predictLaws(mix, polarity = "outflow") {
  const { mean, H, sign } = mixtureSummary(mix, polarity);
  const has = (k, t = 0.05) => mean[k] > t, takes = (k, t = 0.05) => mean[k] < -t;
  const laws = [];
  const add = (law, text) => laws.push({ law, text });
  const phase = has("w") ? waterPhase(H, mean.w, mean.f) : null;
  const multi = mix.length > 1;
  if (sign < 0) { // an Inflow sigil's cores are all sinks: they drain the world, not each other
    if (Math.abs(mean.a) > 0.05 && multi) add("advection", "the vacuum pulls everything else in");
    add("sink", "Inflow: " + CHANNELS.filter((k) => mean[k] < -0.05).map((k) => CHANNEL_NAME[k]).join(", ") + " drawn out of the world");
    return { laws, H, phase: null, mean };
  }
  if (phase) add("phase", { vapour: "water boils to vapour", ice: "water freezes to ice", liquid: "water stays liquid (life holds it)", fog: "water hangs as cold fog" }[phase]);
  if (has("f") && H > LT.combustion.heat) add("combustion", "heat burns life to ash; the ash sprouts once it cools");
  if (has("m") && (H > 0.3 || phase === "vapour") && (has("h") || phase === "vapour")) add("expansion", phase === "vapour" ? "vapour held by mass bursts out" : "heat held by mass bursts out");
  if (Math.abs(mean.a) > 0.05 && multi) add("advection", mean.a > 0 ? "the air carries everything else downwind" : "the vacuum pulls everything else in");
  if (has("l") && (phase === "ice" || Math.abs(mean.a) > 0.05)) add("refraction", phase === "ice" ? "light splits through ice" : "light shimmers through moving air");
  if (has("m") && (Math.abs(mean.w) > 0.05 || Math.abs(mean.l) > 0.05 || Math.abs(mean.f) > 0.05 || has("h"))) add("rigidity", "mass makes the rest hold a hard shape");
  if (has("f") && H <= LT.combustion.heat && (phase === "liquid" || has("l"))) add("growth", "life grows where there is water or light");
  if (Math.abs(mean.s) > 0.05 && multi) {
    if (has("m")) add("transport", "space folds around mass: everything falls toward it");
    else if (H < LT.transport.stasisHeat) add("transport", "space holds the cold: things stop in place and time");
    else add("transport", "space carries the rest in hops");
  }
  return { laws, H, phase, mean };
}

// ---------------------------------------------------------------------------
// looks: appearance is a function of a particle's state, never a per-spell preset
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (cols, u) => (u < 0.5 ? cols[0].map((v, j) => lerp(v, cols[1][j], u * 2)) : cols[1].map((v, j) => lerp(v, cols[2][j], (u - 0.5) * 2)));
const BB = [[90, 20, 10], [200, 55, 20], [250, 130, 40], [255, 205, 110], [255, 250, 225]];
export function blackbody(h) { // h 0 → dark red, 1 → red-orange, 2 → orange, 3 → yellow, 4 → near white
  const t = clamp(h / 4, 0, 1) * 4, i = Math.min(3, Math.floor(t)), f = t - i;
  return BB[i].map((v, j) => lerp(v, BB[i + 1][j], f));
}
// kind → base look. cols: birth → mid → death. size [birth, death] px. blend "add" glows, "alpha" is opaque stuff.
export const KINDS = {
  flame: { cols: null, shape: 0, size: [15, 4], blend: "add", alpha: 0.9, buoy: -55, turb: 70, drag: 1.6, flicker: 0.5 },
  smoke: { cols: [[90, 80, 74], [76, 69, 64], [60, 55, 51]], shape: 0, size: [14, 36], blend: "alpha", alpha: 0.2, buoy: -30, turb: 50, drag: 1.5, flicker: 0 },
  vapour: { cols: [[255, 255, 255], [228, 232, 236], [175, 180, 186]], shape: 0, size: [16, 34], blend: "alpha", alpha: 0.22, buoy: -60, turb: 90, drag: 1.8, flicker: 0 },
  fog: { cols: [[215, 228, 240], [185, 200, 216], [150, 165, 182]], shape: 0, size: [24, 42], blend: "alpha", alpha: 0.15, buoy: -3, turb: 28, drag: 2.6, flicker: 0 },
  rain: { cols: [[220, 240, 255], [140, 195, 250], [70, 130, 210]], shape: 3, size: [7, 5], blend: "add", alpha: 0.8, buoy: 170, turb: 4, drag: 0.8, flicker: 0, stretch: 2.6 },
  ice: { cols: [[245, 252, 255], [130, 205, 245], [40, 110, 175]], shape: 1, size: [9, 5], blend: "add", alpha: 0.9, buoy: 35, turb: 6, drag: 2.4, flicker: 0.05 },
  shard: { cols: [[255, 255, 255], [170, 220, 250], [70, 130, 190]], shape: 1, size: [11, 7], blend: "add", alpha: 0.95, buoy: 8, turb: 0, drag: 1.1, flicker: 0, stretch: 1.8 },
  cold: { cols: [[200, 225, 255], [110, 150, 230], [40, 60, 130]], shape: 0, size: [9, 15], blend: "add", alpha: 0.55, buoy: 18, turb: 18, drag: 2, flicker: 0.1 },
  dust: { cols: [[190, 165, 120], [165, 140, 100], [130, 110, 80]], shape: 0, size: [6, 11], blend: "alpha", alpha: 0.4, buoy: 25, turb: 40, drag: 2, flicker: 0 },
  solid: { cols: [[225, 230, 255], [110, 130, 235], [45, 55, 140]], shape: 2, size: [12, 18], blend: "add", alpha: 0.9, buoy: 0, turb: 0, drag: 3.5, flicker: 0 },
  debris: { cols: null, shape: 1, size: [10, 6], blend: "add", alpha: 0.95, buoy: 70, turb: 0, drag: 1.4, flicker: 0.1, stretch: 1.3 },
  crush: { cols: [[150, 160, 230], [80, 90, 180], [30, 35, 90]], shape: 2, size: [20, 5], blend: "add", alpha: 0.7, buoy: 0, turb: 0, drag: 3, flicker: 0 },
  light: { cols: [[255, 255, 240], [255, 222, 120], [210, 150, 20]], shape: 0, size: [22, 8], blend: "add", alpha: 0.9, buoy: 0, turb: 4, drag: 4, flicker: 0.15 },
  flare: { cols: [[255, 255, 255], [255, 240, 190], [255, 160, 60]], shape: 0, size: [30, 10], blend: "add", alpha: 1, buoy: -15, turb: 10, drag: 4, flicker: 0.25 },
  hardlight: { cols: [[255, 255, 255], [190, 210, 255], [120, 140, 255]], shape: 3, size: [12, 10], blend: "add", alpha: 1, buoy: 0, turb: 0, drag: 5, flicker: 0, stretch: 3 },
  dark: { cols: [[20, 16, 26], [12, 10, 16], [6, 5, 8]], shape: 0, size: [18, 30], blend: "alpha", alpha: 0.55, buoy: 0, turb: 10, drag: 3, flicker: 0 },
  leaf: { cols: [[225, 255, 190], [115, 195, 75], [40, 100, 30]], shape: 4, size: [9, 7], blend: "add", alpha: 0.9, buoy: 20, turb: 25, drag: 1.8, flicker: 0 },
  sunleaf: { cols: [[255, 255, 215], [210, 240, 120], [110, 170, 40]], shape: 4, size: [11, 8], blend: "add", alpha: 1, buoy: -10, turb: 15, drag: 2.2, flicker: 0.1 },
  thorn: { cols: [[190, 210, 120], [110, 135, 55], [60, 75, 30]], shape: 1, size: [10, 8], blend: "add", alpha: 0.95, buoy: 10, turb: 0, drag: 3, flicker: 0, stretch: 2.2 },
  withered: { cols: [[160, 140, 80], [130, 95, 50], [80, 55, 30]], shape: 4, size: [9, 6], blend: "alpha", alpha: 0.7, buoy: 15, turb: 20, drag: 2, flicker: 0 },
  air: { cols: [[235, 255, 248], [130, 225, 195], [40, 140, 120]], shape: 3, size: [10, 6], blend: "add", alpha: 0.85, buoy: -10, turb: 160, drag: 0.7, flicker: 0, stretch: 3 },
  still: { cols: [[150, 190, 180], [90, 130, 120], [40, 70, 65]], shape: 3, size: [8, 4], blend: "add", alpha: 0.5, buoy: 0, turb: 30, drag: 1, flicker: 0, stretch: 2.5 },
  space: { cols: [[248, 225, 255], [175, 105, 225], [70, 30, 115]], shape: 2, size: [8, 14], blend: "add", alpha: 0.9, buoy: 0, turb: 0, drag: 2, flicker: 0.3 },
  recall: { cols: [[230, 200, 255], [150, 80, 210], [60, 20, 100]], shape: 2, size: [16, 5], blend: "add", alpha: 0.9, buoy: 0, turb: 0, drag: 2, flicker: 0.3 },
};
const SPENT = { h: "cold", w: "dust", m: "crush", a: "still", l: "dark", f: "withered", s: "recall" };
const VIOLET = [175, 105, 225], LILAC = [215, 195, 255];

// The kind a (non-sink) state shows as. This function is the whole "phase diagram".
export function kindOf(st) {
  const P = LT.phase;
  if (st.w > P.wet) {
    if (st.h > P.vapour) return "vapour";
    if (st.h < P.ice && !st.liquid) return st.m > 0.35 ? "shard" : "ice";
    return st.liquid ? "rain" : "fog";
  }
  if (st.w < -P.wet && st.w <= -Math.max(st.h, st.m, st.l, st.f, st.a, st.s)) return "dust";
  if (st.burnt && st.h < 0.3) return "smoke";
  const sc = { flame: st.h > 0.3 ? st.h * 0.6 : 0, cold: st.h < -0.25 ? -st.h : 0, solid: st.m, light: st.l, dark: -st.l, leaf: st.f, withered: -st.f, air: st.a, still: -st.a * 0.8, space: Math.abs(st.s) * 0.9, crush: -st.m };
  let best = "flame", bv = -1;
  for (const k in sc) if (sc[k] > bv) { bv = sc[k]; best = k; }
  if (bv <= 0.05) return st.burnt ? "smoke" : "cold";
  if (best === "flame" && st.m > 0.35) return "debris";
  if (best === "solid" && st.h > 0.5) return "debris";
  if (best === "light" && st.m > 0.35) return "hardlight";
  if (best === "light" && st.h > 0.4) return "flare";
  if (best === "leaf" && st.m > 0.35) return "thorn";
  if (best === "leaf" && st.l > 0.3) return "sunleaf";
  if (best === "space" && st.s < 0) return "recall";
  return best;
}
function spentKind(st) {
  let best = "h", bv = 0;
  for (const k of CHANNELS) if (-st[k] > bv) { bv = -st[k]; best = k; }
  return SPENT[best];
}
function mirror(st) { // what an Inflow particle is made of before it is spent: the world's own stuff
  const o = { ...st, sink: false };
  for (const k of CHANNELS) o[k] = -st[k];
  return o;
}

// Write the look of particle p (which has p.st and life fraction u) into p's render fields.
const tmpA = {}, tmpB = {};
function lookInto(o, st, kind, u) {
  const K = KINDS[kind];
  let col = K.cols ? ramp(K.cols, u) : blackbody(st.h * (1 - 0.6 * u)); // a flame's glow cools as it rises, faster than its heat
  if (kind === "debris") col = blackbody(Math.max(0.6, st.h)).map((v, j) => lerp(v, [140, 150, 220][j], 0.25));
  if (kind === "vapour" && st.h > 0.6) col = col.map((v, j) => lerp(v, [255, 225, 200][j], 0.25)); // scalding steam is warm-white
  // secondary channels tint the main kind (each channel keeps one motif, SDS §24.6)
  if (Math.abs(st.s) > 0.3 && kind !== "space" && kind !== "recall") col = col.map((v, j) => lerp(v, VIOLET[j], 0.3));
  if (st.l > 0.3 && kind !== "light" && kind !== "flare" && kind !== "hardlight" && kind !== "dark") col = col.map((v) => Math.min(255, v * 1.25 + 30));
  if (st.stasis) col = col.map((v, j) => lerp(v, LILAC[j], 0.45));
  o.r = col[0]; o.g = col[1]; o.b = col[2];
  o.shape = K.shape; o.blend = K.blend; o.alpha = K.alpha;
  o.szA = kind === "flame" ? 6 + 6 * Math.min(2, st.h) : K.size[0]; o.szB = K.size[1];
  const rigid = 1 - 0.85 * clamp(st.m, 0, 1);
  o.buoy = K.buoy + 25 * Math.max(0, st.m) * (kind === "solid" ? 0 : 1);
  o.turb = K.turb * rigid; o.drag = K.drag; o.flicker = st.stasis ? 0 : K.flicker;
  o.stretch = K.stretch || 1;
  if (st.a > 0.3 && K.shape === 0) { o.shape = 3; o.stretch = 2.2; }
  o.hop = Math.abs(st.s) > 0.3 && !st.stasis;
}
export function look(p, u) {
  const st = p.st;
  if (!st.sink) { lookInto(p, st, kindOf(st), u); p.kind = kindOf(st); }
  else {
    // Inflow: the world's stuff, drawn in and spent on the way (Law VII)
    const m = mirror(st);
    lookInto(tmpA, m, kindOf(m), u);
    lookInto(tmpB, st, spentKind(st), u);
    const t = clamp((u - 0.15) / 0.7, 0, 1);
    const from = t < 0.55 ? tmpA : tmpB;
    p.r = lerp(tmpA.r, tmpB.r, t); p.g = lerp(tmpA.g, tmpB.g, t); p.b = lerp(tmpA.b, tmpB.b, t);
    p.shape = from.shape; p.blend = from.blend; p.alpha = lerp(tmpA.alpha, tmpB.alpha, t);
    p.szA = tmpA.szA; p.szB = tmpB.szB; p.buoy = from.buoy * 0.3; p.turb = from.turb * 0.5; p.drag = from.drag;
    p.flicker = from.flicker; p.stretch = from.stretch; p.hop = from.hop;
    p.kind = t < 0.55 ? kindOf(m) : spentKind(st);
  }
  if (st.dim > 0 && p.blend === "add") p.alpha *= 1 - 0.85 * Math.min(1, st.dim); // darkness swallows glow
}

// ---------------------------------------------------------------------------
// the chemistry: a coarse field the particles meet in, and the laws, run every frame
// ---------------------------------------------------------------------------
// emit(kind, x, y, vx, vy, opts): the host spawns a particle. kind "state" carries opts.st;
// "flash", "ring", "ray", "ghost", "spark" are fixed-look products of a law.
export function createChemistry({ emit, rnd = Math.random, cell = LT.cell } = {}) {
  let cols = 0, rows = 0, n = 0, W = 0, H = 0;
  const F = {};
  const KEYS = ["cnt", "cap", "hc", "wl", "wi", "wv", "m", "mn", "aa", "an", "fx", "fy", "l", "ln", "f", "fn", "s", "sh", "sw", "sl", "sf"];
  let seed, heatMem, cool;
  const touched = [];
  const stats = { laws: {}, events: 0 };
  const bump = (k, v = 1) => (stats.laws[k] = (stats.laws[k] || 0) + v);
  let attractors = [], time = 0;

  function resize(w, h) {
    W = w; H = h;
    cols = Math.max(1, Math.ceil(w / cell)); rows = Math.max(1, Math.ceil(h / cell)); n = cols * rows;
    for (const k of KEYS) F[k] = new Float32Array(n);
    seed = new Float32Array(n); heatMem = new Float32Array(n); cool = new Float32Array(n);
  }
  const idx = (x, y) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return -1;
    return cy * cols + cx;
  };

  function step(parts, dt) {
    time += dt;
    for (const i of touched) for (const k of KEYS) F[k][i] = 0;
    touched.length = 0;
    // 1. deposit
    for (const p of parts) {
      const st = p.st; if (!st) continue;
      const i = idx(p.x, p.y); p.ci = i; if (i < 0) continue;
      if (F.cnt[i] === 0) touched.push(i);
      F.cnt[i]++;
      if (!st.sink) {
        const c = heatCap(st); F.cap[i] += c; F.hc[i] += st.h * c;
        if (st.w > LT.phase.wet) { if (st.h > LT.phase.vapour) F.wv[i] += st.w; else if (st.h < LT.phase.ice && !st.liquid) F.wi[i] += st.w; else F.wl[i] += st.w; }
        if (st.m > 0) F.m[i] += st.m;
        if (st.l > 0) F.l[i] += st.l;
        if (st.f > 0) F.f[i] += st.f;
      } else {
        // a sink: what it takes from around it (its own cell and the eight next to it)
        const cx = i % cols, cy = (i - cx) / cols;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const x2 = cx + ox, y2 = cy + oy; if (x2 < 0 || y2 < 0 || x2 >= cols || y2 >= rows) continue;
          const j = y2 * cols + x2, wgt = ox || oy ? 0.5 : 1;
          if (F.cnt[j] === 0 && j !== i) touched.push(j), F.cnt[j] = 1e-6;
          if (st.h < 0) F.sh[j] += -st.h * wgt; if (st.w < 0) F.sw[j] += -st.w * wgt;
          if (st.f < 0) F.sf[j] += -st.f * wgt; if (st.l < 0) F.ln[j] += -st.l * wgt;
          if (st.m < 0) F.mn[j] += -st.m * wgt;
        }
      }
      const aa = Math.abs(st.a);
      if (aa > 0) { F.aa[i] += aa; F.fx[i] += p.vx * aa; F.fy[i] += p.vy * aa; if (st.a < 0) F.an[i] += aa; }
      if (st.s) F.s[i] += Math.abs(st.s);
    }
    // 2. cell laws: expansion and gravity wells
    attractors = [];
    const X = LT.expansion, TT = LT.transport;
    for (const i of touched) {
      const Hm = F.cap[i] > 0 ? F.hc[i] / F.cap[i] : 0;
      heatMem[i] = Math.max(heatMem[i] * Math.exp(-3 * dt), Hm);
      if (cool[i] > 0) { cool[i] -= dt; continue; }
      const P = Math.max(0, Hm - X.minHeat) * F.m[i] + X.vapourK * F.wv[i] * Math.min(F.m[i], 4);
      const Pin = F.sh[i] * F.m[i];
      if (P > X.threshold || Pin > X.threshold) {
        const cx = ((i % cols) + 0.5) * cell, cy = (Math.floor(i / cols) + 0.5) * cell;
        const out = P >= Pin, pw = Math.max(P, Pin);
        expand(parts, cx, cy, pw, out, F.wv[i] > F.m[i] * 0.5);
        bump("expansion"); stats.events++;
      }
      if (F.s[i] > TT.gravityMin && F.m[i] > TT.gravityMin) attractors.push({ x: ((i % cols) + 0.5) * cell, y: (Math.floor(i / cols) + 0.5) * cell, k: Math.min(F.s[i], F.m[i]) });
    }
    if (attractors.length > 4) attractors = attractors.sort((a, b) => b.k - a.k).slice(0, 4);
    if (attractors.length) bump("transport");
    // 3. particle laws
    for (const p of parts) {
      const st = p.st; if (!st) continue;
      const i = p.ci;
      if (i >= 0) particleLaws(p, st, i, dt);
      for (const A of attractors) { // Transport (space × mass): everything falls toward the well
        const dx = A.x - p.x, dy = A.y - p.y, d = Math.hypot(dx, dy);
        if (d < TT.gravityR && d > 4) { const g = (TT.gravity * Math.min(3, A.k / 3)) / (d + 40); p.vx += (dx / d) * g * dt; p.vy += (dy / d) * g * dt; }
      }
    }
    // 4. the persistent field: ash that has cooled sprouts (the second half of combustion)
    const S = LT.seed;
    for (let i = 0; i < n; i++) {
      if (seed[i] <= 0) continue;
      seed[i] -= S.decay * dt;
      if (F.cnt[i] === 0) heatMem[i] *= Math.exp(-3 * dt);
      if (heatMem[i] < S.cool && rnd() < S.rate * seed[i] * dt) {
        const cx = ((i % cols) + rnd()) * cell, cy = (Math.floor(i / cols) + rnd()) * cell;
        const st = newState("bloom", 1); st.gen = LT.growth.maxGen; st.sprout = true;
        emit("state", cx, cy, (rnd() - 0.5) * 20, -40 - rnd() * 40, { st, life: lerp(LT.growth.sproutLife[0], LT.growth.sproutLife[1], rnd()), sizeMul: 0.9 });
        seed[i] -= S.perSprout; bump("sprout");
      }
    }
  }

  function particleLaws(p, st, i, dt) {
    const cap = F.cap[i], Hm = cap > 0 ? F.hc[i] / cap : st.h;
    const wet = st.w > LT.phase.wet;
    const prevKind = p.kind;
    // Phase: heat flows between everything that can hold it; water's state follows its heat
    // (everything takes on its cell's temperature; only things with heat capacity set it)
    if (!st.sink && cap > 0) st.h += (Hm - st.h) * Math.min(1, LT.conduct * dt);
    if (!st.sink && st.h > 0 && !wet) st.h -= LT.cool * dt;
    // fire that meets water gives its heat to it and joins the cloud (it steams)
    const water = F.wl[i] + F.wi[i] + F.wv[i];
    if (!st.sink && st.h > 0.1 && !wet && water > 0.3 * F.cnt[i]) { st.w += LT.phase.steamUp * dt * (water / F.cnt[i]); bump("phase", 0.05); }
    if (!st.sink && st.h > 0.4 && !wet && !st.f) st.burnt = true;
    st.liquid = wet && F.f[i] > 0.3;          // life holds water liquid
    if (wet) {
      const k = kindOf(st);
      if (k !== prevKind && prevKind && (k === "vapour" || prevKind === "vapour" || k === "ice" || k === "shard")) bump("phase");
    }
    // Sink (Inflow): drains its channel from the world around it
    if (!st.sink) {
      const cnt = Math.max(1, F.cnt[i]);
      if (F.sh[i] > 0 && st.h > -0.3) { st.h -= LT.sink * (F.sh[i] / cnt) * dt * 2; bump("sink", 0.02); }
      if (F.sw[i] > 0 && st.w > 0) { st.w = Math.max(0, st.w - LT.sink * (F.sw[i] / cnt) * dt * 1.5); bump("sink", 0.02); }
      if (F.sf[i] > 0 && st.f > 0) { st.f -= LT.sink * (F.sf[i] / cnt) * dt * 1.5; bump("sink", 0.02); }
      st.dim = F.ln[i] > 0 ? Math.min(1, F.ln[i] * 0.35) : Math.max(0, st.dim - dt * 2);
      if (F.mn[i] > 0) { // crushed toward the sink
        const cx = ((i % cols) + 0.5) * cell, cy = (Math.floor(i / cols) + 0.5) * cell;
        p.vx += (cx - p.x) * 4 * dt; p.vy += (cy - p.y) * 4 * dt;
      }
    }
    // Transport (space carries the rest): neighbours take on space, so they hop with it
    if (!st.sink && F.s[i] > 0.5 && Math.abs(st.s) < 0.5) {
      const ss = F.s[i] / F.cnt[i];
      if (ss > st.s) { st.s += (ss - st.s) * Math.min(1, LT.bind * dt); bump("transport", 0.05); }
    }
    // Rigidity: matter takes on the mass of its cell and holds a hard shape
    if (!st.sink && st.m < 0.6 && F.m[i] > 0.5 && (wet || st.l > 0.3 || st.f > 0.3 || st.h > 0.3)) {
      const mm = F.m[i] / F.cnt[i];
      if (mm > st.m) { st.m += (mm - st.m) * Math.min(1, LT.bind * dt); bump("rigidity", 0.05); }
    }
    // Combustion: heat burns life; the ash keeps its seed in the field
    if (!st.sink && st.f > 0.1 && Hm > LT.combustion.heat) {
      const b = LT.combustion.rate * dt * st.f;
      st.f -= b; st.h += b * 1.4; st.burnt = true;
      seed[i] += b; bump("combustion", 0.1);
      if (rnd() < LT.combustion.sparks) emit("spark", p.x, p.y, (rnd() - 0.5) * 160, -60 - rnd() * 120, { col: blackbody(1.6) });
    }
    // Growth: life multiplies where there's liquid water or light, and it is cool enough
    if (!st.sink && st.f > 0.3 && st.gen < LT.growth.maxGen && Hm < LT.combustion.heat && (F.wl[i] > 0.3 || F.l[i] > 0.5)) {
      const g = LT.growth.rate * dt * (Math.min(1, F.wl[i] / 2) + Math.min(1, F.l[i] / 3));
      if (rnd() < g) {
        const c = newState("bloom", 1); c.gen = st.gen + 1; if (F.l[i] > 0.5) c.l = 0.4;
        emit("state", p.x, p.y, (rnd() - 0.5) * 30, -30 - rnd() * 50, { st: c, life: lerp(LT.growth.sproutLife[0], LT.growth.sproutLife[1], rnd()), sizeMul: 0.8 });
        bump("growth");
      }
    }
    // Advection: moving air carries everything with it
    const A = LT.advection;
    if (F.aa[i] > 0.05) {
      const fx = F.fx[i] / F.aa[i], fy = F.fy[i] / F.aa[i], strength = Math.min(1, F.aa[i] / A.full);
      if (!st.a) {
        const k = A.k * strength * dt * (1 - 0.7 * clamp(st.m, 0, 1));
        p.vx += (fx - p.vx) * k; p.vy += (fy - p.vy) * k;
        bump("advection", 0.02);
        // fire carried by wind spreads ahead of itself
        if (st.h > 0.8 && !wet && F.an[i] < F.aa[i] * 0.5 && rnd() < A.spread * strength * dt * 3) {
          const c = { ...st, h: st.h * 0.9, gen: st.gen + 1, burnt: false };
          if (c.gen <= 3) emit("state", p.x + fx * 0.12, p.y + fy * 0.12, fx * 0.8, fy * 0.8, { st: c, sizeMul: 0.9 });
        }
        // a vacuum smothers fire
        if (F.an[i] > 0.3 && st.h > 0.2 && !wet) st.h -= A.smother * dt;
        // mass in a strong wind rolls as a pressure front
        if (st.m > 0.5 && strength > 0.4 && rnd() < A.wave * dt * 4) { emit("ring", p.x, p.y, fx * 0.9, fy * 0.9, { size: [14, 70], life: 0.45 }); bump("advection", 0.2); }
      }
    }
    // Refraction: light bends through ice, and shimmers through moving air
    if (!st.sink && st.l > 0.3) {
      const R = LT.refraction;
      if (F.wi[i] > R.ice && rnd() < R.rays * dt) {
        const ang = Math.atan2(p.vy, p.vx) + (rnd() - 0.5) * 1.6, sp = 160 + rnd() * 200;
        emit("ray", p.x, p.y, Math.cos(ang) * sp, Math.sin(ang) * sp, { hue: rnd() });
        bump("refraction");
      }
      if (F.aa[i] > R.air && rnd() < R.ghosts * dt) {
        const fl = Math.hypot(F.fx[i], F.fy[i]) || 1, side = [-F.fy[i] / fl, F.fx[i] / fl], off = (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 18);
        emit("ghost", p.x + side[0] * off, p.y + side[1] * off, p.vx, p.vy, { col: [p.r, p.g, p.b], size: p.sz || 14 });
        bump("refraction");
      }
    }
    // Transport (space × cold): things stop in place and time
    const TT = LT.transport;
    if (F.s[i] > 0.5 && Hm < TT.stasisHeat && !st.sink) {
      const k = Math.exp(-TT.stasisDrag * dt); p.vx *= k; p.vy *= k; p.t -= dt * TT.stasisSlow;
      if (!st.stasis) bump("transport");
      st.stasis = true;
    } else st.stasis = false;
  }

  function expand(parts, x, y, P, out, steam) {
    const X = LT.expansion, r = X.radius[0] + X.radius[1] * Math.sqrt(P);
    const kick = X.kick * Math.sqrt(P);
    for (const p of parts) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d > r) continue;
      const fall = 1 - d / r, ux = d > 0.5 ? dx / d : rnd() - 0.5, uy = d > 0.5 ? dy / d : rnd() - 0.5;
      const s = (out ? 1 : -1) * kick * fall * (0.6 + 0.8 * rnd());
      p.vx += ux * s; p.vy += uy * s - (steam && out ? kick * 0.5 * fall : 0); // steam vents upward too
      if (p.st && p.st.h > 0) p.st.h *= 1 - X.spend * fall; // the heat became motion
    }
    // cooldown around the event so one blast doesn't retrigger every frame
    const cr = Math.ceil(r / cell), cx0 = Math.floor(x / cell), cy0 = Math.floor(y / cell);
    for (let yy = cy0 - cr; yy <= cy0 + cr; yy++) for (let xx = cx0 - cr; xx <= cx0 + cr; xx++) if (xx >= 0 && yy >= 0 && xx < cols && yy < rows) cool[yy * cols + xx] = X.cooldown;
    emit("flash", x, y, 0, 0, { P, out, steam, r });
  }

  return { resize, step, stats, get attractors() { return attractors; }, seedAt: (x, y) => { const i = idx(x, y); return i < 0 ? 0 : seed[i]; } };
}
