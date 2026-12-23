// run.js — node tests/run.js A   the checks the engine may be tuned against
//          node tests/run.js S   the first held-out set, already spent
//          node tests/run.js B   the second held-out set, spent too
//          node tests/run.js C   the third held-out set
import { A, S, B, C } from "./predictions.js"; import { World, DT } from "../world.js"; import { compose } from "../spell.js"; import { draft, blank } from "../plan.js"; import { N, HALF } from "../land.js"; import { VOL, WATER, EARTH, LAVA, STEAM } from "../flight.js"; import { hexAt, CHAOS } from "../law.js";
const only = process.argv[3], { hypot, max } = Math;
class Probe extends World { // the same valley, with ways to measure it
  each(x, z, r, f) { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (hypot(i - HALF + 0.5 - x, j - HALF + 0.5 - z) < r) f(i + j * N); }
  inside() { return this.patches.reduce((v, p) => v + (p.hole ? p.hole.store[WATER] * VOL : 0), 0); }
  ahead() { let v = 0; for (const p of this.patches) if (p.tear) { for (const q of p.tear.water.values()) v += q[WATER] * VOL; v += p.tear.sip || 0; } return v; }
  water() { let v = this.air.volume(WATER) + this.air.volume(STEAM) + this.inside() + this.ahead(); for (const w of this.land.water) v += w; return v; }
  rock(x, z) { return this.land.rock[this.land.cell(x, z)]; } top(x, z) { return this.land.top(x, z); } surface(x, z) { return this.land.top(x, z) + this.land.depth(x, z); }
  landVolume() { let v = this.air.volume(EARTH); for (let i = 0; i < N * N; i++) v += this.land.rock[i] + this.land.soil[i] + 40 + this.land.packed[i]; for (const s of this.shards) v += s.vol; return v; }
  aloft(h) { let v = 0; const a = this.air; for (let i = 0; i < a.n; i++) if (a.kind[i] === WATER && a.y[i] > this.surface(a.x[i], a.z[i]) + h) v += VOL; return v; }
  aloftHeight() { let y = 0, n = 0; const a = this.air; for (let i = 0; i < a.n; i++) if (a.kind[i] === WATER && a.y[i] > this.surface(a.x[i], a.z[i]) + 4) { y += a.y[i]; n++; } return n ? y / n : 0; }
  flow(x, z, r) { let m = 0; this.each(x, z, r, (c) => (m = max(m, Math.abs(this.land.fx[c]), Math.abs(this.land.fz[c])))); return m; }
  green(x, z, r) { let v = 0, n = 0; this.each(x, z, r, (c) => { v += this.land.life[c]; n++; }); return v / n; }
  grown(x, z, r) { return this.trees.filter((T) => T.g > 0.4 && hypot(T.x - x, T.z - z) < r).length; }
  treeLean(x, z, r) { const L = this.trees.filter((T) => T.g > 0.4 && hypot(T.x - x, T.z - z) < r).map((T) => Math.acos(T.tip[1] / hypot(...T.tip)) * 57.3); return L.reduce((a, b) => a + b, 0) / (L.length || 1); }
  treesAloft(h) { return this.trees.filter((T) => T.on && T.g > 0.1 && this.treeAt(T)[1] > this.top(T.x, T.z) + h).length; }
  islands(h) { return this.shards.filter((s) => s.set && s.p[1] > this.top(s.p[0], s.p[2]) + h).reduce((v, s) => v + s.vol, 0) + [...this.air.x.subarray(0, this.air.n)].filter((_, i) => this.air.kind[i] === EARTH && this.air.held[i] && this.air.y[i] > this.top(this.air.x[i], this.air.z[i]) + h).length * VOL; }
  bed(x, z, r) { let v = 0; this.each(x, z, r, (c) => (v += this.land.rock[c])); return v; } pool(x, z, r) { let v = 0; this.each(x, z, r, (c) => (v += this.land.water[c])); return v; }
  around(x, z, r) { let v = 0; for (let i = 0; i < 24; i++) v += this.top(x + r * Math.cos(i * 0.2618), z + r * Math.sin(i * 0.2618)); return v / 24; } depth(x, z) { return this.land.depth(x, z); }
  over(x, z, r) { let v = 0; const a = this.air; for (let i = 0; i < a.n; i++) if (a.kind[i] === WATER && hypot(a.x[i] - x, a.z[i] - z) < r && a.y[i] > this.surface(a.x[i], a.z[i]) + 8) v += VOL; return v; }
  treeHeight(x, z, r) { const L = this.trees.filter((T) => T.g > 0.4 && hypot(T.x - x, T.z - z) < r); return L.reduce((t, T) => t + this.treeAt(T)[1], 0) / (L.length || 1); }
  highest() { let y = 0; const a = this.air; for (let i = 0; i < a.n; i++) if (a.kind[i] === WATER) y = max(y, a.y[i] - this.surface(a.x[i], a.z[i])); return y; }
  steam() { return this.air.volume(STEAM); } lava() { let v = this.air.volume(LAVA); for (const h of this.land.lava) v += h; return v; }
  moltenAbove(h) { let v = 0; const a = this.air; for (let i = 0; i < a.n; i++) if (a.kind[i] === LAVA && a.y[i] > this.surface(a.x[i], a.z[i]) + h) v += VOL; return v; }
  swallowedLava() { return this.patches.reduce((v, p) => v + (p.hole ? p.hole.store[LAVA] * VOL : 0), 0); }
  // what the ground and the water stood at, to compare with later
  snapshot(at, r) { const s = []; this.each(at[0], at[1], r, (c) => s.push([c, this.land.rock[c] + this.land.soil[c], this.land.water[c]])); return s; }
  moved(s) { let up = 0, down = 0; const d = s.map(([c, y]) => this.land.rock[c] + this.land.soil[c] - y).sort((a, b) => a - b); down = -d[Math.floor(d.length * 0.05)]; up = d[Math.floor(d.length * 0.95)]; return { up, down }; }
  turned(s) { let toStone = 0, toWater = 0; for (const [c, , w] of s) { const v = this.land.water[c]; if (w > 0.5 && v < 0.05 && this.land.fresh[c] > 0) toStone++; if (w < 0.05 && v > 0.5) toWater++; } return { toStone, toWater }; }
  // how far the ground strays from flat inside each six-sided column, on average, leaving out the joins
  unevenness(at, r) { const p = this.patches.find((p) => p.laws.chaos < 0), a = p.step6, o = [0, 0, 0, 0], m = new Map(); this.each(at[0], at[1], r, (c) => { const x = (c % N) - HALF + 0.5, z = Math.floor(c / N) - HALF + 0.5; hexAt(x, z, a, o); if (hypot(x - o[0], z - o[1]) > a * 0.36) return; const k = `${o[2]},${o[3]}`; (m.get(k) || m.set(k, []).get(k)).push(this.land.rock[c] + this.land.soil[c]); }); let t = 0, n = 0; for (const L of m.values()) { const v = L.reduce((q, w) => q + w, 0) / L.length; for (const w of L) { t += Math.abs(w - v); n++; } } return t / n; }
  fingerprint() { let h = 0; const mix = (v) => (h = (Math.imul(h, 31) + Math.round(v * 1e4)) | 0); for (let i = 0; i < this.air.n; i++) mix(this.air.y[i]); for (let i = 0; i < N * N; i += 7) mix(this.land.water[i] + this.land.rock[i]); for (const s of this.shards) mix(s.p[1]); return h; }
}
// the checks ask how much land there is with land(); inside, land is the land itself
const world = () => { const w = new Probe({ dummies: false }); return new Proxy({}, { get: (_, k) => (k === "inner" ? w : k === "land" ? () => w.landVolume() : typeof w[k] === "function" ? w[k].bind(w) : w[k]) }); };
const cast = (w, o, ...at) => { const { rings = 1, second = null, take = false, take2 = null, hold = false, lean = 0, curl = false, core, shake = 0, form = "open", ...more } = o; let s = draft({ ...blank(core), rings, second, take, take2, hold, lean, curl, form, ...more }); if (shake) { s = s.map((q) => q.map((p, i) => ({ ...p, x: p.x + 0.35 * shake * Math.sin(i * 0.9 + p.y * 9), y: p.y + 0.35 * shake * Math.cos(i * 1.1 + p.x * 7) }))); } const S = compose(s); if (S.stage !== "ready" || S.core !== core || S.take !== take || S.tiers !== rings || (second && (S.cores[1]?.core !== second || S.cores[1].take !== (take2 ?? take))) || S.hold !== hold) throw new Error(`read wrongly: ${JSON.stringify({ stage: S.stage, core: S.core, take: S.take, tiers: S.tiers, second: S.cores.map((c) => c.core), hold: S.hold })}`); return w.inner.cast(S, at); };
const read = (o) => compose(draft({ ...blank(o.core), ...o }));
const run = (w, s) => { for (let i = Math.round(s / DT); i > 0; i--) { w.inner.step(); w.inner.events.length = 0; } };
const set = { A, S, B, C }[process.argv[2] || "A"], out = []; let good = 0;
for (const p of set) {
  if (only && !p.name.toLowerCase().includes(only.toLowerCase())) continue; const t = performance.now(); let m, ok = false; try { m = p.do({ world, cast, run, read }); ok = p.ok(m); } catch (e) { m = { error: e.stack.split("\n").slice(0, 3).join(" ") }; }
  good += ok; const show = Object.entries(m).map(([k, v]) => `${k} ${typeof v === "number" ? +v.toFixed(3) : v}`).join(", "); const L = `${ok ? "pass" : "FAIL"}  ${p.name}\n      expected: ${p.say}\n      measured: ${show}`; out.push(L); console.log(`${L}   [${((performance.now() - t) / 1000).toFixed(1)} s]`);
}
console.log(`\n${good} of ${out.length}`); process.exitCode = good === out.length ? 0 : 1;
void CHAOS; void EARTH;
