// reader.js — any drawing in, a reading out.
//
// There is no list of glyphs here and nothing is matched against a template. The reader only
// measures shape, and each measurement is one of the eight laws in docs/LIVING_INK.md:
//
//   line   a line carries            → flows      point  a point throws         → tips, thrust
//   turn   a turn whirls             → curls      close  a closed line holds    → loops, height
//   cross  a crossing binds          → knots      dot    a dot gathers          → dots
//   wave   a wavering line rocks     → waves      again  a mark repeated changes
//                                                        things as it changed   → rhymes, beats
//
// Input: strokes [[{x, y, p, t}]], pad units, y up. Output is in sigil radii (centre 0,0; reach 1).
// Pure module: no DOM, same answer every time.

export const N = 96, SPAN = 1.25;                 // the raster the closed-line law works on
export const cellOf = (v) => Math.floor(((v + SPAN) / (2 * SPAN)) * N);
export const posOf = (i) => ((i + 0.5) / N) * 2 * SPAN - SPAN;
const TAU = Math.PI * 2;
const hyp = Math.hypot, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smoothstep = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

export const TUNE = {
  touch: 0.055,          // closer than this counts as touching
  dot: 0.075,            // a stroke smaller than this is a dot
  corner: 0.62,          // radians of sudden turn that make a corner
  whirl: 1.25 * Math.PI, // a run of turning longer than this whirls
  rhyme: 0.15,           // how alike two marks must be (mean distance, in mark sizes)
  still: 0.1,            // thrust below this doesn't move the spell
};

// --------------------------------------------------------------------------- strokes
function resample(st, ds) {
  const out = [{ ...st[0] }]; let carry = 0;
  for (let i = 1; i < st.length; i++) {
    const a = st[i - 1], b = st[i], d = hyp(b.x - a.x, b.y - a.y); if (d === 0) continue;
    let s = ds - carry;
    while (s <= d) { const u = s / d; out.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, p: a.p + (b.p - a.p) * u, t: a.t + (b.t - a.t) * u }); s += ds; }
    carry = d - (s - ds);
  }
  const e = st[st.length - 1], l = out[out.length - 1];
  if (hyp(e.x - l.x, e.y - l.y) > ds * 0.4 || out.length < 2) out.push({ ...e });
  return out;
}
function smooth(pts, w, closed) {
  const n = pts.length, m = closed ? n - 1 : n;
  const r = pts.map((q, i) => {
    let x = 0, y = 0, c = 0; const k = closed ? w : Math.min(w, i, n - 1 - i);
    for (let j = -k; j <= k; j++) { const o = pts[closed ? (((i + j) % m) + m) % m : i + j]; x += o.x; y += o.y; c++; }
    return { ...q, x: x / c, y: y / c };
  });
  if (closed) r[n - 1] = { ...r[n - 1], x: r[0].x, y: r[0].y };
  return r;
}
const lengthOf = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += hyp(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); return L; };

function prepare(raw, opts) {
  const ok = raw.filter((s) => s && s.length).map((s) => (s.length === 1 ? [s[0], { ...s[0], x: s[0].x + 1e-3 }] : s));
  if (!ok.length) return null;
  let W = 0, cx = 0, cy = 0;
  for (const s of ok) for (let i = 1; i < s.length; i++) { const w = hyp(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y) + 1e-6; W += w; cx += w * (s[i].x + s[i - 1].x) / 2; cy += w * (s[i].y + s[i - 1].y) / 2; }
  cx /= W; cy /= W;
  let R = 0; for (const s of ok) for (const q of s) R = Math.max(R, hyp(q.x - cx, q.y - cy));
  R = Math.max(R, 0.12);
  if (opts.radius) { R = opts.radius; cx = cy = 0; }
  let ms = 0, press = 0, np = 0, shake = 0, ns = 0;
  const strokes = ok.map((s, index) => {
    const norm = s.map((q) => ({ x: (q.x - cx) / R, y: (q.y - cy) / R, p: q.p ?? 0.5, t: q.t ?? 0 }));
    ms += Math.max(0, norm[norm.length - 1].t - norm[0].t);
    for (const q of norm) { press += q.p; np++; }
    const L0 = lengthOf(norm);
    const xs = norm.map((q) => q.x), ys = norm.map((q) => q.y);
    const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (size < TUNE.dot) return { index, dot: true, x: xs.reduce((a, b) => a + b) / xs.length, y: ys.reduce((a, b) => a + b) / ys.length, p: norm[0].p, pts: norm, len: L0 };
    const ds = clamp(L0 / 60, 0.008, 0.025);
    let pts = resample(norm, ds);
    const a = pts[0], b = pts[pts.length - 1];
    const closed = L0 > 0.2 && hyp(a.x - b.x, a.y - b.y) < Math.min(TUNE.touch * 1.3, L0 * 0.12);
    if (closed) pts.push({ ...a, t: b.t, p: b.p });
    const calm = smooth(pts, 4, closed);
    pts.forEach((q, i) => { shake += hyp(q.x - calm[i].x, q.y - calm[i].y) ** 2; ns++; });
    pts = smooth(pts, 1, closed);
    return { index, pts, closed, len: lengthOf(pts), ds, width: norm.reduce((m, q) => m + q.p, 0) / norm.length };
  });
  return { strokes, cx, cy, R, speed: (W / Math.max(ms, 60)) * 1000, press: press / np, shake: ns ? Math.sqrt(shake / ns) : 0 };
}

