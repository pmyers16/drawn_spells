// marks.js — what kind of marks are inside the ring? Nothing here knows a spell by name.
// It only asks how the lines sit together, which survives a shaky hand:
//
//   a line that closes on itself            stone      (it encloses something solid)
//   closed lines, one inside another        pit        (contour lines: each one is a step down)
//   closed lines, side by side              gate       (each is a mouth)
//   lines that cross                        silk       (woven: every line is a thread)
//   lines that branch or rest on another    vine       (grown: a ladder, a tree, a trellis)
//   a line that winds                       well       (gravity)
//   a line that swings in round bends       water
//   a line that jumps in sharp peaks        fire
//   a line that does none of that           silk       (one loose thread)
//   a dot                                   the spell waits
//
// So every drawing is something. All lengths here are in ring radii.
const { hypot, max, min, abs, PI, sqrt, atan2 } = Math;
export const length = (s) => s.reduce((t, q, i) => t + (i ? hypot(q.x - s[i - 1].x, q.y - s[i - 1].y) : 0), 0);
export const box = (p) => { const xs = p.map((q) => q.x), ys = p.map((q) => q.y), a = min(...xs), b = max(...xs), c = min(...ys), d = max(...ys); return { x0: a, x1: b, y0: c, y1: d, cx: (a + b) / 2, cy: (c + d) / 2, r: max(b - a, d - c) / 2 }; };
export const areaOf = (p) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q.x * r.y - r.x * q.y; }); return a / 2; };
export const inside = (p, x, y) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i].y > y !== p[j].y > y && x < ((p[j].x - p[i].x) * (y - p[i].y)) / (p[j].y - p[i].y) + p[i].x) on = !on; return on; };
export function even(s, d) { // the same line with its points evenly spaced
  const L = length(s), n = max(2, Math.round(L / d) + 1), o = []; let i = 1, at = 0;
  for (let k = 0; k < n; k++) { const l = (L * k) / (n - 1); let seg = hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); while (i < s.length - 1 && at + seg < l) { at += seg; i++; seg = hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); } const u = min(1, max(0, (l - at) / (seg || 1))); o.push({ x: s[i - 1].x + (s[i].x - s[i - 1].x) * u, y: s[i - 1].y + (s[i].y - s[i - 1].y) * u }); }
  return o;
}
const touch = (a, b) => max(0.06, min(0.13, 0.2 * min(a.L, b.L))); // how close an end must come to a line to rest on it

