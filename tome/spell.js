// spell.js — the page in, a spell out.
//
// The ring holds the spell. Inside it, marks.js says what kinds of matter are there. The biggest
// mark is the BODY: the thing that leaves the page, in the shape it was drawn. Every other mark is
// a NATURE poured into that body. A nature is one physical fact (it's hot, it pulls, it's wet, it
// sticks, it grows, it's heavy, it opens the ground, it opens a door), and it works on any body the
// same way. There is no table of pairs: 8 bodies × any mix of natures all go through the same rules.
import { read as readSigil } from "./reader.js"; import { sort, graph, even, box, areaOf, length } from "./marks.js";
const { hypot, max, min, abs, PI, sqrt, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const M = 0.95; // metres to one page unit (half the page's height)
export const area = (p) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a / 2; };
// how much bigger than the page each thing opens
export const OPEN = { rock: 1.05, fire: 1, water: 1.1, well: 1, silk: 2.3, vine: 2.5, pit: 2.7, gate: 3.5 };
const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
// a closed line with the hand's wobble taken out: at most `most` corners
export function outline(pts, most = 14) {
  let p = pts.map((q) => [q.x, q.y]); if (p.length > 2 && hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.35 * sqrt(abs(area(p)) + 1e-6)) p.pop();
  const n0 = p.length, far = p.reduce((b, q, i) => (hypot(q[0] - p[0][0], q[1] - p[0][1]) > b[1] ? [i, hypot(q[0] - p[0][0], q[1] - p[0][1])] : b), [0, 0])[0], size = sqrt(abs(area(p))) || 0.1;
  const rdp = (a, b, tol) => { let k = -1, m = tol; const P = p[a % n0], Q = p[b % n0], dx = Q[0] - P[0], dy = Q[1] - P[1], l = hypot(dx, dy) || 1e-9; for (let i = a + 1; i < b; i++) { const q = p[i % n0], d = abs((q[0] - P[0]) * dy - (q[1] - P[1]) * dx) / l; if (d > m) { m = d; k = i; } } return k < 0 ? [a] : [...rdp(a, k, tol), ...rdp(k, b, tol)]; };
  let out = p; for (let t = 0.035; t < 0.4; t *= 1.35) { out = [...rdp(0, far, t * size), ...rdp(far, n0, t * size)].map((i) => p[i % n0]); if (out.length <= most) break; } if (out.length < 3) return null;
  for (let i = 0; i < out.length; i++) for (let j = i + 2; j < out.length; j++) if ((j + 1) % out.length !== i && crosses(out[i], out[(i + 1) % out.length], out[j], out[(j + 1) % out.length])) return hull(out);
  return area(out) < 0 ? out.reverse() : out;
}
function hull(p) { p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (q) => { const h = []; for (const v of q) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (v[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (v[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(v); } h.pop(); return h; }; return [...half(p), ...half(p.reverse())]; }
const around = (p) => { const x = p.reduce((t, q) => t + q[0], 0) / p.length, y = p.reduce((t, q) => t + q[1], 0) / p.length; return [p.map((q) => [q[0] - x, q[1] - y]), x, y]; };

// ---------------------------------------------------------------- what each kind of mark measures
function stone(d, k) {
  const o = outline(d.p); if (!o) return null; const [c, x, y] = around(o), poly = c.map((q) => [q[0] * k, q[1] * k]), A = abs(area(poly)); let xx = 0, yy = 0, xy = 0;
  for (const q of poly.flatMap((q, i) => { const n = poly[(i + 1) % poly.length]; return [0, 0.25, 0.5, 0.75].map((u) => [q[0] + (n[0] - q[0]) * u, q[1] + (n[1] - q[1]) * u]); })) { xx += q[0] ** 2; yy += q[1] ** 2; xy += q[0] * q[1]; }
  const t = (xx + yy) / 2, e = sqrt(((xx - yy) / 2) ** 2 + xy * xy), long = sqrt((t + e) / max(1e-6, t - e)), thick = clamp(0.62 * sqrt(A / long), 0.07, 0.7); return { poly, long, lean: 0.5 * atan2(2 * xy, xx - yy), thick, mass: A * thick * 2600, at: [x, y] };
}
const MEASURE = {
  rock: (g, k) => { const all = g.parts.flatMap((q) => q.S).map((d) => stone(d, k)).filter(Boolean).sort((a, b) => b.mass - a.mass); return all[0] && { ...all[0] }; },
  pit: (g, k) => { const n = g.parts.sort((a, b) => b.nest[0].area - a.nest[0].area)[0].nest.map((d) => outline(d.p, 12)).filter(Boolean); if (n.length < 2) return null; const [, x, y] = around(n[0]); const levels = n.slice(0, 5).map((p) => p.map((q) => [(q[0] - x) * k, (q[1] - y) * k])); return { levels, deep: 0.35 + 0.62 * levels.length }; },
  gate: (g, k) => ({ mouths: g.parts[0].mouths.map((d) => { const [p] = around(outline(d.p, 26) || []), poly = p.map((q) => [q[0] * k, q[1] * k]); return { poly, r: sqrt(abs(area(poly)) / PI) }; }), tied: g.parts[0].tied }),
  silk: (g, k) => web(g, k), vine: (g, k) => web(g, k),
  well: (g) => { const d = g.parts.map((q) => q.S[0]).sort((a, b) => abs(b.turns) - abs(a.turns))[0]; return { turns: min(5, abs(d.turns)), hand: Math.sign(d.turns), push: d.out }; },
  water: (g) => ({ waves: clamp(g.parts.reduce((t, q) => t + q.S[0].sw.n, 0), 1, 16) }),
  fire: (g, k) => { const peaks = g.parts.flatMap((q) => q.S[0].sw.peaks).slice(0, 9).map((q) => [q[0] * k, q[1] * k]); if (!peaks.length) peaks.push([0, 0.2 * k]); return { peaks, tall: peaks.reduce((t, q) => t + q[1], 0) / peaks.length }; },
};
function web(g, k) { let step = 0.125, G; do { G = graph(g.parts, step); step *= 1.18; } while (G.P.length > 190); const P = G.P.map((q) => [q[0] * k, q[1] * k]); let len = 0; for (const [a, b] of G.links) len += hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); return { P, links: G.links, len, ladder: g.parts.some((q) => q.ladder), low: min(...P.map((q) => q[1])), high: max(...P.map((q) => q[1])), knots: g.parts.reduce((t, q) => t + (q.X || 0) + (q.T || 0), 0) }; }

export function compose(strokes) {
  strokes = strokes.filter((s) => s.length > 1); if (!strokes.length) return { stage: "blank" }; const all = box(strokes.flat()), f = 0.56 / (all.r || 1), r = readSigil(strokes.map((s) => s.map((q) => ({ ...q, x: q.x * f, y: q.y * f })))); if (!r?.vessel) return { stage: "open" };
  const ring = strokes[r.roles.indexOf("vessel")], cx = r.cx / f, cy = r.cy / f, R = r.R / f, S = { stage: "ring", cx, cy, R, ring, with: {}, order: [] };
  // the ring: a gap leaks
  const a = ring[0], b = ring[ring.length - 1]; let swept = 0; for (let i = 1; i < ring.length; i++) { let d = atan2(ring[i].y - cy, ring[i].x - cx) - atan2(ring[i - 1].y - cy, ring[i - 1].x - cx); while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; swept += d; }
  const gap = max(0, 360 - (abs(swept) * 180) / PI); if (gap > 16 && gap < 150) { const g = atan2((a.y + b.y) / 2 - cy, (a.x + b.x) / 2 - cx); S.gap = { deg: gap, x: Math.cos(g), y: Math.sin(g), leak: min(0.6, gap / 200) }; }
  let ms = 0; const L = strokes.reduce((t, s) => { ms += max(0, s[s.length - 1].t - s[0].t); return t + length(s); }, 0); S.pace = clamp(sqrt(L / max(0.15, ms / 1000) / 2.6), 0.8, 1.3); S.power = 1 - (S.gap?.leak || 0);
  const tail = r.marks.find((k) => k.kind === "barb" || k.kind === "lance"); if (tail) { const t = ((90 - tail.clock) * PI) / 180; S.tail = { x: Math.cos(t), y: Math.sin(t) }; } S.count = 1 + min(4, r.marks.filter((k) => k.kind === "spoke").length);
  // the heart: everything inside, whatever the reader took it for
  const mine = strokes.map((s, i) => ({ s, i })).filter(({ s }) => { if (s === ring) return false; const e = box(s); return hypot(e.cx - cx, e.cy - cy) < 0.96 * R && s.reduce((m, q) => max(m, hypot(q.x - cx, q.y - cy)), 0) < 1.18 * R; });
  const hearts = mine.filter(({ s }) => { const e = box(s); if (e.r > 0.8 * R && hypot(e.cx - cx, e.cy - cy) < 0.15 * R && hypot(s[0].x - s[s.length - 1].x, s[0].y - s[s.length - 1].y) < 0.4 * R) { S.power *= 1.25; S.tiers = (S.tiers || 1) + 1; return false; } return true; }); if (!hearts.length) return S;
  const G = sort(hearts.map(({ s }) => s.map((q) => ({ x: (q.x - cx) / R, y: (q.y - cy) / R })))), found = Object.values(G.marks); S.wait = G.dots.length > 0; if (!found.length) return S;
  // the biggest mark is the body, the rest are its natures
  for (const g of found.sort((p, q) => q.r - p.r || q.ink - p.ink)) { const k = R * M * OPEN[g.kind], m = MEASURE[g.kind](g, k); if (!m) continue; const e = { ...m, r: g.r, x: g.box.cx, y: g.box.cy, strokes: g.strokes.map((i) => hearts[i].s) }; if (!S.spell) { S.spell = g.kind; Object.assign(S, m); S.body = e; } else { e.amt = clamp(g.r / S.body.r, 0.25, 1); S.with[g.kind] = e; } S.order.push(g.kind); }
  if (!S.spell) return S; S.glyph = S.body.strokes; S.size = clamp(R / 0.62, 0.5, 1.4); S.at = S.spell === "rock" ? [cx + S.at[0] * R, cy + S.at[1] * R] : [cx, cy]; if (S.spell === "fire") S.size = clamp(0.55 + (1.25 * S.tall) / 0.6, 0.6, 1.7);
  if (S.spell === "water") { const n = 72, p = even(ring, length(ring) / n), k = M * OPEN.water; S.loop = Array.from({ length: n }, (_, i) => { const q = p[min(p.length - 1, Math.round((i / (S.gap ? n - 1 : n)) * (p.length - 1)))]; return [(q.x - cx) * k, (q.y - cy) * k]; }); S.tube = clamp(0.08 + 0.011 * S.waves, 0.09, 0.2) * clamp(sqrt(R / 0.62), 0.75, 1.3); let len = 0; for (let i = S.gap ? 1 : 0; i < n; i++) len += hypot(S.loop[i][0] - S.loop[(i + n - 1) % n][0], S.loop[i][1] - S.loop[(i + n - 1) % n][1]); S.litres = len * PI * S.tube ** 2 * 1000 * S.power; }
  if (S.spell === "rock" && S.with.rock) delete S.with.rock; S.taps = S.spell === "gate" ? S.mouths.length : 1; S.stage = "ready"; return S;
}
export const pulls = (S, w = S) => ({ K: (w.push ? -1 : 1) * (34 + 17 * w.turns) * clamp(S.size, 0.6, 1.5) * S.power * (w.amt ? 0.35 + 0.5 * w.amt : 1), R: (3 + 2.4 * clamp(S.size, 0.6, 1.5)) * (w.amt ? 0.8 : 1), life: 3.4 + 0.45 * w.turns });

// ---------------------------------------------------------------- the page says what it read
const side = (x, y) => (abs(x) > abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "top" : "bottom"), n1 = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"], N1 = (n) => { const w = n1[n] || String(n); return w[0].toUpperCase() + w.slice(1); };
const ADJ = { fire: "burning", water: "drenching", silk: "binding", vine: "growing", rock: "weighted", pit: "undermining", gate: "carrying" };
const noun = (S) => ({ rock: () => (S.long > 2.3 ? "stone spear" : S.mass > 420 ? "boulder" : "rock"), fire: () => "fireball", water: () => "ring of water", well: () => (S.push ? "gravity burst" : "gravity well"), silk: () => (S.knots ? "web" : S.links.length < 24 ? "thread" : "tangle of threads"), vine: () => (S.ladder ? "vine ladder" : "vine"), pit: () => "pit", gate: () => (S.mouths.length > 2 ? `chain of ${n1[S.mouths.length]} portals` : "portal") })[S.spell]();
export function title(S) { const a = S.order.slice(1).filter((k) => S.with[k]).map((k) => (k === "well" ? (S.with.well.push ? "repelling" : "pulling") : S.spell === "water" && k === "fire" ? "scalding" : S.spell === "fire" && k === "water" ? "steaming" : ADJ[k])), t = [...a.reverse(), noun(S)].join(" "); return t[0].toUpperCase() + t.slice(1); }
const NATURE = { // one sentence per nature, true of any body
  fire: (S) => (S.spell === "water" ? "Fire in it, so it scalds and steams, and doesn't soak." : "Fire in it, so it's hot enough to light what it touches."), water: (S) => (S.spell === "fire" ? "Water in it, so it bursts as steam: all push and no flame." : `Water in it: ${Math.round(litres(S))} litres run out where it lands.`), well: (S) => (S.with.well.push ? "A spiral wound outward in it, so it pushes things away." : "A spiral in it, so it pulls things to itself."),
  silk: () => "Threads in it, so it ties itself to whatever is near.", vine: () => "A branch in it, so vines grow where it lands.", rock: (S) => (S.spell === "silk" ? "Stone in it, so its loose ends are weighted." : "Stone in it, so that shape falls out of it, solid."), pit: () => "A pit in it, so the ground opens where it lands.", gate: () => "Two mouths in it: what falls in where it lands drops out overhead.",
};
export const litres = (S) => (S.with.water ? (60 + 26 * S.with.water.waves) * (0.6 + 0.8 * S.with.water.amt) * S.power : 0);
export function lines(S, speed) {
  const o = [], sp = `${speed?.toFixed(0)} m/s`;
  if (S.spell === "rock") o.push(`The shape you drew, cut from stone: ${Math.round(S.mass)} kg.`, S.long > 2.3 ? `It's slender, so it flies point first, at ${sp}.` : `${S.mass < 90 ? "Light, so fast" : S.mass > 420 ? "Heavy, so slow" : "Thrown"}: ${sp}.`);
  if (S.spell === "fire") o.push(`${N1(S.peaks.length)} peak${S.peaks.length > 1 ? "s" : ""}, so ${n1[S.peaks.length]} ember${S.peaks.length > 1 ? "s" : ""}, thrown the way the peaks lean.`);
  if (S.spell === "water") o.push(`The ring turns to water: ${Math.round(S.litres)} litres, in the shape you drew it.`);
  if (S.spell === "well") o.push(S.push ? "Wound outward, so it pushes. Wind it inward to pull." : "Wound inward, so it pulls. Wind it outward to push.", `${S.turns.toFixed(1)} turns. More turns, more force.`);
  if (S.spell === "silk") o.push(`Your lines are its threads: ${S.len.toFixed(0)} m of silk. It sticks to what it meets.`, S.knots > 8 ? "A close weave holds small things too." : "A loose weave lets small things through.");
  if (S.spell === "vine") o.push(S.ladder ? `A ladder ${(S.high - S.low).toFixed(1)} m tall. It roots where you put it.` : `It branches as you drew it, ${(S.high - S.low).toFixed(1)} m tall.`, "Water makes it taller. Fire takes it.");
  if (S.spell === "pit") o.push(`${N1(S.levels.length)} outlines, so ${n1[S.levels.length]} steps: ${S.deep.toFixed(1)} m deep.`, "The ground sinks in that shape, with whatever stands on it.");
  if (S.spell === "gate") o.push(`${N1(S.mouths.length)} mouths, the shape and size you drew them. What fits goes through.`, "Whatever speed goes in comes out.");
  for (const k of S.order.slice(1)) if (S.with[k]) o.push(NATURE[k](S));
  if (S.wait) o.push("A dot, so it lies where you put it and waits for something to come near."); if (S.gap) o.push(`The gap at the ${side(S.gap.x, S.gap.y)} leaks ${Math.round(S.gap.leak * 100)}% and shoves it off line.`); if (S.tail) o.push(`The line at the ${side(S.tail.x, S.tail.y)} swings it out that way first.`); if (S.count > 1 && S.spell !== "gate") o.push(`${N1(S.count - 1)} tick${S.count > 2 ? "s" : ""}, so it splits into ${n1[S.count]}.`); return o;
}
void areaOf;