// --------------------------------------------------------------------------- turning
// Θ(s): the heading, unwrapped. Its long runs in one direction are whirls; its back-and-forth
// is wavering. One measurement gives both laws.
function runsOf(pts, threshold = 0.5) {
  const th = [0]; let prev = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  for (let i = 1; i < pts.length - 1; i++) { const a = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x); th.push(th[i - 1] + wrap(a - prev)); prev = a; }
  const runs = []; let from = 0, ext = 0, sgn = 0;
  for (let i = 1; i < th.length; i++) {
    if (sgn === 0) { if (Math.abs(th[i] - th[from]) > threshold) { sgn = Math.sign(th[i] - th[from]); ext = i; } continue; }
    if ((th[i] - th[ext]) * sgn > 0) ext = i;
    else if ((th[ext] - th[i]) * sgn > threshold) { runs.push({ from, to: ext, turn: th[ext] - th[from] }); from = ext; ext = i; sgn = -sgn; }
  }
  if (sgn) runs.push({ from, to: th.length - 1, turn: th[ext] - th[from] });
  return runs;
}
function turning(st) {
  let pts = smooth(st.pts, 3, st.closed), runs = runsOf(pts);
  if (st.closed && runs.length > 2 && runs[0].turn * runs[runs.length - 1].turn > 0) { // start a closed line where its bend changes
    const k = runs[0].to; pts = [...pts.slice(k, -1), ...pts.slice(0, k + 1)]; runs = runsOf(pts);
  }
  const curls = [];
  for (const r of runs) {
    if (Math.abs(r.turn) < TUNE.whirl) continue;
    // the eye of the whirl: the middle of its tightest full turn
    const run = pts.slice(r.from, r.to + 2); let best = null;
    const half = (a) => { let x = 0, y = 0; for (const q of a) { x += q.x; y += q.y; } x /= a.length; y /= a.length; let d = 0; for (const q of a) d += hyp(q.x - x, q.y - y); return { x, y, d: d / a.length }; };
    const turns = Math.abs(r.turn) / TAU, L = lengthOf(run);
    for (const end of [0, 1]) { // arc length of the innermost turn is shortest at one of the ends
      let acc = 0, seg = [], h = null; const seq = end ? [...run].reverse() : run;
      for (const q of seq) { if (seg.length) { const a = Math.atan2(q.y - seg[seg.length - 1].y, q.x - seg[seg.length - 1].x); if (h !== null) acc += Math.abs(wrap(a - h)); h = a; } seg.push(q); if (acc > TAU * 0.97) break; }
      const c = half(seg); if (!best || c.d < best.d) best = c;
    }
    let reach = 0; for (const q of run) reach = Math.max(reach, hyp(q.x - best.x, q.y - best.y));
    const r0 = hyp(run[0].x - best.x, run[0].y - best.y), r1 = hyp(run[run.length - 1].x - best.x, run[run.length - 1].y - best.y);
    curls.push({ x: best.x, y: best.y, r: clamp(reach, 0.08, 1.2), turns: Math.sign(r.turn) * turns,
      spin: Math.sign(r.turn) * clamp(turns - 0.72, 0.22, 3), grow: turns > 1.25 ? clamp((r1 - r0) / reach, -1, 1) : 0, stroke: st.index, L });
  }
  const waves = [], mid = runs.filter((r) => Math.abs(r.turn) > 0.45 && Math.abs(r.turn) < TUNE.whirl);
  if (!st.closed && mid.length >= 4 && mid.length >= runs.length * 0.7) {
    const a = pts[0], b = pts[pts.length - 1], L = hyp(b.x - a.x, b.y - a.y);
    if (L > 0.35 * st.len * 0.8) {
      const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L; let amp = 0; for (const q of pts) amp = Math.max(amp, Math.abs((q.x - a.x) * -uy + (q.y - a.y) * ux));
      waves.push({ x: a.x, y: a.y, ux, uy, len: L, amp, k: (Math.PI * mid.length) / L, crests: mid.length, stroke: st.index });
    }
  }
  return { curls, waves, runs };
}

