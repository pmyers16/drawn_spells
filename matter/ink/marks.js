// marks.js — which core is it? The heart's strokes are told apart by how they sit together, not by
// matching a picture, so a leaning, shaky or lopsided glyph still reads (SIGIL_SYSTEM §6):
//   a closed line with corners, or empty     force     a ring with a dot in it          lumen
//   two loops, joined or not                 span      a line that loops over itself    silk (a knot)
//   three strokes rising side by side         ember     lines through one point          rime (a star)
//   round waves, one or two                  gale      lines that branch, or a cup      bloom
//   a line that winds                        gravity   on a stem
//   sharp turns, side to side, going down    volt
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
// The same line with the tremble taken out: what it says is read from this, how it was drawn from the line itself.
export function steady(s, w) {
  const n = s.length; if (n < 5) return s; const l = [0]; for (let i = 1; i < n; i++) l.push(l[i - 1] + hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y)); if (l[n - 1] < 4 * w) return s;
  return s.map((q, i) => { const m = min(2 * w, l[i], l[n - 1] - l[i]); if (m <= 0) return q; let x = 0, y = 0, t = 0; const put = (j) => { const a = l[max(0, j - 1)], b = l[min(n - 1, j + 1)], g = Math.exp(-(((l[j] - l[i]) / w) ** 2)) * max(1e-6, b - a); x += s[j].x * g; y += s[j].y * g; t += g; }; put(i); for (let j = i - 1; j >= 0 && l[i] - l[j] <= m; j--) put(j); for (let j = i + 1; j < n && l[j] - l[i] <= m; j++) put(j); return { ...q, x: x / t, y: y / t }; });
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
  const side = (a, b) => { const P = Array.from({ length: 9 }, (_, i) => at(a + ((b - a) * i) / 8)), x = P.reduce((t, q) => t + q[0], 0) / 9, y = P.reduce((t, q) => t + q[1], 0) / 9; let xx = 0, xy = 0; for (const q of P) { xx += (q[0] - x) ** 2; xy += (q[0] - x) * (q[1] - y); } return [xy / max(1e-6, xx), x, y]; }; let round = 0; const peaks = [];
  T.forEach(([i, d], k) => { // carry the two sides on in straight lines: how far above the real tip would they meet? A point: hardly. A wave: well above.
    const l = len[i], p = k ? len[T[k - 1][0]] : 0, n = k < T.length - 1 ? len[T[k + 1][0]] : end, [m, qx, qy] = side(p + (l - p) * 0.3, p + (l - p) * 0.78), [w, rx, ry] = side(l + (n - l) * 0.22, l + (n - l) * 0.7), tall = max(0.01, (abs(v[i][1] - at(p)[1]) + abs(v[i][1] - at(n)[1])) / 2);
    if (abs(m - w) > 1e-3) { const x = (ry - qy + m * qx - w * rx) / (m - w), y = qy + m * (x - qx); round += max(0, min(0.6, ((y - v[i][1]) * d) / tall)); }
    if (d > 0) peaks.push([v[i][0] - (at(0)[0] + at(1e9)[0]) / 2, v[i][1] - (at(p)[1] + at(n)[1]) / 2]);
  });
  return { n: T.length, round: round / T.length, peaks, at: T.map((t) => t[0]) };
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
let KEY = 0; export const WEIGH = 0.05;
const bendAt = (l, i) => { if (i < 2 || i > l.length - 3) return 0; const a = atan2(l[i].y - l[i - 2].y, l[i].x - l[i - 2].x); let d = atan2(l[i + 2].y - l[i].y, l[i + 2].x - l[i].x) - a; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; };
// A line that crosses itself once and goes on: a loop with two free tails.
function knot(p) {
  const n = p.length, X = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), e = box(p); let best = null; for (let i = 1; i < n * 0.62; i++) for (let j = i + 5; j < n; j++) { const a = p[i - 1], b = p[i], c = p[j - 1], d = p[j]; if (X(a, b, c) * X(a, b, d) >= 0 || X(c, d, a) * X(c, d, b) >= 0) continue; const A = abs(areaOf(p.slice(i, j))); if (A > 0.05 * (e.x1 - e.x0) * (e.y1 - e.y0) && (!best || A > best.A)) best = { i, j, A }; }
  if (!best) return false; const t0 = best.i / n, t1 = 1 - best.j / n; // a knot's loop is round. One with corners is a shape somebody closed too far
  const l = even(p.slice(best.i, best.j), 0.2 * box(p.slice(best.i, best.j)).r); let sharp = 0; for (let i = 2; i < l.length - 2; i++) { const t = abs(bendAt(l, i)); if (t > 1.15 && t >= abs(bendAt(l, i - 1)) && t > abs(bendAt(l, i + 1))) sharp++; } if (sharp > 1) return false;
  return min(t0, t1) > 0.012 && t0 + t1 > 0.19 && hypot(p[0].x - p[n - 1].x, p[0].y - p[n - 1].y) > 0.16 * e.r;
}
export function describe(raw, src, page = 0) { // page: lengths are page units, not vessel radii
  const s = steady(raw, page ? 0.012 : min(WEIGH, 0.12 * box(raw).r)), i = KEY++, own = page ? null : even(raw, 0.02), L = length(s), e = box(s); if (page ? e.r < 0.024 || L < 0.05 : e.r < 0.045 || L < 0.09) return [{ i, src, dot: true, e, L, x: e.cx, y: e.cy }]; const p = even(s, page ? 0.018 : 0.035), a = p[0], b = p[p.length - 1], ends = hypot(a.x - b.x, a.y - b.y), o = { i, src, p, L, e, ends, raw: own }, { turn, bent } = turning(s, max(0.05, L / 90));
  const mx = p.reduce((t, q) => t + q.x, 0) / p.length, my = p.reduce((t, q) => t + q.y, 0) / p.length, rad = p.map((q) => hypot(q.x - mx, q.y - my)), turns = turn / (2 * PI);
  if (abs(turns) > 1.3 && abs(turn) > 0.62 * bent && min(...rad) < 0.55 * max(...rad) && ends > 0.25 * e.r) { o.type = "well"; o.turns = turns; o.out = hypot(a.x - mx, a.y - my) < hypot(b.x - mx, b.y - my); return [o]; }
  if (abs(turns) < 1.7 && knot(p)) { o.type = "knot"; return [o]; } const c = closing(p); if (c) return [{ ...loopOf(c.p, i, src), raw: page ? null : closing(own)?.p || c.p }];
  const two = abs(turns) < 0.75 && ends < 0.9 * e.r && eight(p); if (two) return two.map((q, k) => loopOf(q, k ? KEY++ : i, src));
  const w = swings(s); if (w && !(w.n === 1 && w.round > 0.15)) { o.sw = w; w.tips = w.at.map((i) => raw[i]); o.type = falls(p, w) && w.round < 0.4 ? "bolt" : w.round > 0.15 ? "water" : "fire"; } else o.type = "line"; return [o];
}
// Lightning goes down the page and swings from side to side; fire goes along it and swings up and down.
const falls = (p, w) => { const e = box(p), tv = (k) => p.reduce((t, q, i) => t + (i ? abs(q[k] - p[i - 1][k]) : 0), 0), W = e.x1 - e.x0, H = e.y1 - e.y0; return w.n >= 2 && H > 0.8 * W && tv("y") < 2.05 * H && tv("x") > 1.02 * W; };
const loopOf = (q, i, src) => ({ i, src, p: q, L: length(q) + hypot(q[0].x - q[q.length - 1].x, q[0].y - q[q.length - 1].y), e: box(q), ends: 0, type: "loop", closed: true, area: abs(areaOf(q)) });
// Where two strokes meet, and whether they truly cross there or one just ends on the other.
function meet(A, B) {
  const out = [], a = A.p, b = B.p, da = A.L / (a.length - 1), db = B.L / (b.length - 1), over = (S, l) => (S.closed ? 9 : min(l, S.L - l)), slack = (S, O) => (O.L > 1.45 * S.L && !O.closed ? max(0.1, 0.26 * S.L) : min(0.1, 0.085 * S.L)), TOUCH = touch(A, B);
  if (A.e.x0 > B.e.x1 + TOUCH || B.e.x0 > A.e.x1 + TOUCH || A.e.y0 > B.e.y1 + TOUCH || B.e.y0 > A.e.y1 + TOUCH) return out;
  const add = (la, lb, x, y) => { if (out.some((q) => hypot(q.x - x, q.y - y) < TOUCH * 0.9)) return; out.push({ a: la, b: lb, x, y, cross: over(A, la) > slack(A, B) && over(B, lb) > slack(B, A) }); };
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) { const p = a[i - 1], q = a[i], r = b[j - 1], s = b[j], d = (q.x - p.x) * (s.y - r.y) - (q.y - p.y) * (s.x - r.x); if (abs(d) < 1e-12) continue; const u = ((r.x - p.x) * (s.y - r.y) - (r.y - p.y) * (s.x - r.x)) / d, v = ((r.x - p.x) * (q.y - p.y) - (r.y - p.y) * (q.x - p.x)) / d; if (u >= 0 && u <= 1 && v >= 0 && v <= 1) add((i - 1 + u) * da, (j - 1 + v) * db, p.x + (q.x - p.x) * u, p.y + (q.y - p.y) * u); }
  const rest = (S, s, o, flip) => { if (S.closed) return; for (const k of [0, s.length - 1]) { let m = TOUCH, w = -1; o.forEach((q, j) => { const d = hypot(q.x - s[k].x, q.y - s[k].y); if (d < m) { m = d; w = j; } }); if (w >= 0) { const l = k ? S.L : 0; flip ? add(w * da, l, o[w].x, o[w].y) : add(l, w * db, o[w].x, o[w].y); } } }; rest(A, a, b, false); rest(B, b, a, true); return out;
}
// A shape closed in two or three strokes is one shape, if each stroke starts where another stops and none of them is a glyph by itself.
function joined(strokes) {
  const open = strokes.map((s, i) => ({ s, i })).filter(({ s }) => { const d = describe(s, 0); return d.length === 1 && !d[0].dot && !["loop", "well", "knot"].includes(d[0].type); }), used = new Set(), out = strokes.map((s, i) => ({ s, src: [i] })), far = (a, b) => hypot(a.x - b.x, a.y - b.y), last = (s) => s[s.length - 1];
  const go = (path, ids, size) => { const shut = far(path[0], last(path)) < 0.09 + 0.07 * size; if (ids.length > 1 && shut) { const d = describe(path, 0); return d.length === 1 && d[0].type === "loop" && d[0].area > 0.35 * (d[0].e.x1 - d[0].e.x0) * (d[0].e.y1 - d[0].e.y0) ? { path, ids } : null; } if (ids.length > 2) return null;
    for (const { s, i } of open) { if (ids.includes(i) || used.has(i)) continue; for (const q of [s, [...s].reverse()]) if (far(last(path), q[0]) < 0.09 + 0.07 * size) { const r = go([...path, ...q], [...ids, i], max(size, box(s).r)); if (r) return r; } } return null; };
  for (const { s, i } of open) { if (used.has(i)) continue; const r = go(s, [i], box(s).r); if (r) { r.ids.forEach((k) => used.add(k)); out[i] = { s: r.path, src: r.ids }; } }
  return out.filter((o) => o.src.length > 1 || !used.has(o.src[0]));
}
// Two cores made of lines, drawn so close that they touch: a cup on a stem, and beside it a star.
function pull(C, at) {
  const bend = (d) => d.ends / d.L, cups = C.filter((d) => bend(d) < 0.86); if (C.length < 4 || !cups.length) return null; let best = null;
  for (const c of cups) for (const t of C) { if (t === c || bend(t) < 0.9) continue; const m = at(c, t).find((q) => q.cross); if (!m) continue; const la = c.i < t.i ? m.a : m.b, off = abs(la / c.L - 0.5); if (off > 0.3) continue; const rest = C.filter((d) => d !== c && d !== t); if (rest.some((d) => bend(d) < 0.86)) continue;
    const X = []; for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) { const q = at(rest[i], rest[j])[0]; if (q) X.push(q); } if (X.length < (rest.length * (rest.length - 1)) / 2) continue; const x = X.reduce((s, q) => s + q.x, 0) / X.length, y = X.reduce((s, q) => s + q.y, 0) / X.length, r = box(rest.flatMap((d) => d.p)).r; if (X.some((q) => hypot(q.x - x, q.y - y) > 0.45 * r) || hypot(m.x - x, m.y - y) < 0.6 * r) continue; if (!best || off < best.off) best = { off, plant: [c, t], star: rest }; }
  return best;
}
// strokes: the heart's strokes, in vessel radii. Gives a list of { core, r, src, S }.
export function sort(strokes) {
  KEY = 0; const whole = joined(strokes), D = whole.flatMap((o, i) => describe(o.s, i)), speck = (d) => d.dot || (d.e.r < 0.12 && D.some((l) => l.type === "loop" && l !== d && d.e.r < 0.24 * l.e.r && d.p.every((q) => inside(l.p, q.x, q.y)) && hypot(d.e.cx - l.e.cx, d.e.cy - l.e.cy) < 0.6 * l.e.r)), pips = D.filter(speck), dots = pips.map((d) => (d.dot ? d : { ...d, x: d.e.cx, y: d.e.cy })), live = D.filter((d) => !pips.includes(d)), J = new Map(), key = (a, b) => `${min(a.i, b.i)}-${max(a.i, b.i)}`, at = (a, b) => J.get(key(a, b)) || [];
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const m = meet(live[i], live[j]); if (m.length) J.set(key(live[i], live[j]), m); }
  const out = [], done = new Set(), put = (core, S, extra = []) => { S.forEach((d) => done.add(d)); const b = box(S.flatMap((d) => d.p)); out.push({ core, S, r: b.r, x: b.cx, y: b.cy, src: [...new Set([...S, ...extra].flatMap((d) => whole[d.src].src))] }); }, gap = (a, b) => { let m = 9; for (const p of a.p) for (const q of b.p) m = min(m, hypot(p.x - q.x, p.y - q.y)); return m; };
  // a short line from one loop to another ties them, however it wavers and even if it stops a little short. A nearly straight one that crosses another line is an arm of a star
  const end = (q, l) => min(...l.p.map((r) => hypot(q.x - r.x, q.y - r.y))), rings = live.filter((d) => d.type === "loop");
  for (const d of live) if (["bolt", "fire", "water"].includes(d.type)) { const a = d.p[0], b = d.p[d.p.length - 1], tie = d.ends > 0.6 * d.L && rings.some((l) => rings.some((o) => o !== l && end(a, l) < 0.16 && end(b, o) < 0.3 && max(l.area, o.area) < 3.4 * min(l.area, o.area) && d.L < 2.5 * (l.e.r + o.e.r))), arm = d.ends > 0.88 * d.L && live.some((o) => o !== d && !o.closed && o.ends > 0.88 * o.L && at(d, o).some((q) => q.cross)); if (tie || arm) d.type = "line"; }
  // tongues of flame: three strokes or more that rise side by side, near enough the same way, and never cross
  { const T = live.filter((d) => !d.closed && !["well", "knot"].includes(d.type) && d.ends > 0.72 * d.L && d.L > 0.14).map((d) => { const a = d.p[0], b = d.p[d.p.length - 1], s = b.y < a.y ? -1 : 1; return { d, x: (s * (b.x - a.x)) / d.ends, y: (s * (b.y - a.y)) / d.ends, m: d.e, l: d.ends }; }).filter((t) => t.y > 0.5); for (const t of T) { if (done.has(t.d)) continue; const g = [t]; for (let i = 0; i < g.length; i++) for (const o of T) if (!g.includes(o) && !done.has(o.d)) { const q = g[i], along = abs((o.m.cx - q.m.cx) * q.x + (o.m.cy - q.m.cy) * q.y), side = abs((o.m.cx - q.m.cx) * q.y - (o.m.cy - q.m.cy) * q.x); if (o.x * q.x + o.y * q.y > 0.82 && along < 0.62 * max(o.l, q.l) && side < 0.95 * max(o.l, q.l) && min(o.l, q.l) > 0.17 * max(o.l, q.l) && !at(o.d, q.d).some((c) => c.cross) && !live.some((c) => c !== o.d && c !== q.d && !g.some((r) => r.d === c) && !T.some((r) => r.d === c) && at(c, o.d).some((k) => k.cross))) g.push(o); } if (g.length > 2) put("ember", g.map((o) => o.d)); } }
  for (const d of live) { if (done.has(d)) continue; if (d.type === "well") put("gravity", [d]); if (d.type === "knot") put("silk", [d]); if (d.type === "fire") put("volt", [d]); /* a loose Lightning */ if (d.type === "bolt") put("volt", [d]); } const waves = live.filter((d) => d.type === "water" && !done.has(d)); if (waves.length) put("gale", waves);
  // loops: with a dot, in pairs, or alone
  const loops = live.filter((d) => d.type === "loop").sort((a, b) => b.area - a.area), pip = (l) => dots.filter((q) => inside(l.p, q.x, q.y)); let bare = []; for (const l of loops) { if (done.has(l)) continue; const small = loops.find((o) => o !== l && !done.has(o) && o.area < 0.22 * l.area && inside(l.p, o.e.cx, o.e.cy)), p = pip(l); if (p.length) put("lumen", [l], p); else if (small) put("lumen", [l, small]); else bare.push(l); }
  if (bare.length > 1) { bare.sort((a, b) => b.area - a.area); let pair = null, m = 3.4; for (let i = 0; i < bare.length; i++) for (let j = i + 1; j < bare.length; j++) { const q = bare[i].area / bare[j].area; if (q < m) { m = q; pair = [bare[i], bare[j]]; } } if (pair) { const ties = live.filter((d) => d.type === "line" && !done.has(d) && pair.every((l) => gap(d, l) < 0.2)); put("span", [...pair, ...ties]); bare = bare.filter((l) => !pair.includes(l)); } } for (const l of bare) put("force", [l]);
  // lines: branching, or through one point
  const net = live.filter((d) => d.type === "line" && !done.has(d)), seen = new Set(), loose = []; for (const s of net) { if (seen.has(s)) continue; const C = [s]; seen.add(s); for (let i = 0; i < C.length; i++) for (const o of net) if (!seen.has(o) && (at(C[i], o).length || gap(C[i], o) < 0.13)) { seen.add(o); C.push(o); } (C.length > 1 ? 0 : loose).push?.(s); if (C.length < 2) continue; const two = pull(C, at); if (two) { put("bloom", two.plant); put("rime", two.star); continue; }
    const bend = (d) => d.ends / d.L, cup = C.filter((d) => bend(d) < 0.86), knots = []; for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) for (const q of at(C[i], C[j])) knots.push(q); const X = knots.filter((q) => q.cross).length, T = knots.length - X, size = box(C.flatMap((d) => d.p)).r, near = (q, d) => d.p.some((o) => hypot(o.x - q.x, o.y - q.y) < max(0.13, 0.32 * size)), hub = Math.max(0, ...knots.map((q) => C.filter((d) => near(q, d)).length)), rays = Math.max(0, ...knots.map((q) => C.filter((d) => [d.p[0], d.p[d.p.length - 1]].some((o) => hypot(o.x - q.x, o.y - q.y) < max(0.16, 0.34 * size))).length));
    const star = !cup.length && ((X && hub >= 3) || rays >= 4 || (C.length === 2 && X)), weave = X >= 4 && hub < 3; put(weave ? "silk" : star ? "rime" : "bloom", C); }
  return Object.assign(out, { loose: loose.length });
}
