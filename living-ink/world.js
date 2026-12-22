// world.js — the reading becomes a moving field, and the field acts on whatever is lying there.
//
// The sigil never says what a thing is. It is a verb; the world supplies the noun. The same
// field goes over stones, paper, water and moths, and what you see is the two of them together.
// Used by the 3D stage and, unchanged, by the tests.
import { N, SPAN, cellOf, applyRhyme, smoothstep, LAWS } from "./reader.js";

const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const MATTER = {
  stones: { couple: 3.6, g: 2.6, ground: 5.0, air: 0.15, size: [0.026, 0.06], bounce: 0.25, cut: true },
  paper: { couple: 7.0, g: 0.75, ground: 3.0, air: 1.6, size: [0.035, 0.05], bounce: 0, flutter: 0.5 },
  water: { couple: 5.0, g: 2.2, ground: 1.1, air: 0.1, size: [0.02, 0.045], bounce: 0.1, cohere: 1.6 },
  moths: { couple: 5.0, g: 0, ground: 0, air: 1.2, size: [0.026, 0.04], bounce: 0, alive: true },
};
export const FIELD = { G: 44, K: 8, REACH: 2.2, TOP: 1.7 };

// The still part of the field, straight from the reading. h is height above the ground.
export function flowAt(r, x, y, h, out, law) {
  let vx = 0, vy = 0, vz = 0; if (law) law.fill(0);
  const low = Math.exp(-((h / 0.6) ** 2));
  for (const f of r.flows) { const dx = x - f.x, dy = y - f.y, d2 = dx * dx + dy * dy; if (d2 > 0.2) continue; const w = f.w * 2.7 * Math.exp(-d2 / 0.045) * low; vx += f.tx * w; vy += f.ty * w; if (law) law[0] += w; }
  for (const t of r.tips) { // a point throws: a cone that opens as it goes
    const dx = x - t.x, dy = y - t.y, a = dx * t.dx + dy * t.dy; if (a < -0.06 || a > 1.9) continue;
    const b = hyp(dx - a * t.dx, dy - a * t.dy, h - 0.05 - 0.3 * Math.max(a, 0)), wide = 0.1 + 0.24 * Math.max(a, 0), w = 3.4 * Math.sqrt(t.s) * Math.min(1, t.s * 5) * Math.exp(-((b / wide) ** 2)) * smoothstep(-0.06, 0.03, a) / (1 + 0.9 * a * a);
    vx += t.dx * w; vy += t.dy * w; vz += 0.36 * w; if (law) law[1] += w;
  }
  for (const c of r.curls) {
    const dx = x - c.x, dy = y - c.y, d = hyp(dx, dy) + 1e-4, q = d / c.r; if (q > 3) continue;
    const s = Math.sign(c.spin) * Math.min(1.7, 0.1 + 0.95 * Math.abs(c.spin)), screw = Math.min(1.7, Math.max(0, Math.abs(c.spin) - 0.3) * 1.1), w = (2.1 * q) / (0.42 + q * q * q) * Math.exp(-h * 0.25);
    vx += (-dy / d) * s * w * 0.9; vy += (dx / d) * s * w * 0.9;
    const rad = c.grow * Math.abs(s) * w * 0.42; vx += (dx / d) * rad; vy += (dy / d) * rad;
    if (s > 0) { vz += 2.3 * screw * Math.exp(-q * q * 0.75) * (1 - smoothstep(1.0, 1.6, h)); const pull = 0.35 * s * w * (h < 0.5 ? 1 : 0.4) * (c.grow > 0.3 ? 0.3 : 1); vx -= (dx / d) * pull; vy -= (dy / d) * pull; }
    else vz -= 2.2 * screw * Math.exp(-q * q);
    if (law) law[2] += Math.abs(s) * w;
  }
  for (const o of r.doors) { // an opening lets go
    const dx = x - o.x, dy = y - o.y, a = dx * o.dx + dy * o.dy, d = hyp(dx, dy) + 1e-4, lat = hyp(dx - a * o.dx, dy - a * o.dy);
    if (a >= -0.04) { const w = 1.9 * Math.exp(-((lat / (0.45 * o.gap + 0.2 * a)) ** 2)) / (1 + a) * low; vx += o.dx * w; vy += o.dy * w; if (law) law[3] += w; }
    else if (d < 2) { const w = 1.5 * low * smoothstep(0, 0.1, d); vx -= (dx / d) * w; vy -= (dy / d) * w; if (law) law[3] += w * 0.5; }
  }
  for (const o of r.dots) { const dx = x - o.x, dy = y - o.y, dz = h - 0.28, d = hyp(dx, dy, dz) + 1e-3; if (d > 1.4) continue; const w = 1.5 * o.w * smoothstep(0.02, 0.2, d) * Math.exp(-d * 1.1); vx -= (dx / d) * w; vy -= (dy / d) * w; vz -= (dz / d) * w * 1.5; const o2 = 0.35 * Math.sign(r.spin) * w; vx += (-dy / d) * o2; vy += (dx / d) * o2; if (law) law[5] += w; }
  out[0] = vx; out[1] = vy; out[2] = vz; return out;
}
export function gripAt(r, x, y) { let s = 0; for (const k of r.knots) { const d2 = (x - k.x) ** 2 + (y - k.y) ** 2; if (d2 < 0.3) s += Math.exp(-d2 / 0.05) * 1.7; } return 1 - Math.exp(-s); }