// --------------------------------------------------------------------------- corners
function cornersOf(st) {
  const { pts, closed } = st, n = pts.length, m = closed ? n - 1 : n, at = (i) => pts[closed ? ((i % m) + m) % m : clamp(i, 0, n - 1)];
  const turnAt = (i, k) => { const a = at(i - k), o = at(i), b = at(i + k); return Math.abs(wrap(Math.atan2(b.y - o.y, b.x - o.x) - Math.atan2(o.y - a.y, o.x - a.x))); };
  const val = [];
  for (let i = 0; i < m; i++) {
    if (!closed && (i < 3 || i > n - 4)) { val.push(0); continue; }
    const t2 = turnAt(i, 2), t4 = turnAt(i, 4), t8 = turnAt(i, 8);
    const sudden = Math.max(t4 / (t8 + 0.15), 0.92 * (t2 / (t4 + 0.12))); // an arc gives about ½, a corner about 1
    val.push(t4 > TUNE.corner && sudden > 0.68 ? t4 : 0);
  }
  const out = [];
  for (let i = 0; i < m; i++) {
    if (!val[i]) continue; let top = true;
    for (let j = -4; j <= 4 && top; j++) { const v = val[closed ? (i + j + m) % m : i + j] || 0; if (j && (v > val[i] || (v === val[i] && j < 0))) top = false; }
    if (top) out.push({ i, turn: val[i] });
  }
  return out;
}

