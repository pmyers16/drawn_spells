// spell.js — the page in, a spell out.
//
// The ring holds the spell. Inside it, marks.js says what kinds of matter are there. The biggest
// mark is the BODY: the thing that leaves the page, in the shape it was drawn. Every other mark is
// a NATURE poured into that body. A nature is one physical fact (it's hot, it pulls, it's wet, it
// sticks, it grows, it's heavy, it opens the ground, it opens a door), and it works on any body the
// same way. There is no table of pairs: 8 bodies × any mix of natures all go through the same rules.
import { sort, graph, even, box, areaOf, length, closing } from "./marks.js";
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

// The page has a ring printed on it, and that one holds the spell unless you draw your own.
export const PRINTED = 0.66; const printed = Array.from({ length: 100 }, (_, i) => ({ x: PRINTED * Math.sin((i / 48) * PI), y: PRINTED * Math.cos((i / 48) * PI), p: 0.5 }));
function ringOf(strokes) {
  const D = strokes.map((s) => { const e = box(s), L = length(s); if (e.r < 0.3) return { s, e, L }; let sweep = 0; for (let i = 1; i < s.length; i++) { let d = atan2(s[i].y - e.cy, s[i].x - e.cx) - atan2(s[i - 1].y - e.cy, s[i - 1].x - e.cx); while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; sweep += d; } const rad = s.map((q) => hypot(q.x - e.cx, q.y - e.cy)), R = rad.reduce((a, b) => a + b, 0) / rad.length, off = sqrt(rad.reduce((a, b) => a + (b - R) ** 2, 0) / rad.length) / R; return { s, e, L, R, sweep, round: abs(sweep) > 3.6 && abs(sweep) < 8.6 && off < 0.24 }; });
  const C = D.filter((d) => d.round).sort((a, b) => b.R - a.R)[0]; if (!C) return null; const far = (q) => hypot(q.x - C.e.cx, q.y - C.e.cy) / C.R, rest = D.filter((d) => d !== C && d.L > 0.06); if (!rest.length) return C.R > 0.53 ? C : null;
  const within = rest.filter((d) => hypot(d.e.cx - C.e.cx, d.e.cy - C.e.cy) < 0.95 * C.R); if (!within.length) return C.R > 0.53 ? C : null; // nothing is in it yet
  if (within.filter((d) => far(d.s[0]) > 1.1 || far(d.s[d.s.length - 1]) > 1.1).length >= 2) return null; // lines run out across it: it belongs to a web
  const inner = within.sort((a, b) => b.e.r - a.e.r)[0]; if (rest.length === 1 && inner.R && closing(even(inner.s, 0.03)) && inner.R > (C.R < 0.56 ? 0.4 : 0.6) * C.R && hypot(inner.e.cx - C.e.cx, inner.e.cy - C.e.cy) < 0.16 * C.R) return null; // two outlines, one close inside the other: a pit
  return C;
}
export function compose(strokes) {
  strokes = strokes.filter((s) => s.length > 1); if (!strokes.length) return { stage: "blank" }; const own = ringOf(strokes), ring = own ? own.s : printed, cx = own ? own.e.cx : 0, cy = own ? own.e.cy : 0, R = own ? own.R : PRINTED, S = { stage: "ring", cx, cy, R, ring, printed: !own, with: {}, order: [], count: 1 };
  if (own) { const gap = max(0, 360 - (abs(own.sweep) * 180) / PI); if (gap > 26 && gap < 150) { const a = ring[0], b = ring[ring.length - 1], g = atan2((a.y + b.y) / 2 - cy, (a.x + b.x) / 2 - cx); S.gap = { deg: gap, x: Math.cos(g), y: Math.sin(g), leak: min(0.6, gap / 200) }; } } // a wide gap leaks; a small one is only a hand
  let ms = 0; const L = strokes.reduce((t, s) => { ms += max(0, s[s.length - 1].t - s[0].t); return t + length(s); }, 0); S.pace = clamp(sqrt(L / max(0.15, ms / 1000) / 2.2), 0.8, 1.3); S.power = 1 - (S.gap?.leak || 0);
  // marks outside the ring: a long line swings the spell, short ticks split it
  const mine = [], tails = [], far = (q) => hypot(q.x - cx, q.y - cy) / R; for (const s of strokes) { if (s === ring) continue; const e = box(s), a = far(s[0]), b = far(s[s.length - 1]), out = abs(a - b) > 0.12 && min(a, b) > 0.74 && max(a, b) > 1.06; if (out || hypot(e.cx - cx, e.cy - cy) > 0.98 * R) { const l = length(s) / R, z = a > b ? s[0] : s[s.length - 1]; if (out && l > 0.42) tails.push(z); else if (out && l > 0.07 && !tails.some((t) => hypot(t.x - e.cx, t.y - e.cy) < 0.22 * R)) S.count = min(5, S.count + 1); else if (!out && max(a, b) < 1.25 && e.r > 0.1) mine.push(s); } else mine.push(s); }
  if (tails.length) { const z = tails[0], l = hypot(z.x - cx, z.y - cy); S.tail = { x: (z.x - cx) / l, y: (z.y - cy) / l }; } if (!mine.length) return S;
  const G = sort(mine.map((s) => s.map((q) => ({ x: (q.x - cx) / R, y: (q.y - cy) / R })))), found = Object.values(G.marks), hearts = mine.map((s) => ({ s })); S.wait = G.dots.length > 0; if (!found.length) return S;
  // the biggest mark is the body, the rest are its natures
  const top = max(...found.map((g) => g.r)); for (const g of found.sort((p, q) => q.r - p.r || q.ink - p.ink)) { if (g.r < 0.17 * top && g.r < 0.09) continue; /* a slip of the pen */ const k = R * M * OPEN[g.kind], m = MEASURE[g.kind](g, k); if (!m) continue; const e = { ...m, r: g.r, x: g.box.cx, y: g.box.cy, strokes: g.strokes.map((i) => hearts[i].s) }; if (!S.spell) { S.spell = g.kind; Object.assign(S, m); S.body = e; } else { e.amt = clamp(g.r / S.body.r, 0.25, 1); S.with[g.kind] = e; } S.order.push(g.kind); }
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
  if (S.spell === "pit") o.push(`${N1(S.levels.length)} outlines, so ${n1[S.levels.length]} steps: ${S.deep.toFixed(1)} m deep.`, "The ground sinks in that shape, with whatever stands on it."); if (S.spell === "pit" && S.levels.length === 2 && S.printed) o.push("Meant a stone in a ring of your own? Draw the inner shape smaller.");
  if (S.spell === "gate") o.push(`${N1(S.mouths.length)} mouths, the shape and size you drew them. What fits goes through.`, "Whatever speed goes in comes out.");
  if (S.spell === "rock" && !S.printed && S.long < 1.5) o.push("Draw another outline inside it and it becomes a pit instead."); for (const k of S.order.slice(1)) if (S.with[k]) o.push(NATURE[k](S));
  if (S.wait) o.push("A dot in it, so it lies where you put it and waits for something to come near."); if (S.gap) o.push(`The gap at the ${side(S.gap.x, S.gap.y)} leaks ${Math.round(S.gap.leak * 100)}% and shoves it off line.`); if (S.tail) o.push(`The line at the ${side(S.tail.x, S.tail.y)} swings it out that way first.`); if (S.count > 1 && S.spell !== "gate") o.push(`${N1(S.count - 1)} tick${S.count > 2 ? "s" : ""}, so it splits into ${n1[S.count]}.`); return o;
}
void areaOf;
