// substance.js — what the cores are made of, and the laws that combine them (SDS §24.4).
//
// A core is not a look. It is a vector over seven channels, one per room resource:
//   h heat · w water · m mass · a air · l light · f life · s space
// Polarity is the sign (Law VII): an Outflow core adds its channels to the world, an Inflow
// core takes them away ("sinks" them). A compound is simply both cores' particles in the same
// place, in the ratio of their drawn areas.
//
// Two rules keep this honest:
//   1. No compound, and no pair of cores, is named anywhere in this file. Looks are composed
//      channel by channel (each channel adds one motif); laws are written over channels.
//   2. A law must be a general statement about the stuff (heat flows, fluids mix, mass binds,
//      air feeds fire, light bends in a medium, space keeps the time of what is in it…), not a
//      recipe for a result.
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
// v: channels · gas: the core is a gas (it rises, mixes, and carries water as fine mist)
export const CORES = {
  ember: { v: { h: 3.0 }, gas: true, speed: 1.0, spark: 0.2 },
  rime: { v: { w: 1, h: -0.35 }, speed: 0.8, spark: 0 },
  force: { v: { m: 1 }, speed: 1.35, spark: 0.3 },
  gale: { v: { a: 1 }, gas: true, speed: 1.15, spark: 0 },
  lumen: { v: { l: 1 }, speed: 1.2, spark: 0.15 },
  bloom: { v: { f: 1, h: 0.5 }, speed: 0.75, spark: 0 },   // living things are warm
  span: { v: { s: 1 }, speed: 1.1, spark: 0.1 },
};

// Every number the laws use. Distances in px, rates per second. (SDS §24.13 lists them.)
export const LAW_TUNE = {
  cell: 20,                                   // field cell size, px
  phase: { vapour: 0.1, ice: -0.25, wet: 0.15 }, // water above `wet` is water; its heat decides ice / liquid / vapour
  conduct: 4,                                 // Mixing: how fast heat moves to the cell's mean
  mixWater: 3,                                // Mixing: how fast a gas takes up the water around it
  cool: 0.55,                                 // a dry hot gas radiates this much heat per second
  glow: 0.7,                                  // heat above this is incandescent (body warmth isn't)
  sink: 6,                                    // Sink: how fast an Inflow particle drains its channel nearby
  bind: 3,                                    // Rigidity / Transport: how fast neighbours take on mass or space
  combustion: { ignite: 0.8, rate: 1.6, sparks: 0.15, airFeeds: 2, vacuum: 3 },
  expansion: { threshold: 5, minHeat: 0.6, vapourK: 0.6, radius: [50, 14], kick: 70, cooldown: 0.45, spend: 0.55 },
  advection: { k: 2.6, full: 3 },
  refraction: { rate: 6, index: { ice: 1, liquid: 0.5, vapour: 0.25, air: 0.35 }, bend: 1.2, disperse: 1.4 },
  growth: { rate: 1.4, maxGen: 2, sproutLife: [0.9, 1.5], cool: 0.6 },
  seed: { cool: 0.25, rate: 6, decay: 0.12, perSprout: 0.18 },
  transport: { clock: 2.5, minClock: 0.08, maxClock: 2, still: 10, gravity: 2600, gravityR: 200, gravityMin: 1.5 },
};
const LT = LAW_TUNE;