// --------------------------------------------------------------------------- closed lines
function rasterise(strokes, extra = []) {
  const g = new Uint8Array(N * N);
  const seg = (a, b) => { const k = Math.max(1, Math.ceil(hyp(b.x - a.x, b.y - a.y) / 0.008)); for (let i = 0; i <= k; i++) { const x = cellOf(a.x + ((b.x - a.x) * i) / k), y = cellOf(a.y + ((b.y - a.y) * i) / k); if (x >= 0 && y >= 0 && x < N && y < N) g[y * N + x] = 1; } };
  for (const s of strokes) if (!s.dot) for (let i = 1; i < s.pts.length; i++) seg(s.pts[i - 1], s.pts[i]);
  for (const [a, b] of extra) seg(a, b);
  return g;
}
function regionsOf(ink) { // 0 = open world, -1 = ink, 1.. = enclosed
  const reg = new Int16Array(N * N).fill(-2); for (let i = 0; i < N * N; i++) if (ink[i]) reg[i] = -1;
  const fill = (s, id) => { const q = [s]; reg[s] = id; let c = 0; while (q.length) { const i = q.pop(); c++; const x = i % N, y = (i / N) | 0; if (x > 0 && reg[i - 1] === -2) { reg[i - 1] = id; q.push(i - 1); } if (x < N - 1 && reg[i + 1] === -2) { reg[i + 1] = id; q.push(i + 1); } if (y > 0 && reg[i - N] === -2) { reg[i - N] = id; q.push(i - N); } if (y < N - 1 && reg[i + N] === -2) { reg[i + N] = id; q.push(i + N); } } return c; };
  if (reg[0] === -2) fill(0, 0);
  for (const e of [N - 1, N * N - N, N * N - 1]) if (reg[e] === -2) fill(e, 0);
  const cells = [0]; let id = 1;
  for (let i = 0; i < N * N; i++) if (reg[i] === -2) { const c = fill(i, id); if (c < 9) { for (let j = 0; j < N * N; j++) if (reg[j] === id) reg[j] = -1; } else { cells.push(c); id++; } }
  return { reg, cells };
}
function closedLines(strokes) {
  const live = strokes.filter((s) => !s.dot), ends = [];
  const nearInk = (e, s, i) => live.some((o) => o.pts.some((q, j) => (o !== s || Math.abs(j - i) * s.ds > 0.12) && hyp(q.x - e.x, q.y - e.y) < TUNE.touch * 0.7));
  for (const s of live) if (!s.closed) { ends.push({ ...s.pts[0], s, i: 0 }); ends.push({ ...s.pts[s.pts.length - 1], s, i: s.pts.length - 1 }); }
  const base = rasterise(live), bridges = [];
  // Hairline gaps are the hand's, not the caster's: every near miss is joined.
  for (const e of ends) { let best = null; for (const o of live) o.pts.forEach((q, j) => { if (o === e.s && Math.abs(j - e.i) * o.ds < 0.14) return; const d = hyp(q.x - e.x, q.y - e.y); if (d < 0.09 && (!best || d < best.d)) best = { d, q }; }); if (best) { bridges.push([e, best.q]); e.joined = best.d < 0.06 || nearInk(e, e.s, e.i); } }
  const first = regionsOf(rasterise(live, bridges));
  // A wide gap is an opening. Try each pair of loose ends; keep a pair only if it closes something new.
  const loose = ends.filter((e) => !e.joined), pairs = [], doors = [];
  for (let i = 0; i < loose.length; i++) for (let j = i + 1; j < loose.length; j++) { const d = hyp(loose[i].x - loose[j].x, loose[i].y - loose[j].y); if (d > 0.05 && d < 1.3) pairs.push([d, loose[i], loose[j]]); }
  pairs.sort((a, b) => a[0] - b[0]);
  let cur = first; const used = new Set();
  for (const [d, a, b] of pairs.slice(0, 24)) {
    if (used.has(a) || used.has(b)) continue;
    let hit = false; for (let u = 0.12; u <= 0.88 && !hit; u += 0.02) { const x = cellOf(a.x + (b.x - a.x) * u), y = cellOf(a.y + (b.y - a.y) * u); if (hyp(a.x + (b.x - a.x) * u - a.x, a.y + (b.y - a.y) * u - a.y) > 0.05 && (1 - u) * d > 0.05 && base[y * N + x]) hit = true; }
    if (hit) continue;
    const next = regionsOf(rasterise(live, [...bridges, [a, b]]));
    if (next.cells.length <= cur.cells.length) continue;
    // which region is new: the one lying beside the bridge
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
    const idAt = (k) => next.reg[cellOf(clamp(my + ny * k, -1.24, 1.24)) * N + cellOf(clamp(mx + nx * k, -1.24, 1.24))];
    let id = 0, side = 0; for (const k of [0.05, -0.05, 0.09, -0.09]) { const v = idAt(k); if (v > 0 && idAt(-k) !== v) { id = v; side = Math.sign(k); break; } }
    if (!id) continue;
    const area = next.cells[id] * (2 * SPAN / N) ** 2, closure = 1 - d / (3.7 * Math.sqrt(area) + 1e-6), hold = smoothstep(0.7, 0.97, closure);
    if (hold < 0.12) continue;
    used.add(a); used.add(b); bridges.push([a, b]); cur = next;
    doors.push({ x: mx, y: my, dx: -nx * side, dy: -ny * side, gap: d, hold });
  }
  const { reg, cells } = cur, loops = [];
  for (let id = 1; id < cells.length; id++) loops.push({ id, area: cells[id] * (2 * SPAN / N) ** 2, x: 0, y: 0, n: 0, hold: 1, doors: [] });
  for (let i = 0; i < N * N; i++) if (reg[i] > 0) { const l = loops[reg[i] - 1]; l.x += posOf(i % N); l.y += posOf((i / N) | 0); l.n++; }
  for (const l of loops) { l.x /= l.n; l.y /= l.n; }
  for (const d of doors) for (const k of [0.05, 0.09]) { const v = reg[cellOf(clamp(d.y - d.dy * k, -1.24, 1.24)) * N + cellOf(clamp(d.x - d.dx * k, -1.24, 1.24))]; if (v > 0) { d.region = v; loops[v - 1].hold = Math.min(loops[v - 1].hold, d.hold); loops[v - 1].doors.push(d); break; } }
  // Depth: how many lines you cross to get out.
  const depth = new Int16Array(N * N).fill(99), dq = [0]; depth[0] = 0;
  while (dq.length) { const i = dq.shift(), x = i % N, y = (i / N) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b; if (u < 0 || v < 0 || u >= N || v >= N) continue; const j = v * N + u, c = depth[i] + (reg[j] === -1 && reg[i] !== -1 ? 1 : 0); if (c < depth[j]) { depth[j] = c; reg[j] === -1 && reg[i] !== -1 ? dq.push(j) : dq.unshift(j); } } }
  for (const l of loops) { let d = 99; for (let i = 0; i < N * N; i++) if (reg[i] === l.id && depth[i] < d) d = depth[i]; l.depth = d; }
  // Height: the closed line swells into a body. ∇²u = −4 with u = 0 on the outline; √u of a circle is a hemisphere.
  const u = new Float32Array(N * N), H = new Float32Array(N * N), fix = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (reg[i] === 0 || x === 0 || y === 0 || x === N - 1 || y === N - 1) fix[i] = 1; else if (reg[i] === -1 && (reg[i - 1] === 0 || reg[i + 1] === 0 || reg[i - N] === 0 || reg[i + N] === 0)) fix[i] = 1; }
  if (loops.length) {
    const h2 = (2 * SPAN / N) ** 2;
    for (let k = 0; k < 170; k++) for (let c = 0; c < 2; c++) for (let y = 1; y < N - 1; y++) for (let x = 1 + ((y + c) & 1); x < N - 1; x += 2) { const i = y * N + x; if (!fix[i]) u[i] += 1.9 * ((u[i - 1] + u[i + 1] + u[i - N] + u[i + N] + 4 * h2) / 4 - u[i]); }
    for (let i = 0; i < N * N; i++) if (!fix[i]) { const l = reg[i] > 0 ? loops[reg[i] - 1] : null; H[i] = 0.85 * Math.sqrt(Math.max(0, u[i])) * (l ? 0.35 + 0.65 * l.hold : 0.8); }
  }
  return { reg, H, depth, loops, doors, ends };
}