// Up-and-down strokes: where the line turns back, how far it swings, and how round it is there.
export function swings(st) {
  const a = st[0], b = st[st.length - 1], L = hypot(b.x - a.x, b.y - a.y) || 1e-6; let ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; if (ux < 0) { ux = -ux; uy = -uy; }
  const v = st.map((q) => [(q.x - a.x) * ux + (q.y - a.y) * uy, (q.y - a.y) * ux - (q.x - a.x) * uy]), hi = max(...v.map((q) => q[1])), lo = min(...v.map((q) => q[1])), tol = (hi - lo) * 0.22; if (hi - lo < max(0.05, 0.075 * L) || L < 0.15) return null;
  const q = v.map((o) => { let t = 0, n = 0; for (const e of v) if (abs(e[0] - o[0]) < 0.035 * L) { t += e[1]; n++; } return t / n; }); if (max(...q) - min(...q) < 0.09 * L) return null; // a shaky straight line is still a straight line
  const T = []; let ext = 0, dir = 0;
  for (let i = 1; i < v.length; i++) { if (!dir) { if (abs(v[i][1] - v[0][1]) > tol) { dir = Math.sign(v[i][1] - v[0][1]); ext = i; } continue; } if ((v[i][1] - v[ext][1]) * dir > 0) ext = i; else if ((v[ext][1] - v[i][1]) * dir > tol) { T.push([ext, dir]); dir = -dir; ext = i; } }
  if (!T.length) return null;
  const len = [0]; for (let i = 1; i < v.length; i++) len.push(len[i - 1] + hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]));
  const end = len[len.length - 1], at = (l) => { l = max(0, min(end, l)); let i = 1; while (i < len.length - 1 && len[i] < l) i++; const u = (l - len[i - 1]) / max(1e-9, len[i] - len[i - 1]); return [v[i - 1][0] + (v[i][0] - v[i - 1][0]) * u, v[i - 1][1] + (v[i][1] - v[i - 1][1]) * u]; };
  const slope = (p, q) => (q[1] - p[1]) / (Math.sign(q[0] - p[0]) * max(1e-4, abs(q[0] - p[0])) || 1e-4); let round = 0; const peaks = [];
  T.forEach(([i, d], k) => { // carry the two sides on in straight lines: how far above the real tip would they meet? A point: hardly. A wave: well above.
    const l = len[i], p = k ? len[T[k - 1][0]] : 0, n = k < T.length - 1 ? len[T[k + 1][0]] : end, q0 = at(p + (l - p) * 0.4), q1 = at(p + (l - p) * 0.72), r1 = at(l + (n - l) * 0.28), r0 = at(l + (n - l) * 0.6), m = slope(q0, q1), w = slope(r0, r1), tall = max(0.01, (abs(v[i][1] - at(p)[1]) + abs(v[i][1] - at(n)[1])) / 2);
    if (abs(m - w) > 1e-3) { const x = (r1[1] - q1[1] + m * q1[0] - w * r1[0]) / (m - w), y = q1[1] + m * (x - q1[0]); round += max(0, min(0.6, ((y - v[i][1]) * d) / tall)); }
    if (d > 0) peaks.push([v[i][0] - (at(0)[0] + at(1e9)[0]) / 2, v[i][1] - (at(p)[1] + at(n)[1]) / 2]);
  });
  return { n: T.length, round: round / T.length, peaks };
}

