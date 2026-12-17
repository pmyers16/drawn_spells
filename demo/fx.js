// fx.js — the procedural effects layer (SDS §24). Prototype for the /fx page.
//
//   const fx = createFx(stageElement);
//   fx.play({ parse, spell }, strokes, { origin, R })   // compose and play a cast
//   fx.replay()
//
// effect = compose(spell description, seed). Nothing here is authored per spell:
//   heart  → substance  (each particle is made of one core's channels, in the drawn ratio;
//                         the laws in substance.js combine them where they meet, and every
//                         particle's look follows from its state: no presets, no overrides)
//   vessel → carrier rig (projectile, beam, burst, cone, ward, sentinel, sustained, fountain)
//   rim    → operators   (split, shatter, widen, echo, pulse, orbit, brace, stagger, wall)
//   polarity → the sign of the substance (Inflow drains its channels) and the direction of flow;
//   leak → spray emitter; Q and the hand → noise; ink → the charge
//
// The stage is read top-down: fore is "up the screen" from the sigil, turned by the aim.
// Rendering: WebGL point sprites (additive + alpha passes), with a Canvas 2D fallback.
import { createChemistry, newState, look, mixOf, predictLaws, CORES } from "./substance.js";

// ---------------------------------------------------------------------------
// FX_TUNE — every effect number in one place (SDS §24.13 is the catalogue).
// Units: px are tuning pixels (CSS pixels on a phone, where a sigil at Arm size has R ≈ 95);
// on a bigger stage the whole effect is simulated in these units and scaled up when drawn
// (stage.refShortSide). R is the sigil's outer vessel radius; "a + b·i" pairs
// are [a, b] with i the cast's intensity (≈ √(potency / 18), clamped 0.55–1.8).
// ---------------------------------------------------------------------------
export const FX_TUNE = {
  stage: {
    dim: 0.66, dimIn: 3, dimOut: 1.5,      // darkening while a spell plays: level, fade in / out per second
    sizeScale: 1.4,                         // every particle's size ×
    maxWebGL: 6000, maxWebGLReduced: 2500, max2D: 1500, max2DReduced: 700,
    thinFrom: 0.6,                          // emission starts thinning when the pool passes this share of the cap
    reachMin: 180, reachMaxFrac: 0.55,      // how far a projectile flies, px (and fraction of the stage height)
    refShortSide: 380,                      // the stage's short side the numbers were tuned at (a phone); larger stages scale up
    maxSpritePx: 340,                       // the largest sprite in tuning px (a stagger ring), to keep it under the GPU's point limit
  },
  intensity: { potencyRef: 18, min: 0.55, max: 1.8 },
  quality: { jitterPx: 5, flicker: 0.9 },   // × (1 − Q)
  hand: { hot: 1.2, cold: 0.85 },           // brightness ×
  charge: { dur: 0.5, every: 3, size: [9, 3], life: [0.45, 0.75], alpha: 0.75 },
  projectile: { speed: 520, trail: [110, 80], curveGain: 1.3, lobGrow: 1.4, maxFlight: 3, headSize: 1.8, headLife: 0.12, braceHead: 0.4, smokeAlpha: 0.18, masterworkSparks: 0.5 },
  impact: { count: [90, 60], speed: [60, 280], braceSpeed: 1.3, implodeRadius: [30, 80], smokePuffs: 10 },
  shatter: { speed: 380, range: 0.3, size: 0.55, fan: 0.7, gain: 0.5 },
  pulse: { interval: 1.0, gain: 0.8 },
  echo: { interval: 0.4, falloff: 0.7 },
  beam: { dur: 1.5, sustainedDur: 3.5, rate: [260, 200], width: 10, flow: 160, lanceSweepDeg: 60, endGain: 0.6, rangeMin: 0.4, rangeMax: 1.6 },
  burst: { radius: 1.9, dur: 0.45, rate: [700, 400], speed: [1.6, 3.0], wallStretch: 0.9, bias: 0.5 },
  cone: { dur: 0.9, fountainDur: 3.5, rate: [420, 240], speed: [260, 520], extraWidthDeg: 20, halfMinDeg: 15, halfMaxDeg: 90 },
  ward: { dur: 4, shell: [1.15, 0.22], rate: [180, 80], wallStretch: 0.6, turn: 30, gain: 0.7 },
  sentinel: { wardGain: 0.6, dur: 3.6, shots: 3, firstShot: 0.5, interval: 1.0, shotGain: 0.8 },
  spray: { rate: 500, dur: 0.6, speed: [180, 380], gain: 0.5, casterDist: 3.2 },
  orbit: { radius: 1.35, speed: 3, dur: 3, life: 0.35, size: 1.2 },
  shockwave: { rings: 3, size: [20, 160], life: 0.5, perRing: 0.12, alpha: 0.7, perStagger: 0.5 },
  spin: { swirl: 4.5, helixOmega: 14, helix: [11, 16], wardTurn: 3, beamSweepPerDeg: 2 },
  modifiers: { widen: 0.3, brace: 0.75 },
  sparks: { speed: [80, 220], size: [5, 1], life: 0.3 },  // a material's "spark" is the chance per frame
  fizzle: { count: 70, speed: [40, 200], fall: 140 },
  substance: { life: [0.45, 1.1] },      // a substance particle's lifetime, s (the laws can stretch it: stasis)
  products: { flash: 14, steamJet: 22 }, // particles per √pressure in an Expansion: a hot flash, or a steam jet
};
const T = FX_TUNE;