// --------------------------------------------------------------------------- points
function pointsOf(strokes, field) {
  const live = strokes.filter((s) => !s.dot), nodes = [];
  const arm = (s, i, way, k = 6) => { const n = s.pts.length, m = s.closed ? n - 1 : n, j = s.closed ? (((i + way * k) % m) + m) % m : clamp(i + way * k, 0, n - 1), a = s.pts[j], o = s.pts[i]; const d = hyp(a.x - o.x, a.y - o.y) || 1; return [(a.x - o.x) / d, (a.y - o.y) / d]; };
  for (const s of live) {
    const cs = s.corners, n = s.pts.length, m = s.closed ? n - 1 : n;
    cs.forEach((c, k) => { // how long are the two sides that meet here?
      const prev = k ? cs[k - 1].i : s.closed ? cs[cs.length - 1].i - m : 0, next = k < cs.length - 1 ? cs[k + 1].i : s.closed ? cs[0].i + m : n - 1;
      const L = cs.length === 1 && s.closed ? s.len / 2 : (Math.min(c.i - prev, next - c.i)) * s.ds;
      nodes.push({ x: s.pts[c.i].x, y: s.pts[c.i].y, arms: [arm(s, c.i, -1), arm(s, c.i, 1)], L, s });
    });
    if (!s.closed) for (const [i, way, w] of [[0, 1, 0.5], [n - 1, -1, 1]]) nodes.push({ x: s.pts[i].x, y: s.pts[i].y, arms: [arm(s, i, way)], L: s.len, s, end: w, i });
  }
  // an end that touches the middle of another line meets both of its sides
  for (const e of nodes.filter((q) => q.end)) for (const o of live) { if (o === e.s) continue; let b = null; o.pts.forEach((q, j) => { const d = hyp(q.x - e.x, q.y - e.y); if (d < TUNE.touch && (!b || d < b.d)) b = { d, j }; }); if (b && (o.closed || (b.j > 5 && b.j < o.pts.length - 6)) && !o.corners.some((c) => Math.abs(c.i - b.j) < 5)) e.arms.push(arm(o, b.j, -1), arm(o, b.j, 1)); }
  const used = new Set(), tips = [];
  nodes.forEach((a, i) => {
    if (used.has(i)) return; const grp = [a]; used.add(i);
    nodes.forEach((b, j) => { if (!used.has(j) && hyp(a.x - b.x, a.y - b.y) < TUNE.touch) { used.add(j); grp.push(b); } });
    const arms = grp.flatMap((g) => g.arms), ang = arms.map((v) => Math.atan2(v[1], v[0])).sort((p, q) => p - q);
    let gap = 0, mid = 0; ang.forEach((v, k) => { const w = k + 1 < ang.length ? ang[k + 1] : ang[0] + TAU; if (w - v > gap) { gap = w - v; mid = (v + w) / 2; } });
    if (gap <= Math.PI * 1.04) return;
    const dx = Math.cos(mid), dy = Math.sin(mid), sharp = ((gap - Math.PI) / Math.PI) ** 2;
    const x = grp.reduce((m, g) => m + g.x, 0) / grp.length, y = grp.reduce((m, g) => m + g.y, 0) / grp.length;
    const L = Math.max(...grp.map((g) => g.L)), lone = arms.length === 1;
    if (!lone && field) { // a notch bites into the shape: its open side is deeper in than its narrow side
      const at = (k) => field.depth[cellOf(clamp(y + dy * k, -1.24, 1.24)) * N + cellOf(clamp(x + dx * k, -1.24, 1.24))];
      if (Math.min(at(0.07), at(0.1)) > Math.min(at(-0.07), at(-0.1))) return;
    }
    const s = lone ? 0.15 * a.end * clamp(L / 0.6, 0.1, 1) : sharp * Math.min(2, 1 + 0.5 * (arms.length - 2)) * clamp(L / 0.35, 0.1, 1);
    if (s > 0.012) tips.push({ x, y, dx, dy, s, lone, angle: (TAU - gap) * 180 / Math.PI });
  });
  return tips;
}