export function bakeField(r, { G = FIELD.G, K = FIELD.K } = {}) {
  const v = new Float32Array(G * G * K * 3), law = new Uint8Array(G * G), grip = new Float32Array(G * G), o = [0, 0, 0], L = new Float32Array(8);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const x = ((i / (G - 1)) * 2 - 1) * FIELD.REACH, y = ((j / (G - 1)) * 2 - 1) * FIELD.REACH, g = (grip[j * G + i] = gripAt(r, x, y));
    for (let k = 0; k < K; k++) {
      flowAt(r, x, y, (k / (K - 1)) ** 1.4 * FIELD.TOP, o, k === 0 ? L : null); const a = (k * G * G + j * G + i) * 3, m = (1 - g) * r.force;
      v[a] = o[0] * m; v[a + 1] = o[1] * m; v[a + 2] = o[2] * m;
      if (k === 0) { L[4] = g * 3; let b = 0; for (let q = 1; q < 8; q++) if (L[q] > L[b]) b = q; law[j * G + i] = b; }
    }
  }
  return { G, K, v, law, grip };
}
export function sample(f, x, y, h, out) {
  const { G, K, v } = f, u = ((x / FIELD.REACH + 1) / 2) * (G - 1), w = ((y / FIELD.REACH + 1) / 2) * (G - 1);
  if (u < 0 || w < 0 || u >= G - 1 || w >= G - 1) { out[0] = out[1] = out[2] = 0; return out; }
  const q = clamp((h / FIELD.TOP), 0, 0.9999) ** (1 / 1.4) * (K - 1), i = u | 0, j = w | 0, k = Math.min(K - 2, q | 0), a = u - i, b = w - j, c = q - k, base = (k * G * G + j * G + i) * 3, X = 3, Y = G * 3, Z = G * G * 3;
  const e = Math.min(1, Math.min(u, w, G - 1 - u, G - 1 - w) / 4);
  for (let n = 0; n < 3; n++) { const p = base + n; out[n] = e * ((1 - c) * ((1 - b) * ((1 - a) * v[p] + a * v[p + X]) + b * ((1 - a) * v[p + Y] + a * v[p + X + Y])) + c * ((1 - b) * ((1 - a) * v[p + Z] + a * v[p + X + Z]) + b * ((1 - a) * v[p + Y + Z] + a * v[p + X + Y + Z]))); }
  return out;
}
// When the spell pushes. Tallies give it beats; the hand's pace sets how long it lasts.
export function envelope(r, t) {
  const T = r.duration; if (t <= 0 || t >= T) return 0;
  if (r.beats > 1) { const b = (t / T) * r.beats, u = b - Math.floor(b); return u < 0.55 ? Math.sin((u / 0.55) * Math.PI) ** 0.7 * 1.25 : 0; }
  return smoothstep(0, 0.35, t) * (1 - smoothstep(0.72 * T, T, t));
}