// Fixed looks for the pieces that aren't substance: law products and the ink.
const FIXED = { cols: [[255, 255, 245], [255, 255, 245], [200, 200, 200]], shape: 0, size: [9, 3], life: [0.4, 0.8], buoy: 0, turb: 0, drag: 2, flicker: 0, alpha: 0.9 };
const RING = { ...FIXED, cols: [[255, 255, 255], [235, 225, 210], [150, 140, 130]], shape: 2, size: [16, 120], life: [0.4, 0.4], drag: 0, alpha: 0.7 };
const FLASH = { ...FIXED, cols: [[255, 255, 255], [255, 220, 140], [230, 110, 40]], size: [46, 14], life: [0.18, 0.4], drag: 3 };
const SPARK = { ...FIXED, size: [5, 1], life: [0.25, 0.4], drag: 3 };
const RAY = { ...FIXED, shape: 3, size: [9, 6], life: [0.35, 0.6], drag: 0.6, stretch: 3, alpha: 0.85 };
const GHOST = { ...FIXED, life: [0.3, 0.45], drag: 1, alpha: 0.28 };
function spectral(h) { // a rainbow hue for light split through ice
  const c = (n) => { const k = (n + h * 6) % 6; return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))) * 0.6 + 100; };
  const rgb = [c(5), c(3), c(1)];
  return [rgb.map((v) => Math.min(255, v + 60)), rgb, rgb.map((v) => v * 0.6)];
}

// ---------------------------------------------------------------------------
// substance (SDS §24.4): the heart is a mixture, not a look. substance.js holds the cores'
// channel vectors, the eight laws and the look-from-state function; here we only pick which
// core each new particle is made of, in the ratio of the drawn areas.
// ---------------------------------------------------------------------------
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rad = (d) => (d * Math.PI) / 180;

export function resolveMix(spell, parse) {
  const mix = mixOf(parse);
  const speed = mix.reduce((a, m) => a + CORES[m.core].speed * m.share, 0);
  const spark = mix.reduce((a, m) => a + CORES[m.core].spark * m.share, 0);
  // colours for the fixed-look pieces (the ink charge, shockwave rings, sparks): the dominant core's own look
  const probe = { st: newState(mix[0].core, 1) };
  const cols = [0, 0.5, 1].map((u) => { look(probe, u); return [probe.r, probe.g, probe.b]; });
  return { mix, speed, spark, cols, predicted: predictLaws(mix, spell.polarity) };
}