// --------------------------------------------------------------------------- crossings
function crossingsOf(strokes) {
  const live = strokes.filter((s) => !s.dot), C = 0.06, map = new Map(), segs = [], raw = [];
  for (const s of live) for (let i = 1; i < s.pts.length; i++) segs.push({ s, i, a: s.pts[i - 1], b: s.pts[i] });
  segs.forEach((g, k) => { const key = Math.floor((g.a.x + 4) / C) * 1000 + Math.floor((g.a.y + 4) / C); (map.get(key) || map.set(key, []).get(key)).push(k); });
  const nearEnd = (g) => !g.s.closed && Math.min(g.i, g.s.pts.length - g.i) * g.s.ds < 0.045;
  segs.forEach((g, k) => {
    const gx = Math.floor((g.a.x + 4) / C), gy = Math.floor((g.a.y + 4) / C);
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of map.get((gx + u) * 1000 + gy + v) || []) {
      if (j <= k) continue; const h = segs[j];
      if (h.s === g.s) { const d = Math.abs(h.i - g.i), n = g.s.pts.length; if (d < 6 || (g.s.closed && d > n - 7)) continue; }
      const r1 = g.b.x - g.a.x, r2 = g.b.y - g.a.y, q1 = h.b.x - h.a.x, q2 = h.b.y - h.a.y, den = r1 * q2 - r2 * q1; if (Math.abs(den) < 1e-9) continue;
      const t = ((h.a.x - g.a.x) * q2 - (h.a.y - g.a.y) * q1) / den, w = ((h.a.x - g.a.x) * r2 - (h.a.y - g.a.y) * r1) / den;
      if (t < 0 || t > 1 || w < 0 || w > 1 || nearEnd(g) || nearEnd(h)) continue;
      raw.push({ x: g.a.x + r1 * t, y: g.a.y + r2 * t });
    }
  });
  const knots = []; for (const q of raw) { const k = knots.find((o) => hyp(o.x - q.x, o.y - q.y) < 0.06); if (k) k.n++; else knots.push({ ...q, n: 1 }); }
  return knots;
}