export function createWorld(r, { matter = "stones", n = 420, seed = 7, spare = 0, G, K, radius = 1.6, bodies = null } = {}) {
  const M = MATTER[matter], cap = n + spare; let a = seed;
  const rnd = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const w = { r, M, matter, count: n, cap, t: 0, ox: 0, oy: 0, oz: 0, pulses: 0, x: new Float32Array(cap), y: new Float32Array(cap), z: new Float32Array(cap), vx: new Float32Array(cap), vy: new Float32Array(cap), vz: new Float32Array(cap), s: new Float32Array(cap).fill(1), size: new Float32Array(cap), home: new Int16Array(cap), was: new Int16Array(cap), knot: new Int16Array(cap).fill(-1), fly: new Array(cap).fill(null), rest: new Float32Array(cap), cut: new Uint8Array(cap), age: new Float32Array(cap), path: new Float32Array(cap), peak: new Float32Array(cap), field: r ? bakeField(r, { G, K }) : null, events: [] };
  for (let i = 0; i < n; i++) { // an even scatter: golden-angle discs, jittered
    const q = Math.sqrt((i + 0.5) / n) * radius, th = i * 2.39996 + rnd() * 0.5; w.x[i] = q * Math.cos(th) + (rnd() - 0.5) * 0.05; w.y[i] = q * Math.sin(th) + (rnd() - 0.5) * 0.05;
    w.size[i] = M.size[0] + (M.size[1] - M.size[0]) * rnd() ** 1.6; w.z[i] = M.alive ? 0.15 + rnd() * 0.5 : 0; w.age[i] = rnd() * 10;
  }
  if (bodies) bodies(w);
  w.x0 = w.x.slice(); w.y0 = w.y.slice();
  if (r) for (let i = 0; i < n; i++) { w.home[i] = w.was[i] = regionAt(r, w.x[i], w.y[i]); }
  return w;
}
export function regionAt(r, x, y) { const i = cellOf(x), j = cellOf(y); if (i < 0 || j < 0 || i >= N || j >= N) return 0; const v = r.reg[j * N + i]; return v > 0 ? v : v === -1 && r.H[j * N + i] > 0 ? -1 : 0; }
const heightAt = (r, x, y) => { const i = cellOf(x), j = cellOf(y); return i < 0 || j < 0 || i >= N || j >= N ? 0 : r.H[j * N + i]; };