// A particle's substance. `sink` marks an Inflow particle: it is spent, not added.
export function newState(core, sign = 1) {
  const c = CORES[core];
  const st = { h: 0, w: 0, m: 0, a: 0, l: 0, f: 0, s: 0, core, gas: !!c.gas, sink: sign < 0, soot: false, held: false, dim: 0, gen: 0, clock: 1 };
  for (const k of CHANNELS) st[k] = (c.v[k] || 0) * (sign < 0 ? -1 : 1);
  return st;
}
// How much a particle holds heat. Light, space and mass carry no temperature of their own
// (mass is the Surge, not stone), so they take a mixture's temperature without changing it.
export function heatCap(st) {
  return 0.5 * Math.min(1, Math.abs(st.h)) + 1.5 * Math.abs(st.w) + Math.abs(st.f) + 0.3 * Math.abs(st.a);
}
export function phaseOf(st) {
  if (st.w <= LT.phase.wet) return null;
  if (st.h > LT.phase.vapour) return "vapour";
  if (st.h < LT.phase.ice) return "ice";
  return st.gas || st.held ? "mist" : "liquid"; // liquid water carried by a gas is mist; on its own it falls as drops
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
  let hc = 0, cap = 0, gas = 0;
  for (const { core, share } of mix) {
    const st = newState(core, sign);
    for (const k of CHANNELS) mean[k] += st[k] * share;
    const c = heatCap(st) * share;
    hc += st.h * c; cap += c;
    if (st.gas) gas += share;
  }
  const H = cap > 0 ? hc / cap : mean.h; // the mixture's temperature
  return { mean, H, sign, gas };
}
export function predictLaws(mix, polarity = "outflow") {
  const { mean, H, sign, gas } = mixtureSummary(mix, polarity);
  const has = (k, t = 0.05) => mean[k] > t;
  const laws = [];
  const add = (law, text) => laws.push({ law, text });
  const multi = mix.length > 1;
  if (sign < 0) { // an Inflow sigil's cores are all sinks: they drain the world, not each other
    if (Math.abs(mean.a) > 0.05 && multi) add("advection", "the vacuum pulls everything else in");
    add("sink", "Inflow: " + CHANNELS.filter((k) => mean[k] < -0.05).map((k) => CHANNEL_NAME[k]).join(", ") + " drawn out of the world");
    return { laws, H, phase: null, mean };
  }
  const phase = has("w") ? (H > LT.phase.vapour ? "vapour" : H < LT.phase.ice ? "ice" : "liquid") : null;
  if (phase) add("phase", { vapour: "water boils to vapour", ice: "water freezes to ice", liquid: gas > 0 ? "water hangs in the gas as mist" : "water stays liquid and falls" }[phase]);
  if (has("f") && H > LT.combustion.ignite) add("combustion", "heat burns life to ash; the ash sprouts once it cools");
  if (has("m") && (H > LT.expansion.minHeat + 0.1 || phase === "vapour") && (has("h") || phase === "vapour")) add("expansion", phase === "vapour" ? "vapour held by mass bursts out" : "heat held by mass bursts out");
  if (Math.abs(mean.a) > 0.05 && multi) add("advection", "the air carries everything else with it");
  if (has("l") && (phase || Math.abs(mean.a) > 0.05)) add("refraction", "light bends where the medium changes");
  if (has("m") && (Math.abs(mean.w) > 0.05 || Math.abs(mean.l) > 0.05 || Math.abs(mean.f) > 0.05 || has("h"))) add("rigidity", "mass makes the rest hold a hard shape");
  if (has("f") && H <= LT.growth.cool && ((phase === "liquid") || has("l"))) add("growth", "life grows where there is water or light");
  if (Math.abs(mean.s) > 0.05 && multi) {
    if (has("m")) add("transport", "space folds around mass: everything falls toward it");
    else if (Math.abs(H) > 0.15) add("transport", H < 0 ? "space keeps the time of what it holds: cold slows it" : "space keeps the time of what it holds: heat hurries it");
    else add("transport", "space carries the rest in hops");
  }
  return { laws, H, phase, mean };
}