const turning = (p, step) => { const c = even(p, step); let turn = 0, bent = 0; for (let k = 2; k < c.length; k++) { let d = atan2(c[k].y - c[k - 1].y, c[k].x - c[k - 1].x) - atan2(c[k - 1].y - c[k - 2].y, c[k - 1].x - c[k - 2].x); while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; turn += d; bent += abs(d); } return { turn, bent }; };
// Does this line come round and meet itself? Hands overshoot, stop short and miss the start, so look
// for the best place to join its early part to its late part, and drop the tails.
export function closing(p) {
  const n = p.length, e = box(p); if (n < 8) return null; let best = null, m = 1e9;
  for (let i = 0; i <= n * 0.34; i++) for (let j = Math.floor(n * 0.6); j < n; j++) { const d = hypot(p[i].x - p[j].x, p[i].y - p[j].y), waste = (i + n - 1 - j) / n, c = d + 0.22 * e.r * waste; if (c < m) { m = c; best = [i, j, d]; } }
  const [i, j, d] = best; if (d > 0.72 * e.r) return null; const q = p.slice(i, j + 1), b = box(q), A = abs(areaOf(q)); if (A < 0.3 * (b.x1 - b.x0) * (b.y1 - b.y0)) return null; const { turn } = turning(q, max(0.05, length(q) / 60)); if (abs(turn) < (d > 0.35 * e.r ? 1.36 : 1.1) * PI) return null; return { p: q, area: A, gap: d };
}
// A figure of eight is two loops drawn without lifting.
function eight(p) {
  const n = p.length, X = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); let best = null, m = 0; for (let i = 1; i < n * 0.6; i++) for (let j = i + 6; j < n; j++) { const a = p[i - 1], b = p[i], c = p[j - 1], d = p[j]; if (X(a, b, c) * X(a, b, d) >= 0 || X(c, d, a) * X(c, d, b) >= 0) continue; const A = p.slice(i, j), B = [...p.slice(j), ...p.slice(0, i)], u = areaOf(A), v = areaOf(B), s = min(abs(u), abs(v)); if (s > m && s > 0.25 * max(abs(u), abs(v))) { const x = box(A), y = box(B); if (hypot(x.cx - y.cx, x.cy - y.cy) > 0.7 * max(x.r, y.r)) { m = s; best = [A, B]; } } } return m > 0.006 ? best : null;
}
// Everything one stroke is by itself.
let KEY = 0;
function describe(s, src) {
  const i = KEY++, L = length(s), e = box(s); if (e.r < 0.045 || L < 0.09) return [{ i, src, dot: true, e, L, x: e.cx, y: e.cy }]; const p = even(s, 0.035), a = p[0], b = p[p.length - 1], ends = hypot(a.x - b.x, a.y - b.y), o = { i, src, p, L, e, ends }, { turn, bent } = turning(s, max(0.05, L / 90));
  const mx = p.reduce((t, q) => t + q.x, 0) / p.length, my = p.reduce((t, q) => t + q.y, 0) / p.length, rad = p.map((q) => hypot(q.x - mx, q.y - my)), turns = turn / (2 * PI);
  if (abs(turns) > 1.3 && abs(turn) > 0.62 * bent && min(...rad) < 0.55 * max(...rad) && ends > 0.25 * e.r) { o.type = "well"; o.turns = turns; o.out = hypot(a.x - mx, a.y - my) < hypot(b.x - mx, b.y - my); return [o]; }
  const c = closing(p); if (c) return [loopOf(c.p, i, src)];
  const two = abs(turns) < 0.75 && eight(p); if (two) return two.map((q, k) => loopOf(q, k ? KEY++ : i, src));
  const w = swings(s); if (w && !(w.n === 1 && w.round > 0.125)) { o.sw = w; o.type = w.round > 0.125 ? "water" : "fire"; } else o.type = "line"; return [o];
}
const loopOf = (q, i, src) => ({ i, src, p: q, L: length(q) + hypot(q[0].x - q[q.length - 1].x, q[0].y - q[q.length - 1].y), e: box(q), ends: 0, type: "loop", closed: true, area: abs(areaOf(q)) });
// Where two strokes meet, and whether they truly cross there or one just ends on the other.
function meet(A, B) {
  const out = [], a = A.p, b = B.p, da = A.L / (a.length - 1), db = B.L / (b.length - 1), over = (S, l) => (S.closed ? 9 : min(l, S.L - l)), slack = (S, O) => (O.L > 1.45 * S.L && !O.closed ? max(0.1, 0.26 * S.L) : min(0.1, 0.085 * S.L)), TOUCH = touch(A, B);
  if (A.e.x0 > B.e.x1 + TOUCH || B.e.x0 > A.e.x1 + TOUCH || A.e.y0 > B.e.y1 + TOUCH || B.e.y0 > A.e.y1 + TOUCH) return out;
  const add = (la, lb, x, y) => { if (out.some((q) => hypot(q.x - x, q.y - y) < TOUCH * 0.9)) return; out.push({ a: la, b: lb, x, y, cross: over(A, la) > slack(A, B) && over(B, lb) > slack(B, A) }); };
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) { const p = a[i - 1], q = a[i], r = b[j - 1], s = b[j], d = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x); if (abs(d) < 1e-12) continue; const u = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / d, v = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / d; if (u >= 0 && u <= 1 && v >= 0 && v <= 1) add((i - 1 + u) * da, (j - 1 + v) * db, p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u); }
  const rest = (S, s, o, flip) => { if (S.closed) return; for (const k of [0, s.length - 1]) { let m = TOUCH, w = -1; o.forEach((q, j) => { const d = hypot(q.x - s[k].x, q.y - s[k].y); if (d < m) { m = d; w = j; } }); if (w >= 0) { const l = k ? S.L : 0; flip ? add(w * da, l, o[w].x, o[w].y) : add(l, w * db, o[w].x, o[w].y); } } }; rest(A, a, b, false); rest(B, b, a, true); return out;
}
const kinds = ["rock", "pit", "gate", "silk", "vine", "well", "water", "fire"];
// strokes: the heart's strokes, in ring radii. Gives { kind: { strokes, r, ... } } and the dots.
export function sort(strokes) {
  KEY = 0; const D = strokes.flatMap(describe), dots = D.filter((d) => d.dot), live = D.filter((d) => !d.dot), J = new Map(), key = (a, b) => `${min(a.i, b.i)}-${max(a.i, b.i)}`, at = (a, b) => J.get(key(a, b)) || [];
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const m = meet(live[i], live[j]); if (m.length) J.set(key(live[i], live[j]), m); }
  // a line that touches nothing but stops just short of something was meant to touch it
  for (const d of live) if (d.type === "line" && !live.some((o) => o !== d && at(d, o).length)) for (const k of [0, d.p.length - 1]) { let m = 0.21, w = null; for (const o of live) if (o !== d && (o.type === "line" || o.type === "loop")) o.p.forEach((q, j) => { const g = hypot(q.x - d.p[k].x, q.y - d.p[k].y); if (g < m) { m = g; w = { o, j, q }; } }); if (w) { const l = k ? d.L : 0, z = (w.j / (w.o.p.length - 1)) * w.o.L, first = d.i < w.o.i, key2 = key(d, w.o); J.set(key2, [...(J.get(key2) || []), live.indexOf(d) < live.indexOf(w.o) ? { a: l, b: z, x: w.q.x, y: w.q.y, cross: false } : { a: z, b: l, x: w.q.x, y: w.q.y, cross: false }]); void first; } }
  const woven = (d) => live.filter((o) => o !== d && at(d, o).some((q) => q.cross)).length; const met = (d) => { const L = live.filter((o) => o !== d && !o.closed && at(d, o).length); return L.length >= 2 ? L.reduce((t, o) => t + at(d, o).length, 0) : 0; }; /* a loop that several lines run across is a ring of the web */ for (const d of live) d.net = d.type === "line" || (d.type === "well" && woven(d) >= 3) || (d.closed && met(d) >= 3); // a spiral or a ring that crosses three lines is part of the weave
  const out = {}, put = (kind, S, more = {}) => { const g = (out[kind] ||= { kind, strokes: [], parts: [], score: 0 }); for (const d of S) if (!g.strokes.includes(d.src)) g.strokes.push(d.src); g.parts.push({ S, ...more }); };
  // closed lines: alone, nested, or side by side
  const loops = live.filter((d) => d.type === "loop" && !d.net).sort((a, b) => b.area - a.area), used = new Set(), rows = [];
  for (const l of loops) { if (used.has(l)) continue; used.add(l); const nest = [l]; for (const k of loops) if (!used.has(k)) { const t = nest[nest.length - 1]; if (k.area < 0.86 * t.area && inside(t.p, k.e.cx, k.e.cy) && k.e.r < t.e.r) { nest.push(k); used.add(k); } } rows.push(nest); }
  let single = rows.filter((n) => n.length === 1).map((n) => n[0]); for (const n of rows) if (n.length > 1) put("pit", n, { nest: n });
  const ties = live.filter((d) => d.type === "line" && loops.filter((l) => at(d, l).length).length >= 2 && !live.some((o) => o !== d && o.net && at(d, o).length));
  if (single.length === 3) { const [a, b, c] = single; if (a.area > 2.2 * b.area) { put("rock", [a]); single = [b, c]; } else if (b.area > 2.2 * c.area) { put("rock", [c]); single = [a, b]; } } // one that's a different size from the other two isn't a mouth
  if (single.length > 1) { put("gate", [...single, ...ties], { mouths: single.slice(0, 4).sort((a, b) => a.i - b.i), tied: ties.length > 0 }); ties.forEach((t) => (t.done = true)); } else if (single.length) put("rock", single);
  // lines, by how they hang together
  const net = live.filter((d) => d.net && !d.done), seen = new Set();
  for (const s of net) {
    if (seen.has(s)) continue; const C = [s]; seen.add(s); for (let i = 0; i < C.length; i++) for (const o of net) if (!seen.has(o) && at(C[i], o).length) { seen.add(o); C.push(o); }
    const knots = []; let X = 0, T = 0; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) for (const q of at(C[i], C[j])) { q.cross ? X++ : T++; knots.push({ ...q, A: C[i].i < C[j].i ? C[i] : C[j], B: C[i].i < C[j].i ? C[j] : C[i] }); }
    const long = [...C].sort((a, b) => b.L - a.L), rails = long.slice(0, 2), rungs = long.slice(2), star = knots.filter((q) => q.cross).some((q) => new Set(knots.filter((k) => k.cross && hypot(k.x - q.x, k.y - q.y) < 0.2).flatMap((k) => [k.A, k.B])).size >= 3);
    const ladder = rungs.length >= 2 && !at(rails[0], rails[1]).some((q) => q.cross) && rungs[0].L < 0.8 * rails[1].L && rungs.every((r) => at(r, rails[0]).length && at(r, rails[1]).length) && !rungs.some((r, i) => rungs.some((q, j) => j > i && at(r, q).length));
    const hub = knots.some((q) => { const near = (d, e) => hypot(d.x - e.x, d.y - e.y) < 0.15; return C.filter((d) => !d.closed && (near(d.p[0], q) || near(d.p[d.p.length - 1], q))).length >= 4; }), rings = C.some((d) => d.closed); /* lines that all start from one point are spokes */
    const kind = ladder ? "vine" : C.length > 1 && !star && !hub && !rings && T > X ? "vine" : "silk"; put(kind, C, { knots, ladder, X, T });
  }
  for (const d of live) if (!d.net && d.type !== "loop" && !d.done) put(d.type, [d]);
  for (const k of kinds) if (out[k]) { out[k].box = box(out[k].parts.flatMap((q) => q.S).flatMap((d) => d.p)); out[k].r = out[k].box.r; out[k].ink = out[k].parts.flatMap((q) => q.S).reduce((t, d) => t + d.L, 0); }
  return { marks: out, dots, D };
}