const V = [0, 0, 0];
export function step(w, dt) {
  const { r, M } = w, E = r ? envelope(r, w.t) : 0, before = r ? envelope(r, w.t - dt) : 0, T = r ? r.duration : 1;
  if (E > 0.15 && before <= 0.15) w.pulses++;
  const go = r ? [r.travel[0] * 1.15 * r.force * E, r.travel[1] * 1.15 * r.force * E] : [0, 0], flying = r ? smoothstep(0.03, 0.25, hyp(...r.travel)) : 0;
  w.ox += go[0] * dt; w.oy += go[1] * dt; w.oz += ((r && w.t < T * 0.9 ? flying * 0.28 : 0) - w.oz) * Math.min(1, dt * 1.6);
  const hash = new Map(), C = 0.13, key = (x, y) => Math.floor((x + 20) / C) * 4096 + Math.floor((y + 20) / C);
  for (let i = 0; i < w.count; i++) { const k = key(w.x[i], w.y[i]), l = hash.get(k); if (l) l.push(i); else hash.set(k, [i]); }
  const loose = r ? r.loops.some((l) => l.hold > 0) : false;
  for (let i = 0; i < w.count; i++) {
    const px = w.x[i], py = w.y[i], pz = w.z[i], fl = w.fly[i]; w.age[i] += dt;
    if (fl) { // carried by a rhyme: the change between the two marks, applied to the thing itself
      fl.u += dt / 0.95; const u = Math.min(1, fl.u), e = u * u * (3 - 2 * u);
      w.x[i] = fl.x0 + (fl.x1 - fl.x0) * e + (w.ox - fl.ox); w.y[i] = fl.y0 + (fl.y1 - fl.y0) * e + (w.oy - fl.oy); w.z[i] = fl.z0 + 0.55 * Math.sin(Math.PI * u) * Math.min(1, 0.35 + fl.d); w.s[i] = fl.s0 * Math.pow(fl.s, e);
      if (u >= 1) { w.fly[i] = null; w.rest[i] = 0.9; const c = Math.cos(fl.rot), s = Math.sin(fl.rot), vx = (fl.mirror ? -1 : 1) * w.vx[i]; w.vx[i] = c * vx - s * w.vy[i]; w.vy[i] = s * vx + c * w.vy[i]; w.vz[i] = 0; }
      w.path[i] += hyp(w.x[i] - px, w.y[i] - py, w.z[i] - pz); w.peak[i] = Math.max(w.peak[i], w.z[i]); continue;
    }
    w.rest[i] = Math.max(0, w.rest[i] - dt);
    const x = px - w.ox, y = py - w.oy, h = pz; let ax = 0, ay = 0, az = -M.g, grip = 0;
    if (r && E > 0) {
      sample(w.field, x, y, h, V); let fx = V[0], fy = V[1], fz = V[2]; grip = gripAt(r, x, y) * Math.min(1, E * 1.4);
      for (const c of r.waves) { const s = (x - c.x) * c.ux + (y - c.y) * c.uy, l = Math.abs((x - c.x) * -c.uy + (y - c.y) * c.ux); if (s > -0.15 && s < c.len + 0.15 && l < 0.7) fz += (1 - grip) * 3.2 * r.force * Math.min(1, 0.45 + c.amp * 3) * Math.exp(-((l / 0.42) ** 2)) * Math.sin(c.k * s - 5.2 * w.t) * (h < 0.7 ? 1 : 0.2); }
      const id = loose ? w.home[i] : 0, on = id > 0 ? r.loops[id - 1].hold : 0;
      if (on) { const H = heightAt(r, x, y), want = Math.min(0.42 * H, 0.45) + w.oz; fz += on * 2.6 * (want - h) + (h < want ? M.g / M.couple : 0); fx *= 1 - 0.45 * on; fy *= 1 - 0.45 * on; fx += go[0] / Math.max(E, 0.2) * on; fy += go[1] / Math.max(E, 0.2) * on; }
      const mag = hyp(fx, fy, fz), k = M.couple * Math.min(1, mag / 0.28) * E; ax += k * (fx - w.vx[i]); ay += k * (fy - w.vy[i]); az += k * (fz - w.vz[i]);
      if (grip > 0.02) { const b = grip * 14; ax -= b * w.vx[i]; ay -= b * w.vy[i]; az -= b * Math.max(0, w.vz[i]); }
      if (w.rest[i] <= 0 && w.t > 0.35 && w.t < T * 0.86) for (const m of r.rhymes) {
        const R = m.a.size * 1.5 + 0.07; if (h > 1 || hyp(x - m.a.x, y - m.a.y) > R || ((i * 7919) % 97) / 97 * T * 0.55 > w.t) continue;
        if (w.s[i] * m.s > 6 || w.s[i] * m.s < 0.12) continue; const [tx, ty] = applyRhyme(m, x, y);
        w.fly[i] = { u: 0, x0: px, y0: py, z0: pz, x1: tx + w.ox, y1: ty + w.oy, ox: w.ox, oy: w.oy, d: hyp(tx - x, ty - y), s: m.s, s0: w.s[i], rot: m.rot, mirror: m.mirror }; w.home[i] = regionAt(r, tx, ty); break;
      }
      if (M.cut && w.count < w.cap && !w.cut[i] && h < 0.5) for (const t of r.tips) if (t.s > 0.3 && !t.lone && hyp(x - t.x, y - t.y) < 0.13) { const j = w.count++; for (const q of ["x", "y", "z", "size", "s", "home", "was", "x0", "y0", "peak", "path"]) w[q][j] = w[q][i]; w.size[i] *= 0.76; w.size[j] = w.size[i] * 0.9; w.cut[i] = w.cut[j] = 1; w.knot[j] = -1; w.age[j] = w.age[i] + 1; w.vx[j] = w.vx[i] - t.dy * 0.7; w.vy[j] = w.vy[i] + t.dx * 0.7; w.vx[i] += t.dy * 0.7; w.vy[i] -= t.dx * 0.7; w.events.push({ kind: "cut", x: px, y: py, z: pz }); break; }
    }
    if (M.alive) { // moths wander, and come to where the ink is bright
      const c = w.age[i], f = i * 1.7; ax += 1.3 * Math.sin(c * 1.9 + f) + 0.9 * Math.sin(c * 3.7 + 2 * f); ay += 1.3 * Math.cos(c * 1.6 + f * 1.3) + 0.9 * Math.cos(c * 4.1 + f); az += 2.2 * (0.3 + 0.12 * Math.sin(c + f) - pz) + 0.8 * Math.sin(c * 5 + f) - 1.5 * w.vz[i]; const d = hyp(x, y); if (d > 1.4) { ax -= (x / d) * 0.8; ay -= (y / d) * 0.8; }
    }
    if (M.flutter && pz > 0.03) { const c = w.age[i] * 6 + i; ax += M.flutter * 2 * Math.sin(c); ay += M.flutter * 2 * Math.cos(c * 0.8); }
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = hash.get(key(px + u * C, py + v * C)); if (!l) continue; for (const j of l) { if (j === i || w.fly[j]) continue; const dx = px - w.x[j], dy = py - w.y[j], dz = pz - w.z[j], d = hyp(dx, dy, dz) + 1e-5, m = (w.size[i] * w.s[i] + w.size[j] * w.s[j]) * 1.02; if (d < m) { const k = (38 * (m - d)) / d; ax += dx * k; ay += dy * k; az += dz * k * 0.7; } else if (M.cohere && d < m * 2.2) { const k = -M.cohere * (d - m) / d; ax += dx * k; ay += dy * k; az += dz * k; } } }
    const drag = Math.exp(-M.air * dt); w.vx[i] = (w.vx[i] + ax * dt) * drag; w.vy[i] = (w.vy[i] + ay * dt) * drag; w.vz[i] = (w.vz[i] + az * dt) * drag;
    const sp = hyp(w.vx[i], w.vy[i], w.vz[i]); if (sp > 6) { const k = 6 / sp; w.vx[i] *= k; w.vy[i] *= k; w.vz[i] *= k; }
    let nx = px + w.vx[i] * dt, ny = py + w.vy[i] * dt, nz = pz + w.vz[i] * dt;
    if (nz <= 0) { nz = 0; if (w.vz[i] < 0) w.vz[i] *= -M.bounce; const f = Math.exp(-M.ground * dt * (1 - 0.75 * Math.min(1, E))); w.vx[i] *= f; w.vy[i] *= f; }
    if (loose && E > 0.02 && w.t < T * 0.98) { // the wall of a closed line, with its openings
      const to = regionAt(r, nx - w.ox - go[0] * dt, ny - w.oy - go[1] * dt), at = w.home[i];
      if (to !== at && to !== -1 && !(at === 0 && to === 0)) {
        const qx = nx - w.ox, qy = ny - w.oy, door = r.doors.some((o) => hyp(qx - o.x, qy - o.y) < o.gap * 0.55 + 0.04), S = Math.max(at > 0 ? r.loops[at - 1].hold : 0, to > 0 ? r.loops[to - 1].hold : 0);
        const top = Math.max(heightAt(r, x, y), 0.12) + 0.05 + w.oz;
        if (door || S < 0.2 || (at === 0 && nz > top)) w.home[i] = to;
        else { nx = px + go[0] * dt; ny = py + go[1] * dt; const l = at > 0 ? r.loops[at - 1] : r.loops[to - 1], s = at > 0 ? 1 : -1, dx = l.x - x, dy = l.y - y, d = hyp(dx, dy) + 1e-4; w.vx[i] = go[0] + (s * dx / d) * 0.25; w.vy[i] = go[1] + (s * dy / d) * 0.25; if (at > 0) { nx += (dx / d) * 0.012; ny += (dy / d) * 0.012; } }
      } else if (at === -1 && to >= 0) w.home[i] = to;
    }
    w.x[i] = nx; w.y[i] = ny; w.z[i] = nz; w.path[i] += hyp(nx - px, ny - py, nz - pz); w.peak[i] = Math.max(w.peak[i], nz);
    w.knot[i] = -1; if (r && E > 0.05 && grip > 0.35) { let b = 0.09; r.knots.forEach((k, q) => { const d = (x - k.x) ** 2 + (y - k.y) ** 2; if (d < b) { b = d; w.knot[i] = q; } }); }
  }
  w.t += dt;
}