// ---------------------------------------------------------------------------
// looks: composed channel by channel. Each channel contributes one motif:
//   heat → black-body glow, rising, flicker   · water → its phase (vapour, mist, drops, ice)
//   mass → hardness (it hardens whatever else the particle holds; alone it is a ring of impulse)
//   air → streaks along the motion            · light → brightness and size (it is emissive)
//   life → the leaf form                       · space → violet and hops
// Negative channels (Inflow, spent) have their own colour: cold, dust, crush, still, dark,
// withered, recall. Nothing here names a pair of channels or a compound.
// ---------------------------------------------------------------------------
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const BB = [[90, 20, 10], [200, 55, 20], [250, 130, 40], [255, 205, 110], [255, 250, 225]];
export function blackbody(h) { // h 0 → dark red, 1 → red-orange, 2 → orange, 3 → yellow, 4 → near white
  const t = clamp(h / 4, 0, 1) * 4, i = Math.min(3, Math.floor(t)), f = t - i;
  return BB[i].map((v, j) => lerp(v, BB[i + 1][j], f));
}
// motif table: colour (birth, death), emissive?, alpha, size (birth, death), drag, turbulence, buoyancy, flicker
export const MOTIFS = {
  heat: { c: null, emit: true, alpha: 0.9, size: [12, 4], drag: 1.6, turb: 70, buoy: -40, flicker: 0.5 },
  vapour: { c: [[255, 255, 255], [175, 180, 186]], emit: false, alpha: 0.22, size: [16, 34], drag: 1.8, turb: 90, buoy: -60, flicker: 0 },
  mist: { c: [[215, 228, 240], [150, 165, 182]], emit: false, alpha: 0.15, size: [24, 42], drag: 2.6, turb: 28, buoy: -3, flicker: 0 },
  liquid: { c: [[220, 240, 255], [70, 130, 210]], emit: true, alpha: 0.8, size: [7, 5], drag: 0.8, turb: 4, buoy: 170, flicker: 0, stretch: 2.6, shape: 3 },
  ice: { c: [[245, 252, 255], [40, 110, 175]], emit: true, alpha: 0.9, size: [9, 5], drag: 2.4, turb: 6, buoy: 35, flicker: 0.05, shape: 1 },
  mass: { c: [[225, 230, 255], [45, 55, 140]], emit: true, alpha: 0.9, size: [12, 18], drag: 3.5, turb: 0, buoy: 0, flicker: 0, shape: 2 },
  air: { c: [[235, 255, 248], [40, 140, 120]], emit: true, alpha: 0.85, size: [10, 6], drag: 0.7, turb: 160, buoy: -10, flicker: 0, stretch: 3, shape: 3 },
  light: { c: [[255, 255, 240], [210, 150, 20]], emit: true, alpha: 0.9, size: [22, 8], drag: 4, turb: 4, buoy: 0, flicker: 0.15 },
  life: { c: [[225, 255, 190], [40, 100, 30]], emit: true, alpha: 0.9, size: [9, 7], drag: 1.8, turb: 25, buoy: 20, flicker: 0, shape: 4 },
  space: { c: [[248, 225, 255], [70, 30, 115]], emit: true, alpha: 0.9, size: [8, 14], drag: 2, turb: 0, buoy: 0, flicker: 0.3, shape: 2 },
  soot: { c: [[90, 80, 74], [60, 55, 51]], emit: false, alpha: 0.2, size: [14, 36], drag: 1.5, turb: 50, buoy: -30, flicker: 0 },
  // spent (negative) channels
  cold: { c: [[200, 225, 255], [40, 60, 130]], emit: true, alpha: 0.55, size: [9, 15], drag: 2, turb: 18, buoy: 18, flicker: 0.1 },
  dust: { c: [[190, 165, 120], [130, 110, 80]], emit: false, alpha: 0.4, size: [6, 11], drag: 2, turb: 40, buoy: 25, flicker: 0 },
  crush: { c: [[150, 160, 230], [30, 35, 90]], emit: true, alpha: 0.7, size: [20, 5], drag: 3, turb: 0, buoy: 0, flicker: 0, shape: 2 },
  still: { c: [[150, 190, 180], [40, 70, 65]], emit: true, alpha: 0.5, size: [8, 4], drag: 1, turb: 30, buoy: 0, flicker: 0, stretch: 2.5, shape: 3 },
  dark: { c: [[20, 16, 26], [6, 5, 8]], emit: false, alpha: 0.55, size: [18, 30], drag: 3, turb: 10, buoy: 0, flicker: 0 },
  withered: { c: [[160, 140, 80], [80, 55, 30]], emit: false, alpha: 0.7, size: [9, 6], drag: 2, turb: 20, buoy: 15, flicker: 0, shape: 4 },
  recall: { c: [[230, 200, 255], [60, 20, 100]], emit: true, alpha: 0.9, size: [16, 5], drag: 2, turb: 0, buoy: 0, flicker: 0.3, shape: 2 },
};
const VIOLET = [175, 105, 225];