// --------------------------------------------------------------------------- marks that rhyme
function marksOf(strokes) {
  const live = strokes.filter((s) => !s.dot), par = live.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { if (find(i) === find(j)) continue; let hit = false; for (let a = 0; a < live[i].pts.length && !hit; a += 2) for (const q of live[j].pts) if (hyp(live[i].pts[a].x - q.x, live[i].pts[a].y - q.y) < TUNE.touch) { hit = true; break; } if (hit) par[find(j)] = find(i); }
  const groups = new Map(); live.forEach((s, i) => { const r = find(i); (groups.get(r) || groups.set(r, []).get(r)).push(s); });
  return [...groups.values()].map((ss) => {
    const K = 44, L = ss.reduce((m, s) => m + s.len, 0), pts = [];
    for (const s of ss) { const n = Math.max(3, Math.round((K * s.len) / L)); for (let i = 0; i < n; i++) { const q = s.pts[Math.round((i * (s.pts.length - 1)) / (n - (s.closed ? 0 : 1)))]; pts.push([q.x, q.y]); } }
    let x = 0, y = 0; for (const q of pts) { x += q[0]; y += q[1]; } x /= pts.length; y /= pts.length;
    let xx = 0, yy = 0, xy = 0; for (const q of pts) { xx += (q[0] - x) ** 2; yy += (q[1] - y) ** 2; xy += (q[0] - x) * (q[1] - y); }
    const size = Math.sqrt((xx + yy) / pts.length), tr = xx + yy, det = xx * yy - xy * xy, l2 = tr / 2 - Math.sqrt(Math.max(0, (tr * tr) / 4 - det));
    return { strokes: ss.map((s) => s.index), order: Math.min(...ss.map((s) => s.index)), x, y, size, len: L, plain: Math.sqrt(l2 / tr) < 0.09, dir: 0.5 * Math.atan2(2 * xy, xx - yy), unit: pts.map((q) => [(q[0] - x) / size, (q[1] - y) / size]) };
  }).sort((a, b) => a.order - b.order);
}
function matchMarks(a, b) {
  const err = (rot, mir) => {
    const c = Math.cos(rot), s = Math.sin(rot), P = a.unit.map(([x, y]) => { const u = mir ? -x : x; return [c * u - s * y, s * u + c * y]; }), back = new Float32Array(b.unit.length).fill(9); let e = 0;
    for (const p of P) { let m = 9; for (let j = 0; j < b.unit.length; j++) { const d = hyp(p[0] - b.unit[j][0], p[1] - b.unit[j][1]); if (d < m) m = d; if (d < back[j]) back[j] = d; } e += m; }
    let f = 0; for (const v of back) f += v; return Math.max(e / P.length, f / back.length);
  };
  let best = null;
  for (const mir of [false, true]) for (let k = 0; k < 40; k++) {
    const rot = (k > 20 ? k - 40 : k) * (TAU / 40), e = err(rot, mir) , cost = e + (mir ? 0.025 : 0) + 0.012 * Math.abs(rot) / Math.PI; // the plainest account of a likeness wins
    if (!best || cost < best.cost) best = { cost, e, rot, mir };
  }
  for (const d of [0.08, 0.04, 0.02]) for (const g of [-d, d]) { const e = err(best.rot + g, best.mir); if (e < best.e - 0.002) best = { ...best, e, rot: best.rot + g }; }
  return best;
}
function rhymesOf(marks) {
  const out = [], rich = marks.filter((m) => !m.plain).slice(0, 14);
  rich.forEach((b, j) => { for (let i = j - 1; i >= 0; i--) { const a = rich[i], m = matchMarks(a, b); if (m.e > TUNE.rhyme) continue; const s = b.size / a.size; if (s > 6 || s < 1 / 6) continue; out.push({ a, b, s, rot: Math.abs(m.rot) < 0.1 ? 0 : m.rot, mirror: m.mir, dx: b.x - a.x, dy: b.y - a.y, w: 1 - m.e / (TUNE.rhyme * 1.6) }); break; } });
  let beats = 1; const plain = marks.filter((m) => m.plain);
  for (const a of plain) { const like = plain.filter((b) => Math.abs(b.len / a.len - 1) < 0.3 && Math.abs(Math.sin(b.dir - a.dir)) < 0.22); if (like.length >= 3) beats = Math.max(beats, Math.min(8, like.length)); }
  return { rhymes: out, beats };
}
export function applyRhyme(r, x, y) { const u = (r.mirror ? -1 : 1) * (x - r.a.x), v = y - r.a.y, c = Math.cos(r.rot), s = Math.sin(r.rot); return [r.b.x + r.s * (c * u - s * v), r.b.y + r.s * (s * u + c * v)]; }