// --------------------------------------------------------------------------- measuring a cast
export function measure(r, opts = {}) {
  const w = createWorld(r, { n: 520, G: 40, K: 6, ...opts }), end = r.duration * 0.93; while (w.t < end) step(w, 1 / 40);
  const m = { travel: [w.ox, w.oy], thrown: [0, 0], spread: 0, spin: 0, lift: 0, path: 0, grown: 1, shrunk: 1, pulses: w.pulses, gathered: 0, near: 0, held: 0, w }, bins = new Float32Array(36);
  let n = 0, inside = 0, kept = 0, turned = 0, near = 0, nn = 0, gd = 0; const out = [], turn = (i, cx, cy) => { const a = Math.atan2(w.y0[i] - cy, w.x0[i] - cx); let d = Math.atan2(w.y[i] - w.oy - cy, w.x[i] - w.ox - cx) - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  for (let i = 0; i < w.count; i++) {
    const r0 = hyp(w.x0[i], w.y0[i]), dx = w.x[i] - w.x0[i], dy = w.y[i] - w.y0[i], d = hyp(dx, dy);
    if (r0 < 1.2) { n++; m.thrown[0] += dx; m.thrown[1] += dy; m.spread += hyp(w.x[i] - w.ox, w.y[i] - w.oy) - r0; m.path += w.path[i]; m.lift += w.peak[i]; }
    if (w.was[i] > 0) { inside++; if (regionAt(r, w.x[i] - w.ox, w.y[i] - w.oy)) kept++; }
    if (r0 < 0.7) { nn++; if (hyp(w.x[i], w.y[i]) < 0.8) near++; }
    if (d > 0.25) out.push([dx, dy, d, Math.atan2(dy, dx)]);
    m.grown = Math.max(m.grown, w.s[i]); m.shrunk = Math.min(m.shrunk, w.s[i]);
    if (r.dots.length) { const near0 = Math.min(...r.dots.map((o) => hyp(w.x0[i] - o.x, w.y0[i] - o.y))); if (near0 < 0.8 && near0 > 0.1) { gd++; m.gathered += (near0 - Math.min(...r.dots.map((o) => hyp(w.x[i] - w.ox - o.x, w.y[i] - w.oy - o.y)))) / near0; } }
  }
  // spin: circulation actually felt by the bodies, about the sigil's centre
  const probe = createWorld(r, { n: 300, G: 40, K: 6, radius: 1.1 }); let ang = new Float32Array(300); const track = (cx, cy, rad) => { let s = 0, c = 0; const p = createWorld(r, { n: 420, G: 40, K: 6, radius: 1.1 }), A = new Float32Array(420), last = new Float32Array(420); for (let i = 0; i < 420; i++) last[i] = Math.atan2(p.y[i] - cy, p.x[i] - cx); while (p.t < Math.min(end, 2.2)) { step(p, 1 / 40); for (let i = 0; i < 420; i++) { if (hyp(p.x[i] - p.ox - cx, p.y[i] - p.oy - cy) > rad) { last[i] = NaN; continue; } const a = Math.atan2(p.y[i] - p.oy - cy, p.x[i] - p.ox - cx); if (last[i] === last[i]) { let d = a - last[i]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; A[i] += d; } last[i] = a; } } for (let i = 0; i < 420; i++) if (hyp(p.x0[i] - cx, p.y0[i] - cy) < rad) { s += A[i]; c++; } return s / Math.max(1, c); };
  m.spin = track(0, 0, 1.1); m.spinAt = (x, y, q) => track((x - r.cx) / r.R, (y - r.cy) / r.R, q / r.R);
  m.thrown[0] /= n; m.thrown[1] /= n; m.spread /= n; m.path /= n; m.lift /= n; m.held = inside ? kept / inside : 0; m.near = nn ? near / nn : 0; m.gathered /= gd || 1;
  for (const o of out) { const b = Math.floor(((o[3] + Math.PI) / (2 * Math.PI)) * 36) % 36; bins[b] += o[2]; }
  const sm = bins.map((_, i) => bins[(i + 35) % 36] * 0.5 + bins[i] + bins[(i + 1) % 36] * 0.5), mean = sm.reduce((p, q) => p + q, 0) / 36; m.lobes = 0;
  for (let i = 0; i < 36; i++) if (sm[i] > mean * 1.1 && sm[i] >= sm[(i + 1) % 36] && sm[i] > sm[(i + 35) % 36]) m.lobes++;
  const tot = out.reduce((p, o) => p + o[2], 0) || 1; m.out = (deg) => out.reduce((p, o) => p + (Math.cos(o[3] - (deg * Math.PI) / 180) > Math.SQRT1_2 ? o[2] : 0), 0) / tot;
  return m;
}
export { LAWS, SPAN };
