// Held-out compounds (SDS §24.9). Written and committed BEFORE the laws were redesigned, and not
// run until the redesign was finished and tuned on the other compounds only. The point is to
// see whether the rules produce compounds nobody tuned them for.
//
// Each check is the doc's one line (SRS §10) turned into a measurement that names no compound,
// no look and no law-specific product: shapes, brightness, spread and speed of the particles,
// compared with the cores on their own.
//
// Run: node demo/tests/heldout.js
import { simulate } from "./sim.js";

const mix = (...xs) => xs.map(([core, share]) => ({ core, share }));
const PROBE_T = 1.0;
function measure(m, sign = 1, opts = {}) {
  const probe = { t: PROBE_T, fn: (parts, ctx) => stats(parts, ctx) };
  simulate(m, sign, { ...opts, probe });
  return probe.result;
}
function stats(parts, { ox, oy }) {
  const sel = (f) => parts.filter(f);
  const rms = (ps) => (ps.length ? Math.sqrt(ps.reduce((a, p) => a + (p.x - ox) ** 2 + (p.y - oy) ** 2, 0) / ps.length) : 0);
  const speed = (ps) => (ps.length ? ps.reduce((a, p) => a + Math.hypot(p.vx, p.vy), 0) / ps.length : 0);
  const frac = (ps, f) => (ps.length ? ps.filter(f).length / ps.length : 0);
  const bright = (ps) => (ps.length ? ps.reduce((a, p) => a + (p.blend === "add" ? ((p.r + p.g + p.b) / 765) * p.alpha : 0), 0) / ps.length : 0);
  const age = (ps) => (ps.length ? ps.reduce((a, p) => a + p.t / p.life, 0) / ps.length : 0);
  const light = sel((p) => p.st.l > 0.3), life = sel((p) => p.st.f > 0.3), mass = sel((p) => p.st.m > 0.3);
  const ice = sel((p) => p.st.w > 0.15 && p.st.h < -0.25), hot = sel((p) => p.st.h > 0.3);
  return {
    n: parts.length, all: { speed: speed(parts), age: age(parts) },
    light: { n: light.length, hard: frac(light, (p) => p.shape === 1) },
    life: { n: life.length, hard: frac(life, (p) => p.shape === 1), rms: rms(life), bright: bright(life) },
    mass: { n: mass.length, rms: rms(mass) },
    ice: { share: ice.length / Math.max(1, parts.length), long: frac(ice, (p) => (p.stretch || 1) >= 1.5), rms: rms(ice) },
    hot: { share: hot.length / Math.max(1, parts.length), rms: rms(hot) },
  };
}

// baselines: each core alone
const base = {};
for (const c of ["ember", "rime", "force", "gale", "lumen", "bloom", "span"]) base[c] = measure(mix([c, 1]));

const CHECKS = [
  ["Hardlight — solid light", mix(["force", 0.5], ["lumen", 0.5]), (r) => r.light.hard >= 0.4, (r) => `hard light ${pct(r.light.hard)}`],
  ["Thornroot — roots and thorns that bind", mix(["force", 0.5], ["bloom", 0.5]), (r) => r.life.hard >= 0.4, (r) => `hard life ${pct(r.life.hard)}`],
  ["Blizzard — slowing sleet storm", mix(["rime", 0.5], ["gale", 0.5]),
    (r) => r.ice.share >= 0.3 && r.ice.long >= 0.4 && r.ice.rms > 1.2 * base.rime.ice.rms,
    (r) => `ice ${pct(r.ice.share)}, streaked ${pct(r.ice.long)}, spread ${x(r.ice.rms, base.rime.ice.rms)} of Rime alone`],
  ["Mirage — an illusion or decoy image", mix(["gale", 0.5], ["lumen", 0.5]), (r) => r.images >= 10, (r) => `${r.images} light images`],
  ["Sunbloom — healing radiance", mix(["lumen", 0.5], ["bloom", 0.5]),
    (r) => r.life.bright > 1.3 * base.bloom.life.bright && r.life.n > 1.2 * 0.5 * base.bloom.life.n,
    (r) => `life brightness ${x(r.life.bright, base.bloom.life.bright)}, life count ${x(r.life.n, 0.5 * base.bloom.life.n)} of half a Bloom`],
  ["Spore — a drifting cloud", mix(["gale", 0.5], ["bloom", 0.5]), (r) => r.life.rms > 1.3 * base.bloom.life.rms, (r) => `life spread ${x(r.life.rms, base.bloom.life.rms)}`],
  ["Shockwave — a concussive wave", mix(["force", 0.5], ["gale", 0.5]), (r) => r.mass.rms > 1.3 * base.force.mass.rms, (r) => `mass spread ${x(r.mass.rms, base.force.mass.rms)}`],
  ["Stasis — holds a thing still in place and time", mix(["rime", 0.5], ["span", 0.5]),
    (r) => r.all.speed < 0.4 * base.rime.all.speed && r.all.age < base.rime.all.age,
    (r) => `speed ${x(r.all.speed, base.rime.all.speed)}, age ${x(r.all.age, base.rime.all.age)} of Rime alone`],
  ["Wildfire — fire that spreads downwind", mix(["ember", 0.5], ["gale", 0.5]),
    (r) => r.hot.rms > 1.3 * base.ember.hot.rms && r.hot.share >= 0.3,
    (r) => `fire spread ${x(r.hot.rms, base.ember.hot.rms)}, hot share ${pct(r.hot.share)}`],
];
function pct(v) { return `${Math.round(v * 100)}%`; }
function x(a, b) { return b ? `${(a / b).toFixed(2)}×` : "n/a"; }

let pass = 0;
for (const [name, m, test, show] of CHECKS) {
  const probe = { t: PROBE_T, fn: (parts, ctx) => ({ ...stats(parts, ctx), images: ctx.images ?? 0 }) };
  simulate(m, 1, { probe });
  const r = probe.result;
  const ok = test(r);
  if (ok) pass++;
  console.log(`${ok ? "✓" : "✗"} ${name}\n    ${show(r)}`);
}
console.log(`\nheld out: ${pass} of ${CHECKS.length} pass`);
process.exitCode = pass === CHECKS.length ? 0 : 1;
