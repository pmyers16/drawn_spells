// thunder.js — the sound of a bolt, worked out sample by sample, because a few notes and a hiss don't add up to thunder.
// Four things on top of one another: the crack, the air tearing, the blow you feel, and the long roll going round the valley.
const { sin, exp, PI, tanh, min, max, floor, abs, pow } = Math, dice = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
const low = (f, sr) => { const a = 1 - exp((-2 * PI * f) / sr); let y = 0; return (x) => (y += a * (x - y)); }, high = (f, sr) => { const l = low(f, sr); return (x) => x - l(x); };
const level = (L, to) => { let m = 0; for (const c of L) for (const v of c) m = max(m, abs(v)); for (const c of L) for (let i = 0; i < c.length; i++) c[i] *= to / m; return L; };
/** size 0, 1 or 2: how many rings. Bigger is longer, lower and rolls for more. */
export function thunder(sr, size = 0, seed = 7) {
  const T = 4.2 + size * 1.3, n = floor(sr * T), out = [new Float32Array(n), new Float32Array(n)], R0 = dice(seed * 77 + size), hits = [0, 0.022, 0.041, 0.085, 0.13 + 0.03 * R0(), 0.21 + 0.03 * R0(), 0.30 + 0.05 * R0()], loud = [1, 0.7, 0.85, 0.5, 0.65, 0.35, 0.3], rolls = Array.from({ length: 7 + size * 2 }, (_, i) => ({ t: 0.25 + (i + R0() * 0.8) * (T - 1.6) / (8 + size * 2), w: 0.16 + 0.3 * R0(), a: (0.55 + 0.45 * R0()) * pow(0.80, i), pan: R0() }));
  for (let ch = 0; ch < 2; ch++) {
    const R = dice(seed * 911 + ch * 13 + size), W = () => R() * 2 - 1, hp = high(1400, sr), hp2 = high(500, sr), lpA = low(7500, sr), b1 = low(650 - 90 * size, sr), b2 = low(650 - 90 * size, sr), bh = high(70, sr), r1 = low(190, sr), r2 = low(150, sr), rh = high(32, sr), o = out[ch]; let ph = 0, ph2 = 0, gate = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, w = W(); let crack = 0; for (let k = 0; k < hits.length; k++) { const u = t - hits[k] - ch * 0.0006 * k; if (u >= 0 && u < 0.12) crack += loud[k] * (exp(-u * 260) * 1.5 + exp(-u * 48) * 0.45); }
      if (i % 90 === 0) gate = R() < 0.55 * exp(-t * 3.2) + 0.03 ? 0.4 + R() : 0; // tearing: a crackle that thins out
      const tear = hp(w) * (gate * 0.9 + 0.25) * exp(-t * 6.5) * 0.8, snap = lpA(hp2(w)) * crack * 1.7;
      const blow = (1 - exp(-t * 400)) * exp(-t * (3.4 - 0.7 * size)), body = bh(b2(b1(w))) * blow * 6.5; ph += (2 * PI * (38 - 5 * size + 62 * exp(-t * 11))) / sr; ph2 += (2 * PI * (84 - 10 * size + 90 * exp(-t * 16))) / sr; const sub = (sin(ph) * 1.05 * exp(-t * (2.1 - 0.4 * size)) + sin(ph2) * 0.6 * exp(-t * 4.5)) * (1 - exp(-t * 300));
      let roll = 0; for (const q of rolls) { const u = (t - q.t) / q.w; if (u > -2.5 && u < 5) roll += q.a * (u < 0 ? exp(-u * u * 1.6) : exp(-u * 0.75)) * (0.65 + 0.7 * (ch ? q.pan : 1 - q.pan)); } const far = rh(r2(r1(w))) * roll * 9;
      o[i] = tanh((snap + tear + body + sub) * 1.55) * 0.95 + tanh(far) * 0.85 * min(1, t * 6); if (t > T - 0.8) o[i] *= (T - t) / 0.8;
    }
  }
  return level(out, 0.97);
}
/** charge building: a buzz that climbs, crackling faster and faster, and then a held breath just before the bolt */
export function gather(sr, T = 1.25, seed = 3) {
  const n = floor(sr * T), out = [new Float32Array(n), new Float32Array(n)]; for (let ch = 0; ch < 2; ch++) { const R = dice(seed * 31 + ch), hp = high(2600, sr), lp = low(1500, sr); let ph = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / sr, u = t / T, g = pow(u, 1.7) * (u > 0.93 ? (1 - u) / 0.07 : 1); if (R() < (6 + 150 * u * u) / sr) e = 0.5 + R() * 0.9; e *= 1 - 260 / sr; ph += (2 * PI * (55 + 65 * u * u)) / sr; const saw = tanh(3 * sin(ph) + 1.6 * sin(ph * 2.01 + ch)); out[ch][i] = hp(R() * 2 - 1) * e * (0.35 + 0.65 * u) + lp(saw) * g * 0.55; } } return level(out, 0.8);
}
/** a small bolt leaping up: a snap and a bit of a thump */
export function snap(sr, seed = 5) { const n = floor(sr * 0.55), out = [new Float32Array(n), new Float32Array(n)]; for (let ch = 0; ch < 2; ch++) { const R = dice(seed * 57 + ch), hp = high(900, sr), lp = low(420, sr); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = R() * 2 - 1, second = t > 0.045 ? exp(-(t - 0.045) * 70) * 0.6 : 0; ph += (2 * PI * (70 + 160 * exp(-t * 30))) / sr; out[ch][i] = tanh((hp(w) * (exp(-t * 95) * 1.6 + second) + lp(w) * exp(-t * 13) * 2.4 + sin(ph) * exp(-t * 12) * 0.7) * 1.5); } } return level(out, 0.9); }