// --------------------------------------------------------------------------- the reading
export function read(raw, opts = {}) {
  const pre = prepare(raw, opts); if (!pre) return null;
  const { strokes } = pre, live = strokes.filter((s) => !s.dot);
  for (const s of live) s.corners = cornersOf(s);
  const field = closedLines(strokes), tips = pointsOf(strokes, field), knots = crossingsOf(strokes), marks = marksOf(strokes), { rhymes, beats } = rhymesOf(marks);
  const curls = [], waves = [];
  for (const s of live) { const t = turning(s); curls.push(...t.curls); waves.push(...t.waves); }
  const dots = strokes.filter((s) => s.dot).map((s) => ({ x: s.x, y: s.y, w: 0.6 + 0.8 * s.p, stroke: s.index }));

  // A line that grows out of a closed shape or a dot runs away from it, whichever way it was drawn.
  const flows = [];
  for (const s of live) {
    const root = (q) => dots.some((d) => hyp(d.x - q.x, d.y - q.y) < 0.2) || live.some((o) => o !== s && o.closed && o.pts.some((v) => hyp(v.x - q.x, v.y - q.y) < 0.16));
    const a = s.pts[0], b = s.pts[s.pts.length - 1]; s.flip = !s.closed && root(b) && !root(a);
    const step = Math.max(1, Math.round(0.05 / s.ds)), tied = knots.filter((q) => s.pts.some((v) => hyp(v.x - q.x, v.y - q.y) < 0.03)).length, k = ((s.closed ? 0.3 : 1) * (0.6 + 0.8 * s.width)) / (1 + 0.8 * tied); // a line that is tied down can't carry
    for (let i = 0; i + step < s.pts.length; i += step) { const p = s.pts[i], q = s.pts[i + step], L = hyp(q.x - p.x, q.y - p.y) || 1e-6, f = s.flip ? -1 : 1; flows.push({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, tx: (f * (q.x - p.x)) / L, ty: (f * (q.y - p.y)) / L, w: k * L, stroke: s.index }); }
  }
  for (const t of tips) if (t.lone) { const s = live.find((o) => !o.closed && o.flip && [o.pts[0], o.pts[o.pts.length - 1]].some((q) => hyp(q.x - t.x, q.y - t.y) < 0.01)); if (s) t.s = 0.15 * (hyp(s.pts[0].x - t.x, s.pts[0].y - t.y) < 0.01 ? 1 : 0.5) * clamp(s.len / 0.6, 0.1, 1); }

  let tx = 0, ty = 0, burst = 0;
  for (const t of tips) { // lines move things; only points move the spell, and only points nothing encloses
    burst += t.s; const at = field.reg[cellOf(clamp(t.y + 0.07 * t.dy, -1.24, 1.24)) * N + cellOf(clamp(t.x + 0.07 * t.dx, -1.24, 1.24))]; t.inside = at > 0 ? at : 0;
    const free = t.inside ? 1 - field.loops[at - 1].hold : 1; if (!t.lone) { tx += t.dx * t.s * free; ty += t.dy * t.s * free; } }
  const grip = 1 / (1 + 0.45 * knots.length), mag = hyp(tx, ty), go = mag > TUNE.still ? (((mag - TUNE.still) / mag) * grip) / (1 + 0.6 * mag) : 0; // unbalanced points carry the spell off
  const tempo = clamp(Math.sqrt(pre.speed / 1.6), 0.6, 1.7), force = (0.65 + 0.7 * pre.press) * Math.sqrt(tempo);
  const spin = curls.reduce((m, c) => m + c.spin, 0), held = field.loops.reduce((m, l) => m + l.hold * Math.sqrt(l.area), 0);
  const laws = { line: Math.min(1, live.filter((s) => !s.closed).reduce((m, s) => m + s.len, 0) * 0.16), point: Math.min(1.5, burst), turn: curls.reduce((m, c) => m + Math.abs(c.spin) * 0.6, 0), close: held * 0.7, cross: Math.min(1.6, knots.length * 0.16), dot: Math.min(1, dots.length * 0.4), wave: waves.reduce((m, w) => m + Math.min(1, w.amp * 3), 0), again: Math.min(1.5, rhymes.length * 0.8) + (beats > 1 ? 0.5 : 0) };
  return { strokes, cx: pre.cx, cy: pre.cy, R: pre.R, tempo, force, shake: pre.shake, flows, tips, curls, waves, knots, dots, marks, rhymes, beats,
    loops: field.loops, doors: field.doors, reg: field.reg, H: field.H, depth: field.depth, thrust: [tx, ty], travel: [tx * go, ty * go], burst, spin, laws, duration: 5.2 / tempo ** 0.5 };
}
export const LAWS = ["line", "point", "turn", "close", "cross", "dot", "wave", "again"];