// The motifs a state is made of, with weights. Positive channels give their motif; negative
// channels give their spent motif.
function motifsOf(st, out) {
  out.length = 0;
  const ph = phaseOf(st);
  if (ph) out.push([ph, st.w * 1.2]);
  if (st.w < -LT.phase.wet) out.push(["dust", -st.w]);
  if (st.soot && st.h < 0.3) out.push(["soot", 1]);
  else if (st.h > LT.glow && !ph) out.push(["heat", Math.min(1.5, st.h / 1.5)]); // only incandescent heat glows
  if (st.h < -0.25 && !ph) out.push(["cold", -st.h]);
  if (st.m > 0.05) out.push(["mass", st.m * 0.7]); else if (st.m < -0.05) out.push(["crush", -st.m]);
  if (st.a > 0.05) out.push(["air", st.a * 0.6]); else if (st.a < -0.05) out.push(["still", -st.a * 0.8]);
  if (st.l > 0.05) out.push(["light", st.l * 1.3]); else if (st.l < -0.05) out.push(["dark", -st.l]);
  if (st.f > 0.05) out.push(["life", st.f]); else if (st.f < -0.05) out.push(["withered", -st.f]);
  if (st.s > 0.05) out.push(["space", st.s * 0.8]); else if (st.s < -0.05) out.push(["recall", -st.s * 0.8]);
  if (!out.length) out.push([st.soot ? "soot" : "cold", 0.3]);
  return out;
}
// Hardness: mass hardens what else the particle holds; ice is hard on its own.
function hardness(st) {
  const other = Math.max(Math.abs(st.w), Math.abs(st.l), Math.abs(st.f), Math.max(0, st.h) / 2, Math.abs(st.a));
  return Math.max(0, st.m) * (other > 0.2 ? 1 : 0) + (phaseOf(st) === "ice" ? 0.5 : 0);
}

const tmpM = [];
function compose(o, st, u) {
  const ms = motifsOf(st, tmpM);
  let W = 0, r = 0, g = 0, b = 0, emitW = 0, opaqueW = 0, alpha = 0, s0 = 0, s1 = 0, drag = 0, turb = 0, buoy = 0, flick = 0;
  const shapeW = {};
  let stretch = 1;
  for (const [k, w] of ms) {
    const M = MOTIFS[k];
    const c = M.c ? M.c[0].map((v, j) => lerp(v, M.c[1][j], u)) : blackbody(st.h * (1 - 0.6 * u)); // a flame's glow cools as it rises
    r += c[0] * w; g += c[1] * w; b += c[2] * w; W += w;
    if (M.emit) emitW += w; else opaqueW += w;
    alpha += M.alpha * w; drag += M.drag * w; flick += M.flicker * w;
    s0 += (k === "heat" ? 6 + 6 * Math.min(2, st.h) : M.size[0]) * w; s1 += M.size[1] * w;
    turb += M.turb * Math.min(1, w); buoy += M.buoy * Math.min(1, w); // forces add
    const sh = M.shape ?? 0; shapeW[sh] = (shapeW[sh] || 0) + w;
    if (M.stretch) stretch = Math.max(stretch, lerp(1, M.stretch, Math.min(1, w)));
  }
  r /= W; g /= W; b /= W;
  // light is emissive: it brightens and enlarges whatever carries it; heat does too, less
  const E = Math.max(0, st.l) + Math.max(0, st.h) / 3;
  if (E > 0.2) { const t = Math.min(0.5, (E - 0.2) * 0.3); r = lerp(r, 255, t); g = lerp(g, 255, t); b = lerp(b, 245, t); }
  if (Math.abs(st.s) > 0.3) { r = lerp(r, VIOLET[0], 0.15); g = lerp(g, VIOLET[1], 0.15); b = lerp(b, VIOLET[2], 0.15); }
  const sizeK = 1 + 0.35 * Math.max(0, E - 0.8);
  // shape: the heaviest motif's form, unless mass has hardened the particle
  const hard = hardness(st);
  let shape = 0, best = -1;
  for (const k in shapeW) if (shapeW[k] > best) { best = shapeW[k]; shape = +k; }
  if (hard >= 0.35) { shape = 1; if (st.m > 0.35) stretch = Math.max(stretch, 1.5); } // mass-made shards are long
  o.r = r; o.g = g; o.b = b;
  o.blend = opaqueW > emitW ? "alpha" : "add";
  o.alpha = alpha / W;
  o.szA = (s0 / W) * sizeK; o.szB = (s1 / W) * sizeK;
  o.drag = (drag / W) * (hard >= 0.35 ? 0.45 : 1);           // hard things carry their momentum
  o.turb = turb * (1 - 0.85 * clamp(Math.max(0, st.m), 0, 1)); // mass resists the eddies
  o.buoy = buoy + 25 * Math.max(0, st.m) * (hard >= 0.35 ? 1 : 0);
  o.flicker = flick / W; o.shape = shape; o.stretch = stretch;
  o.hop = Math.abs(st.s) > 0.3 && st.clock > 0.5;
  o.hard = hard >= 0.35;
  o.kind = label(st, o);
}
// A short descriptive label for tallies and debugging (never used to decide anything).
export function label(st, o) {
  const ph = phaseOf(st);
  const parts = [];
  if (ph) parts.push(ph);
  if (st.soot && st.h < 0.3) parts.push("soot");
  else if (st.h > LT.glow && !ph) parts.push("hot");
  if (st.h < -0.25 && !ph) parts.push("cold");
  for (const [k, n, neg] of [["m", "mass", "crush"], ["a", "air", "still"], ["l", "light", "dark"], ["f", "life", "withered"], ["s", "space", "recall"]]) {
    if (st[k] > 0.3) parts.push(n); else if (st[k] < -0.3) parts.push(neg);
  }
  if (st.w < -0.3) parts.push("dust");
  if (o && o.hard) parts.push("hard");
  return parts.join("+") || "faint";
}
function mirror(st) { // what an Inflow particle is made of before it is spent: the world's own stuff
  const o = { ...st, sink: false };
  for (const k of CHANNELS) o[k] = -st[k];
  return o;
}