// A set of lines as points and the threads between them. Where lines meet they share a point.
export function graph(parts, step) {
  const P = [], links = [], find = (x, y, near) => { let k = -1, m = near; P.forEach((q, i) => { const d = hypot(q[0] - x, q[1] - y); if (d < m) { m = d; k = i; } }); if (k < 0) { P.push([x, y]); k = P.length - 1; } return k; };
  for (const { S, knots } of parts) for (const q of knots || []) find(q.x, q.y, 0.09); const joints = P.length;
  for (const { S, knots } of parts) for (const d of S) {
    const on = (knots || []).filter((k) => k.A === d || k.B === d).map((k) => ({ l: k.A === d ? k.a : k.b, n: find(k.x, k.y, 0.12) })), at = (l) => { const f = (l / d.L) * (d.p.length - 1), i = min(d.p.length - 2, Math.floor(f)), u = f - i; return [d.p[i].x + (d.p[i + 1].x - d.p[i].x) * u, d.p[i].y + (d.p[i + 1].y - d.p[i].y) * u]; };
    on.sort((a, b) => a.l - b.l); const stops = on.filter((q, i) => !i || q.n !== on[i - 1].n); if (!stops.length || stops[0].l > step * 0.45) stops.unshift({ l: 0 }); if (stops[stops.length - 1].l < d.L - step * 0.45) stops.push({ l: d.closed ? d.L : d.L, tie: d.closed });
    for (const q of stops) if (q.n === undefined) { P.push(at(q.l)); q.n = P.length - 1; }
    if (d.closed && stops.length > 1) { const a = stops[0].n, b = stops[stops.length - 1].n; if (a !== b && hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) < 0.4 * d.e.r) links.push([a, b]); }
    for (let k = 1; k < stops.length; k++) { const a = stops[k - 1], b = stops[k], n = max(1, Math.round((b.l - a.l) / step)); let last = a.n; for (let j = 1; j <= n; j++) { let c = b.n; if (j < n) { P.push(at(a.l + ((b.l - a.l) * j) / n)); c = P.length - 1; } if (c !== last) links.push([last, c]); last = c; } }
  }
  void joints; return { P, links };
}