// ---------------------------------------------------------------------------
// seeded randomness (SDS §24.8)
// ---------------------------------------------------------------------------
function hashString(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------------------
// renderers
// ---------------------------------------------------------------------------
const VS = `
attribute vec2 a_pos; attribute float a_size; attribute vec4 a_col; attribute vec3 a_shp;
uniform vec2 u_res; uniform float u_dpr;
varying vec4 v_col; varying vec3 v_shp;
void main() {
  vec2 c = a_pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = a_size * u_dpr * max(1.0, a_shp.z);
  v_col = a_col; v_shp = a_shp;
}`;
const FS = `
precision mediump float;
varying vec4 v_col; varying vec3 v_shp;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float c = cos(v_shp.y), s = sin(v_shp.y);
  vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  q.y *= max(1.0, v_shp.z);
  float a;
  int shape = int(v_shp.x + 0.5);
  if (shape == 1) { float d = abs(q.x) * 1.7 + abs(q.y); a = smoothstep(1.0, 0.55, d); }
  else if (shape == 2) { float r = length(q); a = smoothstep(0.28, 0.0, abs(r - 0.68)); }
  else if (shape == 4) { float d = length(vec2(q.x * 1.7, q.y)); a = smoothstep(1.0, 0.75, d); }
  else { a = exp(-3.2 * dot(q, q)); if (dot(q, q) > 1.0) a = 0.0; }
  gl_FragColor = vec4(v_col.rgb * v_col.a * a, v_col.a * a);
}`;
const STRIDE = 10; // x y size r g b a shape angle stretch

function makeGL(canvas) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const loc = (n) => gl.getAttribLocation(prog, n);
  const F = 4;
  const attr = (n, size, off) => { const l = loc(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE * F, off * F); };
  attr("a_pos", 2, 0); attr("a_size", 1, 2); attr("a_col", 4, 3); attr("a_shp", 3, 7);
  const uRes = gl.getUniformLocation(prog, "u_res"), uDpr = gl.getUniformLocation(prog, "u_dpr");
  gl.enable(gl.BLEND);
  let data = new Float32Array(STRIDE * 6000);
  const pointRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
  return {
    kind: "webgl",
    maxPoint: pointRange ? pointRange[1] : 64,
    draw(parts, w, h, dpr, dim = 0) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      // the room darkens while a spell plays (premultiplied dark brown), so light reads on paper
      gl.clearColor(0.09 * dim, 0.066 * dim, 0.047 * dim, dim); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, w, h); gl.uniform1f(uDpr, dpr);
      if (parts.length * STRIDE > data.length) data = new Float32Array(parts.length * STRIDE * 2);
      for (const pass of ["alpha", "add"]) {
        let n = 0;
        for (const p of parts) {
          if (p.blend !== pass) continue;
          const o = n * STRIDE;
          data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.sz;
          data[o + 3] = p.r / 255; data[o + 4] = p.g / 255; data[o + 5] = p.b / 255; data[o + 6] = p.a;
          data[o + 7] = p.shape; data[o + 8] = p.ang; data[o + 9] = p.stretch;
          n++;
        }
        if (!n) continue;
        gl.blendFunc(gl.ONE, pass === "add" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
        gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * STRIDE), gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.POINTS, 0, n);
      }
    },
  };
}
function make2D(canvas) {
  const g = canvas.getContext("2d");
  return {
    kind: "2d", maxPoint: Infinity,
    draw(parts, w, h, dpr, dim = 0) {
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      if (dim > 0) { g.fillStyle = `rgba(23,17,12,${dim})`; g.fillRect(0, 0, w, h); }
      for (const pass of ["alpha", "add"]) {
        g.globalCompositeOperation = pass === "add" ? "lighter" : "source-over";
        for (const p of parts) {
          if (p.blend !== pass || p.a < 0.02) continue;
          g.fillStyle = `rgba(${p.r | 0},${p.g | 0},${p.b | 0},${Math.min(1, p.a)})`;
          if (p.shape === 2) { g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(1, p.sz * 0.12); g.beginPath(); g.arc(p.x, p.y, p.sz * 0.34, 0, Math.PI * 2); g.stroke(); continue; }
          g.beginPath();
          if (p.stretch > 1.2) g.ellipse(p.x, p.y, p.sz * 0.25, p.sz * 0.25 * p.stretch, p.ang, 0, Math.PI * 2);
          else g.arc(p.x, p.y, p.sz * 0.3, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalCompositeOperation = "source-over";
    },
  };
}

// ---------------------------------------------------------------------------
// the effect system
// ---------------------------------------------------------------------------
// scale: screen px per tuning px. Leave it out to follow the stage (short side ÷ refShortSide);
// pass a number to pin it (the contact sheets use 1).
export function createFx(stage, { forceCanvas2D = false, scale: fixedScale = null } = {}) {
  const canvas = document.createElement("canvas");
  canvas.id = "fxLayer";
  Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none" });
  stage.appendChild(canvas);
  let renderer = null;
  if (!forceCanvas2D) { try { renderer = makeGL(canvas); } catch (e) { console.warn("WebGL unavailable:", e); renderer = null; } }
  if (!renderer) renderer = make2D(canvas);
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const MAX = renderer.kind === "webgl" ? (reduced ? T.stage.maxWebGLReduced : T.stage.maxWebGL) : (reduced ? T.stage.max2DReduced : T.stage.max2D);

  // W, H are the stage in tuning px; k is screen px per tuning px. Everything (positions,
  // speeds, sizes, the chemistry field) lives in tuning px, so the effect keeps its size
  // relative to the sigil on any screen; the renderer scales it up by k.
  let W = 0, H = 0, dpr = 1, k = 1;
  const resize = () => {
    const r = stage.getBoundingClientRect();
    k = fixedScale || Math.max(0.5, Math.min(r.width, r.height) / T.stage.refShortSide) || 1;
    // the canvas's own resolution: the device's, but never so fine that the biggest sprite
    // passes the GPU's point-size limit (soft glows lose nothing at 1×)
    dpr = Math.min(2, window.devicePixelRatio || 1, Math.max(1, renderer.maxPoint / (T.stage.maxSpritePx * k)));
    W = r.width / k; H = r.height / k;
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    chem.resize(W, H);
  };
  new ResizeObserver(resize).observe(stage);

  let parts = [], actors = [], events = [], time = 0, running = false, last = 0, rnd = Math.random, dim = 0;
  // the chemistry (SDS §24.4): a coarse field the particles meet in; its laws spawn products here
  const chem = createChemistry({ emit: product, rnd: () => rnd() });
  resize();

  const DIM = T.stage.dim, SIZE = T.stage.sizeScale;
  let lastCast = null;
  const stats = { peak: 0, spawned: 0, get laws() { return chem.stats.laws; } };
  const P = T.products;
  // products of the laws: new substance, or fixed-look flashes, rings, rays, ghosts and sparks
  function product(kind, x, y, vx, vy, o = {}) {
    if (kind === "state") return spawn({ st: o.st }, x, y, vx, vy, { life: o.life, sizeMul: o.sizeMul, intensity: 0.9 });
    if (kind === "ring") return spawn(RING, x, y, vx, vy, { size: o.size?.[0], size1: o.size?.[1], life: o.life });
    if (kind === "spark") return spawn(SPARK, x, y, vx, vy, { cols: [[255, 255, 255], o.col, o.col.map((v) => v * 0.5)] });
    if (kind === "image") { // Refraction: a bent copy of the light, split into colour by a dense medium
      const sp = spectral(o.hue), c = sp.map((col) => col.map((v, j) => lerp(o.col[j], v, o.disperse)));
      return spawn(o.disperse > 0.5 ? RAY : GHOST, x, y, vx, vy, { cols: c, size: o.disperse > 0.5 ? undefined : o.size, size1: o.disperse > 0.5 ? undefined : o.size * 1.3, alpha: 0.3 + 0.55 * o.disperse });
    }
    if (kind === "flash") { // Expansion: the heat (or steam) held in by mass bursts out
      const k = Math.sqrt(o.P);
      if (o.steam) for (let i = 0; i < P.steamJet * k; i++) {
        const st = newState("rime", 1); st.h = 0.6;
        const a = -Math.PI / 2 + (rnd() - 0.5) * 1.4, sp = 120 + rnd() * 260 * k / 3;
        spawn({ st }, x, y, Math.cos(a) * sp, Math.sin(a) * sp, { life: 0.8 + rnd() * 0.8, sizeMul: 1.3 });
      }
      else for (let i = 0; i < P.flash * k; i++) spawn(FLASH, x + (rnd() - 0.5) * 10, y + (rnd() - 0.5) * 10, (rnd() - 0.5) * 120, (rnd() - 0.5) * 120, { sizeMul: 0.6 + 0.4 * k / 3 });
      for (let i = 0; i < 2; i++) spawn(RING, x, y, 0, 0, { size: 16, size1: o.r * 2.2, life: 0.35 + 0.12 * i, cols: o.out ? undefined : [[150, 160, 230], [80, 90, 180], [30, 35, 90]] });
    }
  }

  // -- particles ------------------------------------------------------------------
  // m is either { st } (a particle of substance: its look follows its state every frame) or a
  // fixed look (cols, shape, …) for products such as the ink charge, rings, rays and sparks.
  function spawn(m, x, y, vx, vy, o = {}) {
    // budget (SDS §24.7): emission thins out as the pool fills, instead of overflowing
    const soft = MAX * T.stage.thinFrom;
    if (parts.length >= MAX || (parts.length > soft && rnd() < (parts.length - soft) / (MAX - soft))) return null;
    const st = m.st || null;
    const lifeR = st ? T.substance.life : m.life;
    const life = (o.life ?? lerp(lifeR[0], lifeR[1], rnd())) * (o.lifeMul ?? 1);
    const p = {
      x, y, vx, vy, t: 0, life, st,
      ang: o.ang ?? rnd() * Math.PI * 2, spin: o.spin ?? (rnd() - 0.5) * 4,
      jitter: o.jitter ?? 0, toward: o.toward || null, swirl: o.swirl ?? 0, qflicker: o.flicker ?? 0,
      r: 0, g: 0, b: 0, a: 0, sz: 0,
    };
    if (st) {
      p.gain = o.intensity ?? 1; p.sizeMul = (o.sizeMul ?? 1) * SIZE;
      p.buoyMul = o.buoyMul ?? 1; p.turbMul = o.turbMul ?? 1;
      p.shapeOv = o.shape ?? null; p.stretchOv = o.stretch ?? null; // a rig's motif (spin streaks) beats the substance's shape
      look(p, 0);
    } else {
      Object.assign(p, {
        s0: (o.size ?? m.size[0]) * (o.sizeMul ?? 1) * SIZE, s1: (o.size1 ?? m.size[1]) * (o.sizeMul ?? 1) * SIZE,
        cols: o.cols ?? m.cols, a0: (o.alpha ?? m.alpha ?? 0.9) * (o.intensity ?? 1),
        shape: o.shape ?? m.shape, blend: o.blend ?? m.blend ?? "add", stretch: o.stretch ?? (m.shape === 3 ? 3 : 1),
        drag: o.drag ?? m.drag, buoy: o.buoy ?? m.buoy, turb: o.turb ?? m.turb, kflicker: m.flicker || 0, hop: o.hop ?? m.hop,
      });
    }
    parts.push(p); stats.spawned++;
    return p;
  }
  function stepParticles(dt) {
    chem.step(parts, dt); // the laws (substance.js) run first: they change state and push particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      const u = p.t / p.life;
      if (u >= 1) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      if (p.st) {
        look(p, u); p.buoy *= p.buoyMul; p.turb *= p.turbMul; p.kflicker = p.flicker;
        if (p.shapeOv !== null) p.shape = p.shapeOv;
        if (p.stretchOv !== null) p.stretch = p.stretchOv;
      }
      if (p.toward) { // Inflow: steer toward a point
        const dx = p.toward[0] - p.x, dy = p.toward[1] - p.y, d = Math.hypot(dx, dy) || 1;
        const sp = Math.hypot(p.vx, p.vy) * 0.9 + 60;
        p.vx = lerp(p.vx, (dx / d) * sp, 0.12); p.vy = lerp(p.vy, (dy / d) * sp, 0.12);
        if (d < 6) { p.t = p.life; continue; }
      }
      if (p.swirl) { // spin: the velocity turns, so paths curl (clockwise positive, y down)
        const a = p.swirl * dt, c = Math.cos(a), sn = Math.sin(a);
        const vx = p.vx * c - p.vy * sn; p.vy = p.vx * sn + p.vy * c; p.vx = vx;
      }
      if (p.turb) {
        const n = Math.sin(p.y * 0.021 + time * 2.3) + Math.sin(p.x * 0.017 - time * 1.7 + p.y * 0.006);
        const n2 = Math.cos(p.x * 0.019 + time * 2.1) + Math.cos(p.y * 0.013 + time * 1.3);
        p.vx += n * p.turb * dt; p.vy += n2 * p.turb * dt;
      }
      p.vy += p.buoy * dt;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy *= k;
      if (p.hop) { if (rnd() < dt * 9) { p.x += p.vx * 0.09; p.y += p.vy * 0.09; } } // Span: moves in jumps
      else { p.x += p.vx * dt; p.y += p.vy * dt; }
      if (p.jitter) { p.x += (rnd() - 0.5) * p.jitter; p.y += (rnd() - 0.5) * p.jitter; }
      p.ang += p.spin * dt;
      if (p.shape === 3 || p.shape === 1 && p.stretch > 1.2) p.ang = Math.atan2(p.vy, p.vx) + Math.PI / 2; // streaks and long shards follow their motion
      const fade = u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.88;
      const fl = Math.max(p.qflicker, p.kflicker);
      if (p.st) {
        p.a = p.alpha * p.gain * fade * (fl ? 1 - fl * rnd() : 1);
        p.sz = lerp(p.szA, p.szB, u) * p.sizeMul;
      } else {
        const c = u < 0.5 ? p.cols[0].map((v, j) => lerp(v, p.cols[1][j], u * 2)) : p.cols[1].map((v, j) => lerp(v, p.cols[2][j], (u - 0.5) * 2));
        p.r = c[0]; p.g = c[1]; p.b = c[2];
        p.a = p.a0 * fade * (fl ? 1 - fl * rnd() : 1);
        p.sz = lerp(p.s0, p.s1, u);
      }
    }
    stats.peak = Math.max(stats.peak, parts.length);
  }

  // -- timeline -------------------------------------------------------------------
  const at = (t, fn) => events.push({ t: time + t, fn });
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;
    for (let i = events.length - 1; i >= 0; i--) if (events[i].t <= time) { const e = events[i]; events.splice(i, 1); e.fn(); }
    for (let i = actors.length - 1; i >= 0; i--) if (actors[i].update(dt) === false) actors.splice(i, 1);
    stepParticles(dt);
    const busy = actors.length || events.length || parts.length > 30;
    dim = busy ? Math.min(DIM, dim + dt * T.stage.dimIn) : Math.max(0, dim - dt * T.stage.dimOut);
    renderer.draw(parts, W, H, dpr * k, dim);
    if (busy || parts.length || dim > 0) requestAnimationFrame(loop);
    else { running = false; renderer.draw([], W, H, dpr * k, 0); }
  }
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } }

  // -- geometry helpers --------------------------------------------------------------
  // a clock angle on the sigil (0 = its crown) → a unit vector on screen (y down)
  const screenDir = (deg) => [Math.sin(rad(deg)), -Math.cos(rad(deg))];
  const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

  // -- the composer ------------------------------------------------------------------
  // Turns one reading into rigs, operators and emitters on the timeline.
  function compose(res, strokes, opts) {
    const { spell, parse } = res;
    const sig = JSON.stringify([parse.heart.map((h) => h.core), spell.carriers.map((c) => c.kind), spell.behaviors.map((b) => b.kind + b.n), spell.Q]);
    rnd = mulberry32(hashString(sig) + (opts.castIndex || 0));
    const origin = opts.origin, R = opts.R;
    const mixInfo = resolveMix(spell, parse);
    // fixed-look pieces (charge, rings, sparks) take the dominant core's colours
    const m = { ...FIXED, cols: mixInfo.cols, speed: mixInfo.speed, spark: mixInfo.spark };
    const inflow = spell.polarity === "Inflow", turning = spell.polarity === "Turning";
    const Q = spell.Q;
    const jitter = (1 - Q) * T.quality.jitterPx;      // quality → noise (SDS §24.4)
    const flicker = Math.max(m.flicker, (1 - Q) * T.quality.flicker);
    const hot = spell.hand.temperament === "hot", cold = spell.hand.temperament === "cold";
    const heat = hot ? T.hand.hot : cold ? T.hand.cold : 1;
    const intensity = clamp(Math.sqrt((spell.payload.potency || 10) / T.intensity.potencyRef), T.intensity.min, T.intensity.max);
    const beh = Object.fromEntries(spell.behaviors.map((b) => [b.kind, b.n]));
    const widen = 1 + T.modifiers.widen * (beh.widen || 0);
    const brace = Math.pow(T.modifiers.brace, beh.brace || 0);
    const rotDeg = parse.whole.rotation_deg || 0;     // the sigil's own tilt on screen
    const fore = rot([0, -1], rad(spell.aim.deflect_deg || 0)); // aim: up the screen, turned by shear
    const reach = Math.max(T.stage.reachMin, Math.min(origin[1] - 50, H * T.stage.reachMaxFrac));
    const masterwork = spell.stamp === "Masterwork";
    // spin (SRS §12.2): the reader already applies the dead zone, Lumen's no-spin and Rime's ±30°
    const spinDeg = spell.aim.spin_deg || 0, spinK = clamp(spinDeg / 90, -1, 1);
    const swirl = T.spin.swirl * spinK; // rad/s for bursts and impacts
    const swirlLook = spinK ? { swirl, shape: 3, stretch: 2.4 } : {}; // streaks, so the curl reads
    const base = { jitter, flicker, intensity: intensity * heat };
    const sign = () => (turning ? (Math.floor(time * 2) % 2 ? -1 : 1) : inflow ? -1 : 1);
    // S(): a new particle of substance, made of one of the heart's cores in the drawn ratio,
    // signed by polarity (Inflow particles are sinks: they drain their channels on the way in)
    const S = () => {
      let r = rnd(), core = mixInfo.mix[0].core;
      for (const x of mixInfo.mix) { if (r < x.share) { core = x.core; break; } r -= x.share; }
      return { st: newState(core, sign()) };
    };

    if (spell.fizzle) { fizzle(origin, R); return; }

    // the charge: the player's own ink lights up in drawing order (SDS §24.4)
    const chargeT = strokes && strokes.length ? charge(strokes, m) : 0;

    const release = (k, gain) => {
      for (const c of spell.carriers) carrier(c, k, gain);
      if (spell.leak.fraction > 0) spray(spell.leak.fraction, gain);
      if (beh.orbit) orbit(beh.orbit, gain);
    };
    // echo: the whole cast repeats, 0.4 s apart, 70% each time (SRS §8.2)
    const echoes = beh.echo || 0;
    for (let k = 0; k <= echoes; k++) at(chargeT + T.echo.interval * k, () => release(k, Math.pow(T.echo.falloff, k)));

    // ---- carrier rigs ----
    function carrier(c, k, gain) {
      const kind = c.kind;
      if (kind === "projectile") projectiles(c, gain);
      else if (kind === "beam") beam(c, gain, T.beam.dur);
      else if (kind === "sustained") beam(c, gain, T.beam.sustainedDur);
      else if (kind === "burst") burst(origin, gain, R * T.burst.radius * widen);
      else if (kind === "cone") cone(gain, T.cone.dur);
      else if (kind === "fountain") cone(gain, T.cone.fountainDur);
      else if (kind === "ward") ward(gain, T.ward.dur);
      else if (kind === "sentinel") {
        const S = T.sentinel;
        ward(gain * S.wardGain, S.dur);
        for (let i = 0; i < S.shots; i++) at(S.firstShot + i * S.interval, () => projectiles({ ...c, count: 1 }, gain * S.shotGain));
      }
    }
    function projectiles(c, gain) {
      const n = c.count || 1, spread = rad(c.spread_deg || 0);
      const speed = T.projectile.speed * (c.speed || 1) * brace * m.speed;
      for (let i = 0; i < n; i++) {
        const off = n > 1 ? lerp(-spread / 2, spread / 2, i / (n - 1)) : 0;
        const d = rot(fore, off);
        actors.push(projectileActor(origin.slice(), d, speed, c, gain / Math.sqrt(n), n));
      }
    }
    function projectileActor(p, dir, speed, c, gain, n, { range = reach, small = 1 } = {}) {
      let t = 0, dist = 0, v = [dir[0] * speed, dir[1] * speed], phase = 0;
      const omega = T.spin.helixOmega * Math.sign(spinK) * (0.6 + Math.abs(spinK)), helix = T.spin.helix[0] + T.spin.helix[1] * Math.abs(spinK); // rad/s, px
      const side = [-dir[1], dir[0]];
      const curveAcc = (c.curve || 0) * (speed * speed) / range * T.projectile.curveGain;
      const loft = c.loft || 0;
      const aspect = spell.aim.aspect || 1;
      const head = 1 + T.projectile.braceHead * (beh.brace || 0);
      return {
        update(dt) {
          t += dt;
          v[0] += side[0] * curveAcc * dt; v[1] += side[1] * curveAcc * dt;
          const step = Math.hypot(v[0], v[1]) * dt;
          p[0] += v[0] * dt; p[1] += v[1] * dt; dist += step;
          const u = Math.min(1, dist / range);
          const lift = 1 + loft * T.projectile.lobGrow * Math.sin(Math.PI * u); // a lob grows as it rises toward the viewer
          const rate = (T.projectile.trail[0] + T.projectile.trail[1] * intensity) * gain * (1 / Math.sqrt(n));
          const emit = Math.max(1, Math.round(rate * dt * (spinK ? 0.8 : 2))); // spinning: the corkscrew carries the trail
          phase += omega * dt;
          if (spinK) { // two strands wound round the flight path: a corkscrew trail
            const vl = Math.hypot(v[0], v[1]) || 1, sd = [-v[1] / vl, v[0] / vl];
            for (const strand of [0, Math.PI]) {
              const o = helix * Math.sin(phase + strand) * lift;
              spawn(S(), p[0] + sd[0] * o, p[1] + sd[1] * o, -v[0] * 0.05, -v[1] * 0.05,
                { ...base, intensity: base.intensity * gain * 1.1, sizeMul: 0.9 * lift * small, lifeMul: 0.9, spin: omega });
            }
          }
          for (let i = 0; i < emit; i++) {
            const back = [-v[0] * 0.08 + (rnd() - 0.5) * 50, -v[1] * 0.08 + (rnd() - 0.5) * 50];
            if (inflow || (turning && sign() < 0)) { back[0] = -v[0] * 0.25; back[1] = -v[1] * 0.25; }
            spawn(S(), p[0] + (rnd() - 0.5) * 6 * aspect, p[1] + (rnd() - 0.5) * 6, back[0], back[1],
              { ...base, intensity: base.intensity * gain, sizeMul: lift * small * head, toward: inflow ? origin : null });
          }
          spawn(S(), p[0], p[1], 0, 0, { ...base, intensity: gain, sizeMul: T.projectile.headSize * lift * small * head, life: T.projectile.headLife, ang: phase, spin: omega });
          if (m.spark && rnd() < m.spark) { // material sparks: small, bright, quick, thrown sideways
            const a = rnd() * Math.PI * 2, sp = lerp(T.sparks.speed[0], T.sparks.speed[1], rnd());
            spawn(m, p[0], p[1], Math.cos(a) * sp, Math.sin(a) * sp, { cols: [[255, 255, 255], m.cols[0], m.cols[1]], size: T.sparks.size[0], size1: T.sparks.size[1], life: T.sparks.life, shape: 0, turb: 0, drag: 3 });
          }
          if (masterwork && rnd() < T.projectile.masterworkSparks) spawn(m, p[0], p[1], (rnd() - 0.5) * 90, (rnd() - 0.5) * 90, { cols: [[255, 245, 200], [255, 210, 90], [200, 150, 30]], size: 5, size1: 1, life: 0.5, shape: 0 });
          if (dist >= range || t > T.projectile.maxFlight) { impact(p.slice(), dir, gain, small); return false; }
        },
      };
    }
    function impact(p, dir, gain, small = 1) {
      const I = T.impact;
      const n = Math.round((I.count[0] + I.count[1] * intensity) * gain * small);
      const sgn = sign();
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, sp = lerp(I.speed[0], I.speed[1], rnd()) * (beh.brace ? I.braceSpeed : 1);
        if (sgn < 0) { // Inflow: implode
          const r = lerp(I.implodeRadius[0], I.implodeRadius[1], rnd());
          spawn(S(), p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, -Math.cos(a) * sp * 0.6, -Math.sin(a) * sp * 0.6, { ...base, intensity: base.intensity * gain, toward: p });
        } else spawn(S(), p[0], p[1], Math.cos(a) * sp, Math.sin(a) * sp, { ...base, intensity: base.intensity * gain, ...swirlLook });
      }
      // aft operators (SRS §8.2)
      if (beh.stagger) shockwave(p, gain, 1 + T.shockwave.perStagger * beh.stagger);
      if (beh.shatter && small >= 1) {
        const X = T.shatter;
        const k = beh.shatter + 1;
        for (let i = 0; i < k; i++) {
          const d = rot(dir, lerp(-X.fan, X.fan, k > 1 ? i / (k - 1) : 0.5));
          actors.push(projectileActor(p.slice(), d, X.speed, { curve: 0, loft: 0 }, gain * X.gain, k, { range: reach * X.range, small: X.size }));
        }
      }
      if (beh.pulse && small >= 1) for (let i = 1; i <= beh.pulse; i++) at(i * T.pulse.interval, () => impact(p, dir, gain * T.pulse.gain, 0.99));
    }
    function shockwave(p, gain, scale) {
      const SW = T.shockwave;
      for (let i = 0; i < SW.rings; i++) spawn(m, p[0], p[1], 0, 0, { shape: 2, size: SW.size[0], size1: SW.size[1] * scale, life: SW.life + i * SW.perRing, alpha: SW.alpha * gain, drag: 0, turb: 0, buoy: 0, cols: [[255, 255, 255], m.cols[1], m.cols[2]] });
    }
    function beam(c, gain, dur) {
      const B = T.beam;
      const range = reach * clamp((c.range_m || 6) / 6, B.rangeMin, B.rangeMax);
      let t = 0;
      const sweep = c.sweep || 0; // −1…1: toward the lance's side (right positive), 60° at full strength
      actors.push({
        update(dt) {
          t += dt;
          const u = Math.min(1, t / dur), ease = u * u * (3 - 2 * u);
          const ang = sweep * rad(B.lanceSweepDeg) * ease + rad(T.spin.beamSweepPerDeg * spinDeg) * t; // spin: sweep at 2ρ °/s
          const d = rot(fore, ang), side = [-d[1], d[0]];
          const rate = (B.rate[0] + B.rate[1] * intensity) * gain * widen;
          const emit = Math.round(rate * dt);
          const sgn = sign();
          for (let i = 0; i < emit; i++) {
            const u = rnd(), w = (rnd() - 0.5) * B.width * widen;
            const x = origin[0] + d[0] * range * u + side[0] * w, y = origin[1] + d[1] * range * u + side[1] * w;
            const sp = B.flow * sgn;
            spawn(S(), x, y, d[0] * sp, d[1] * sp, { ...base, intensity: base.intensity * gain * 0.8, lifeMul: 0.5, toward: sgn < 0 ? origin : null });
          }
          if (t > dur) { impact([origin[0] + d[0] * range, origin[1] + d[1] * range], d, gain * B.endGain); return false; }
        },
      });
    }
    function burst(p, gain, radius, { wall = beh.wall || 0 } = {}) {
      let t = 0;
      const U = T.burst;
      const dur = U.dur, side = [-fore[1], fore[0]];
      const stretchX = 1 + U.wallStretch * wall;
      const aspect = spell.aim.aspect || 1;
      const bias = parse.heart.length === 1 && parse.heart[0].offset > 0.05 ? screenDir(parse.heart[0].offset_clock + rotDeg) : [0, 0];
      actors.push({
        update(dt) {
          t += dt;
          const sgn = sign();
          const emit = Math.round((U.rate[0] + U.rate[1] * intensity) * gain * widen * dt);
          for (let i = 0; i < emit; i++) {
            const a = rnd() * Math.PI * 2;
            let dx = Math.cos(a) * aspect, dy = Math.sin(a);
            dx += bias[0] * U.bias; dy += bias[1] * U.bias; // stronger toward the core's offset (SRS §12.2)
            // wall: stretch along the line perpendicular to fore
            const along = dx * side[0] + dy * side[1], across = dx * fore[0] + dy * fore[1];
            const vx = side[0] * along * stretchX + fore[0] * across, vy = side[1] * along * stretchX + fore[1] * across;
            const sp = radius * lerp(U.speed[0], U.speed[1], rnd());
            if (sgn < 0) spawn(S(), p[0] + vx * radius, p[1] + vy * radius, -vx * sp * 0.7, -vy * sp * 0.7, { ...base, intensity: base.intensity * gain, toward: p });
            else spawn(S(), p[0], p[1], vx * sp, vy * sp, { ...base, intensity: base.intensity * gain, ...swirlLook });
          }
          if (t > dur) { if (beh.stagger) shockwave(p, gain, 1 + T.shockwave.perStagger * beh.stagger); return false; }
        },
      });
      if (beh.pulse) for (let i = 1; i <= beh.pulse; i++) at(i * T.pulse.interval, () => burst(p, gain * T.pulse.gain, radius, { wall }));
    }
    function cone(gain, dur) {
      const g = screenDir(parse.vessel.gap_clock + rotDeg);
      const C = T.cone;
      const half = rad(clamp((parse.vessel.gap_deg + C.extraWidthDeg) / 2, C.halfMinDeg, C.halfMaxDeg)) * widen;
      const mouthPt = [origin[0] + g[0] * R, origin[1] + g[1] * R];
      let t = 0;
      actors.push({
        update(dt) {
          t += dt;
          const sgn = sign();
          const emit = Math.round((C.rate[0] + C.rate[1] * intensity) * gain * dt);
          for (let i = 0; i < emit; i++) {
            const d = rot(g, (rnd() - 0.5) * 2 * half), sp = lerp(C.speed[0], C.speed[1], rnd());
            if (sgn < 0) { const r = R * (2 + rnd() * 2); spawn(S(), origin[0] + d[0] * r, origin[1] + d[1] * r, -d[0] * sp * 0.5, -d[1] * sp * 0.5, { ...base, intensity: base.intensity * gain, toward: mouthPt }); }
            else spawn(S(), mouthPt[0], mouthPt[1], d[0] * sp, d[1] * sp, { ...base, intensity: base.intensity * gain });
          }
          return t <= dur;
        },
      });
    }
    function ward(gain, dur) {
      const tiers = parse.vessel.kind === "none" ? 1 : parse.vessel.tiers;
      const D = T.ward;
      const wallK = 1 + D.wallStretch * (beh.wall || 0);
      const side = [-fore[1], fore[0]];
      let t = 0;
      actors.push({
        update(dt) {
          t += dt;
          const sgn = sign();
          for (let s = 0; s < tiers; s++) {
            const r = R * (D.shell[0] + D.shell[1] * s) * widen;
            const emit = Math.round((D.rate[0] + D.rate[1] * intensity) * gain * dt);
            for (let i = 0; i < emit; i++) {
              const a = rnd() * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
              const x = origin[0] + (side[0] * c * wallK + fore[0] * sn) * r, y = origin[1] + (side[1] * c * wallK + fore[1] * sn) * r;
              const tang = [-(y - origin[1]), x - origin[0]], tl = Math.hypot(...tang) || 1;
              const turn = D.turn * (1 + T.spin.wardTurn * Math.abs(spinK)) * (spinK < 0 ? -1 : 1);
              spawn(S(), x, y, (tang[0] / tl) * turn * sgn, (tang[1] / tl) * turn * sgn, { ...base, intensity: base.intensity * gain * D.gain, buoyMul: 0.2, lifeMul: 0.8, toward: sgn < 0 && !turning ? origin : null });
            }
          }
          return t <= dur;
        },
      });
    }
    // ---- leak: spray from the gap (Law IV) ----
    function spray(L, gain) {
      const raw = parse.vessel.kind === "none";
      const g = raw ? null : screenDir(parse.vessel.gap_clock + rotDeg);
      const Y = T.spray;
      const caster = [origin[0], origin[1] + R * Y.casterDist];
      let t = 0;
      actors.push({
        update(dt) {
          t += dt;
          const emit = Math.round(Y.rate * L * gain * dt);
          for (let i = 0; i < emit; i++) {
            const d = raw ? screenDir(rnd() * 360) : rot(g, (rnd() - 0.5) * 0.9);
            const start = [origin[0] + d[0] * R, origin[1] + d[1] * R];
            const sp = lerp(Y.speed[0], Y.speed[1], rnd());
            // spray is visibly weaker: half intensity (SDS §24.6)
            if (inflow && !raw) spawn(S(), start[0], start[1], d[0] * sp * 0.3, d[1] * sp * 0.3, { ...base, intensity: base.intensity * Y.gain * gain, toward: caster, lifeMul: 1.4 });
            else spawn(S(), start[0], start[1], d[0] * sp, d[1] * sp, { ...base, intensity: base.intensity * Y.gain * gain });
          }
          return t <= Y.dur;
        },
      });
    }
    // ---- orbit: motes circling the sigil (flank Bead) ----
    function orbit(n, gain) {
      let t = 0;
      actors.push({
        update(dt) {
          t += dt;
          for (let k = 0; k < n; k++) {
            const O = T.orbit, a = t * O.speed + (k / n) * Math.PI * 2, r = R * O.radius;
            spawn(S(), origin[0] + Math.cos(a) * r, origin[1] + Math.sin(a) * r, 0, 0, { ...base, intensity: gain, life: O.life, sizeMul: O.size, turbMul: 0, buoyMul: 0 });
          }
          return t <= T.orbit.dur;
        },
      });
    }
    function fizzle(p, R) {
      const Z = T.fizzle;
      for (let i = 0; i < Z.count; i++) {
        const a = rnd() * Math.PI * 2, sp = lerp(Z.speed[0], Z.speed[1], rnd());
        spawn(m, p[0], p[1], Math.cos(a) * sp, Math.sin(a) * sp, { blend: "alpha", cols: [[42, 33, 25], [60, 50, 40], [107, 93, 79]], alpha: 0.85, size: 7, size1: 3, life: 0.6 + rnd() * 0.5, buoy: Z.fall, turb: 0, drag: 2, shape: 0 });
      }
    }
    // ---- the charge: ink lights up along the drawn strokes, in order ----
    function charge(strokes, m) {
      const CH = T.charge, dur = CH.dur;
      const pts = [];
      for (const s of strokes) for (let i = 0; i < s.pts.length; i += CH.every) pts.push(s.pts[i]);
      if (!pts.length) return 0;
      let t = 0, idx = 0;
      actors.push({
        update(dt) {
          t += dt;
          const upto = Math.min(pts.length, Math.ceil((t / dur) * pts.length));
          for (; idx < upto; idx++) {
            const q = pts[idx];
            spawn(m, q.x, q.y, (rnd() - 0.5) * 12, (rnd() - 0.5) * 12, { cols: [[255, 255, 245], m.cols[1], m.cols[2]], size: CH.size[0], size1: CH.size[1], life: lerp(CH.life[0], CH.life[1], rnd()), turb: 0, buoy: 0, shape: 0, alpha: CH.alpha, jitter: 0, flicker: 0 });
          }
          return t <= dur;
        },
      });
      return dur;
    }
  }

  function run(res, strokes, opts) {
    const origin = opts.origin ? [opts.origin[0] / k, opts.origin[1] / k] : [W / 2, H / 2];
    const R = opts.R ? opts.R / k : 0.25 * Math.min(W, H);
    const simStrokes = strokes && strokes.map((s) => ({ ...s, pts: s.pts.map((q) => ({ ...q, x: q.x / k, y: q.y / k })) }));
    compose(res, simStrokes, { ...opts, origin, R });
    kick();
  }

  return {
    renderer: renderer.kind,
    stats,
    // origin, R and the strokes come in screen px (CSS pixels of the stage)
    play(res, strokes, opts = {}) {
      lastCast = { res, strokes, opts };
      run(res, strokes, opts);
      return true;
    },
    replay() {
      if (!lastCast) return false;
      run(lastCast.res, lastCast.strokes, lastCast.opts);
      return true;
    },
    get scale() { return k; },
    clear() { parts = []; actors = []; events = []; },
    mix: resolveMix,
  };
}