const tmpA = {}, tmpB = {};
export function look(p, u) {
  const st = p.st;
  if (!st.sink) compose(p, st, u);
  else {
    // Inflow: the world's stuff, drawn in and spent on the way (Law VII)
    compose(tmpA, mirror(st), u);
    compose(tmpB, st, u);
    const t = clamp((u - 0.15) / 0.7, 0, 1), from = t < 0.55 ? tmpA : tmpB;
    p.r = lerp(tmpA.r, tmpB.r, t); p.g = lerp(tmpA.g, tmpB.g, t); p.b = lerp(tmpA.b, tmpB.b, t);
    p.alpha = lerp(tmpA.alpha, tmpB.alpha, t);
    p.szA = tmpA.szA; p.szB = tmpB.szB;
    for (const k of ["shape", "blend", "drag", "flicker", "stretch", "hop", "hard", "kind"]) p[k] = from[k];
    p.buoy = from.buoy * 0.3; p.turb = from.turb * 0.5;
  }
  if (st.dim > 0 && p.blend === "add") p.alpha *= 1 - 0.85 * Math.min(1, st.dim); // darkness swallows glow
}

// ---------------------------------------------------------------------------
// the chemistry: a coarse field the particles meet in, and the laws, run every frame
// ---------------------------------------------------------------------------
// emit(kind, x, y, vx, vy, opts): the host spawns a particle. kind "state" carries opts.st;
// "flash", "ring", "image", "spark" are fixed-look products of a law.
//
// The laws, all over channels:
//   Mixing      heat flows to the mean of everything that can hold it; a gas takes up the
//               water around it; water's phase follows its heat; dry hot gas radiates.
//   Combustion  heat above ignition burns life (fuel) into heat and soot; the ash keeps a seed
//               that sprouts once the place cools. Moving air feeds fire, a vacuum starves it.
//   Expansion   heat or vapour held in by mass bursts out; the heat becomes motion.
//   Advection   moving air carries everything with it (mass resists).
//   Refraction  light bends, and splits by colour, where the medium is dense (ice, water,
//               vapour, moving air), in proportion to how dense.
//   Rigidity    matter takes on the mass of its cell (and the looks harden it).
//   Growth      cool life multiplies where there is liquid water or light.
//   Transport   neighbours take on space; space folds toward mass; space keeps the time of
//               what is in it, slower when cold and faster when hot.
//   Sink        an Inflow particle drains its channel from what is around it.
export function createChemistry({ emit, rnd = Math.random, cell = LT.cell } = {}) {
  let cols = 0, rows = 0, n = 0;
  const F = {};
  const KEYS = ["cnt", "gas", "cap", "hc", "w", "wl", "wi", "wv", "m", "mn", "aa", "an", "fx", "fy", "l", "f", "s", "sh", "sw", "sf", "ln"];
  let seed, heatMem, cool;
  const touched = [];
  const stats = { laws: {}, events: 0 };
  const bump = (k, v = 1) => (stats.laws[k] = (stats.laws[k] || 0) + v);
  let attractors = [];

  function resize(w, h) {
    cols = Math.max(1, Math.ceil(w / cell)); rows = Math.max(1, Math.ceil(h / cell)); n = cols * rows;
    for (const k of KEYS) F[k] = new Float32Array(n);
    seed = new Float32Array(n); heatMem = new Float32Array(n); cool = new Float32Array(n);
    touched.length = 0;
  }
  const idx = (x, y) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return -1;
    return cy * cols + cx;
  };
  const centre = (i) => [((i % cols) + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell];

  function step(parts, dt) {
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
        if (st.gas || phaseOf(st) === "vapour") F.gas[i]++; // vapour is a gas too
        if (st.w > LT.phase.wet) {
          F.w[i] += st.w;
          const ph = phaseOf(st);
          if (ph === "vapour") F.wv[i] += st.w; else if (ph === "ice") F.wi[i] += st.w; else F.wl[i] += st.w;
        }
        if (st.m > 0) F.m[i] += st.m;
        if (st.l > 0) F.l[i] += st.l;
        if (st.f > 0) F.f[i] += st.f;
      } else {
        // a sink: what it takes from around it (its own cell and the eight next to it)
        const cx = i % cols, cy = (i - cx) / cols;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const x2 = cx + ox, y2 = cy + oy; if (x2 < 0 || y2 < 0 || x2 >= cols || y2 >= rows) continue;
          const j = y2 * cols + x2, wgt = ox || oy ? 0.5 : 1;
          if (F.cnt[j] === 0 && j !== i) { touched.push(j); F.cnt[j] = 1e-6; }
          if (st.h < 0) F.sh[j] += -st.h * wgt; if (st.w < 0) F.sw[j] += -st.w * wgt;
          if (st.f < 0) F.sf[j] += -st.f * wgt; if (st.l < 0) F.ln[j] += -st.l * wgt;
          if (st.m < 0) F.mn[j] += -st.m * wgt;
        }
      }
      const aa = Math.abs(st.a);
      if (aa > 0) { F.aa[i] += aa; F.fx[i] += p.vx * aa; F.fy[i] += p.vy * aa; if (st.a < 0) F.an[i] += aa; }
      if (st.s) F.s[i] += Math.abs(st.s);
    }
    // 2. cell laws: Expansion, and the wells of Transport
    attractors = [];
    const X = LT.expansion, TT = LT.transport;
    for (const i of touched) {
      const Hm = F.cap[i] > 0 ? F.hc[i] / F.cap[i] : 0;
      heatMem[i] = Math.max(heatMem[i] * Math.exp(-3 * dt), Hm);
      if (cool[i] > 0) { cool[i] -= dt; continue; }
      const P = Math.max(0, Hm - X.minHeat) * F.m[i] + X.vapourK * F.wv[i] * Math.min(F.m[i], 4);
      const Pin = F.sh[i] * F.m[i];
      if (P > X.threshold || Pin > X.threshold) {
        const [cx, cy] = centre(i);
        expand(parts, cx, cy, Math.max(P, Pin), P >= Pin, F.wv[i] > F.m[i] * 0.5);
        bump("expansion"); stats.events++;
      }
      if (F.s[i] > TT.gravityMin && F.m[i] > TT.gravityMin) { const [x, y] = centre(i); attractors.push({ x, y, k: Math.min(F.s[i], F.m[i]) }); }
    }
    if (attractors.length > 4) attractors = attractors.sort((a, b) => b.k - a.k).slice(0, 4);
    if (attractors.length) bump("transport");
    // 3. particle laws
    for (const p of parts) {
      const st = p.st; if (!st) continue;
      if (p.ci >= 0) particleLaws(p, st, p.ci, dt);
      for (const A of attractors) { // space folds toward mass: everything falls in
        const dx = A.x - p.x, dy = A.y - p.y, d = Math.hypot(dx, dy);
        if (d < TT.gravityR && d > 4) { const g = (TT.gravity * Math.min(3, A.k / 3)) / (d + 40); p.vx += (dx / d) * g * dt; p.vy += (dy / d) * g * dt; }
      }
    }
    // 4. the persistent field: ash that has cooled sprouts (the second half of Combustion)
    const S = LT.seed;
    for (let i = 0; i < n; i++) {
      if (seed[i] <= 0) continue;
      seed[i] -= S.decay * dt;
      if (F.cnt[i] === 0) heatMem[i] *= Math.exp(-3 * dt);
      if (heatMem[i] < S.cool && rnd() < S.rate * seed[i] * dt) {
        const cx = ((i % cols) + rnd()) * cell, cy = (Math.floor(i / cols) + rnd()) * cell;
        const st = newState("bloom", 1); st.gen = LT.growth.maxGen;
        emit("state", cx, cy, (rnd() - 0.5) * 20, -40 - rnd() * 40, { st, life: lerp(LT.growth.sproutLife[0], LT.growth.sproutLife[1], rnd()), sizeMul: 0.9 });
        seed[i] -= S.perSprout; bump("sprout");
      }
    }
  }

  function particleLaws(p, st, i, dt) {
    const cnt = Math.max(1, F.cnt[i]);
    const cap = F.cap[i], Hm = cap > 0 ? F.hc[i] / cap : st.h;
    const air = F.aa[i] > 0.05 ? Math.min(1, Math.max(0, F.aa[i] - F.an[i]) / LT.advection.full) : 0; // moving air here
    const vacuum = Math.min(1, F.an[i] / LT.advection.full);
    const ph0 = phaseOf(st);
    if (!st.sink) {
      // Mixing: heat flows to the cell's mean; a gas takes up the water around it
      if (cap > 0) st.h += (Hm - st.h) * Math.min(1, LT.conduct * dt);
      if (st.gas && F.w[i] > 0) {
        const wm = F.w[i] / cnt;
        if (wm > st.w) { st.w += (wm - st.w) * Math.min(1, LT.mixWater * dt); bump("mixing", 0.02); }
      }
      // a dry hot gas radiates; moving air feeds fire (it cools slower), a vacuum starves it
      if (st.h > 0 && !phaseOf(st)) {
        const C = LT.combustion;
        st.h -= LT.cool * dt * (1 + C.vacuum * vacuum) / (1 + C.airFeeds * air);
        if (st.h > 0.4 && !st.f) st.soot = true;
      }
      st.held = F.gas[i] / cnt > 0.3;                // droplets in a place that is mostly gas stay aloft
      const ph = phaseOf(st);
      if (ph !== ph0 && (ph === "vapour" || ph === "ice" || ph0 === "vapour" || ph0 === "ice")) bump("phase", 0.2);
      // Sink: an Inflow particle nearby drains its channel
      if (F.sh[i] > 0 && st.h > -0.3) { st.h -= LT.sink * (F.sh[i] / cnt) * dt * 2; bump("sink", 0.02); }
      if (F.sw[i] > 0 && st.w > 0) { st.w = Math.max(0, st.w - LT.sink * (F.sw[i] / cnt) * dt * 1.5); bump("sink", 0.02); }
      if (F.sf[i] > 0 && st.f > 0) { st.f -= LT.sink * (F.sf[i] / cnt) * dt * 1.5; bump("sink", 0.02); }
      st.dim = F.ln[i] > 0 ? Math.min(1, F.ln[i] * 0.35) : Math.max(0, st.dim - dt * 2);
      if (F.mn[i] > 0) { const [cx, cy] = centre(i); p.vx += (cx - p.x) * 4 * dt; p.vy += (cy - p.y) * 4 * dt; }
      // Rigidity: matter takes on the mass of its cell
      if (st.m < 0.6 && F.m[i] > 0.5 && (st.w > LT.phase.wet || st.l > 0.3 || st.f > 0.3 || st.h > 0.3)) {
        const mm = F.m[i] / cnt;
        if (mm > st.m) { st.m += (mm - st.m) * Math.min(1, LT.bind * dt); bump("rigidity", 0.05); }
      }
      // Combustion: heat burns life; the ash keeps its seed in the field
      const C = LT.combustion;
      if (st.f > 0.1 && Hm > C.ignite) {
        const b = C.rate * dt * st.f * (1 + C.airFeeds * air);
        st.f -= b; st.h += b * 1.4; st.soot = true;
        seed[i] += b; bump("combustion", 0.1);
        if (rnd() < C.sparks) emit("spark", p.x, p.y, (rnd() - 0.5) * 160, -60 - rnd() * 120, { col: blackbody(2.6) });
      }
      // Growth: cool life multiplies where there's liquid water or light
      const G = LT.growth;
      if (st.f > 0.3 && st.gen < G.maxGen && Hm < G.cool && (F.wl[i] > 0.3 || F.l[i] > 0.5)) {
        const g = G.rate * dt * (Math.min(1, F.wl[i] / 2) + Math.min(1, F.l[i] / 3));
        if (rnd() < g) {
          const c = newState("bloom", 1); c.gen = st.gen + 1;
          emit("state", p.x, p.y, (rnd() - 0.5) * 30, -30 - rnd() * 50, { st: c, life: lerp(G.sproutLife[0], G.sproutLife[1], rnd()), sizeMul: 0.8 });
          bump("growth");
        }
      }
      // Refraction: light bends, and splits by colour, in a dense medium
      if (st.l > 0.3) {
        const R = LT.refraction, I = R.index;
        const nIdx = (I.ice * F.wi[i] + I.liquid * F.wl[i] + I.vapour * F.wv[i] + I.air * Math.max(0, F.aa[i] - F.an[i])) / cnt;
        if (nIdx > 0.05 && rnd() < R.rate * Math.min(1, nIdx) * dt) {
          const v = Math.hypot(p.vx, p.vy), sp = Math.max(v, 140) * (0.8 + 0.6 * rnd());
          const ang = Math.atan2(p.vy, p.vx) + (rnd() - 0.5) * 2 * R.bend * Math.min(1, nIdx);
          const disperse = Math.min(1, nIdx * R.disperse);  // denser media split colours more
          emit("image", p.x, p.y, Math.cos(ang) * sp, Math.sin(ang) * sp, { col: [p.r, p.g, p.b], hue: rnd(), disperse, size: p.sz || 14 });
          bump("refraction");
        }
      }
    }
    // Advection: moving air carries everything with it (mass resists)
    if (F.aa[i] > 0.05 && !st.a) {
      const fx = F.fx[i] / F.aa[i], fy = F.fy[i] / F.aa[i], strength = Math.min(1, F.aa[i] / LT.advection.full);
      const k = LT.advection.k * strength * dt * (1 - 0.7 * clamp(st.m, 0, 1));
      p.vx += (fx - p.vx) * k; p.vy += (fy - p.vy) * k;
      bump("advection", 0.02);
    }
    // Transport: neighbours take on space; space keeps the time of what is in it
    const T2 = LT.transport;
    if (!st.sink && F.s[i] > 0.5) {
      if (Math.abs(st.s) < 0.5) { const ss = F.s[i] / cnt; if (ss > st.s) { st.s += (ss - st.s) * Math.min(1, LT.bind * dt); bump("transport", 0.05); } }
      st.clock = clamp(1 + T2.clock * Hm, T2.minClock, T2.maxClock);
      if (st.clock !== 1) {
        p.t += dt * (st.clock - 1);                              // ages slower when cold, faster when hot
        if (st.clock < 1) { const k = Math.exp(-T2.still * (1 - st.clock) * dt); p.vx *= k; p.vy *= k; }
        if (Math.abs(st.clock - 1) > 0.3) bump("transport", 0.05);
      }
    } else st.clock = 1;
  }

  function expand(parts, x, y, P, out, steam) {
    const X = LT.expansion, r = X.radius[0] + X.radius[1] * Math.sqrt(P);
    const kick = X.kick * Math.sqrt(P);
    for (const p of parts) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d > r) continue;
      const fall = 1 - d / r, ux = d > 0.5 ? dx / d : rnd() - 0.5, uy = d > 0.5 ? dy / d : rnd() - 0.5;
      const s = (out ? 1 : -1) * kick * fall * (0.6 + 0.8 * rnd());
      p.vx += ux * s; p.vy += uy * s - (steam && out ? kick * 0.5 * fall : 0); // vapour vents upward too
      if (p.st && p.st.h > 0) p.st.h *= 1 - X.spend * fall; // the heat became motion
    }
    const cr = Math.ceil(r / cell), cx0 = Math.floor(x / cell), cy0 = Math.floor(y / cell);
    for (let yy = cy0 - cr; yy <= cy0 + cr; yy++) for (let xx = cx0 - cr; xx <= cx0 + cr; xx++) if (xx >= 0 && yy >= 0 && xx < cols && yy < rows) cool[yy * cols + xx] = X.cooldown;
    emit("flash", x, y, 0, 0, { P, out, steam, r });
  }

  return { resize, step, stats, get attractors() { return attractors; } };
}
