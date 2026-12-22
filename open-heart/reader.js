// reader.js — a sigil in, a spell out. The grammar is the Architect's (docs/SIGIL_SYSTEM.md):
// the vessel holds, the heart says what, the rim says how, the sill says when.
//
// What's new is the heart. It isn't matched against seven glyphs. Any glyph is measured for twelve
// HABITS, each a general property of shape, and rank gives them their jobs:
//     the strongest habit is the BODY       (what kind of thing appears)
//     the second is its SUBSTANCE           (what it is made of)
//     the third is its MOTION               (what it does once it is there)
// Rank matters, so branches-with-crossings is a tree of ice and crossings-with-branches is a
// crystal of living wood. A glyph with one habit is that habit all the way through, which is how
// the seven cores keep the meanings they had.
import { measure } from "./measure.js";
const hyp = Math.hypot, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), deg = (a) => (a * 180) / Math.PI;
const ROUND = 0.62;
export const HABITS = ["leap", "order", "weigh", "flow", "shine", "grow", "join", "coil", "weave", "echo", "hollow", "pierce"];

// ---------------------------------------------------------------- the twelve habits
export function habitsOf(strokes) {
  const m = measure(strokes), w = Object.fromEntries(HABITS.map((h) => [h, 0])), why = {}; if (!m) return null;
  const say = (h, v, text) => { if (v <= 0) return; w[h] += v; if (!why[h] || v > why[h].v) why[h] = { v, text }; };
  const live = m.strokes.filter((s) => !s.dot), total = live.reduce((a, s) => a + s.len, 0) || 1, closed = live.filter((s) => s.closed), box = (s) => { let x = 0, y = 0; for (const q of s.pts) { x += q.x; y += q.y; } x /= s.pts.length; y /= s.pts.length; let r = 0; for (const q of s.pts) r += hyp(q.x - x, q.y - y); return { x, y, r: r / s.pts.length }; };
  live.forEach((s) => { s.box = box(s); s.share = s.len / total; const a = s.pts[0], b = s.pts[s.pts.length - 1]; s.chord = hyp(b.x - a.x, b.y - a.y); s.dir = Math.atan2(b.y - a.y, b.x - a.x); s.straight = !s.closed && s.chord / s.len > 0.965 && !s.corners.length;
    s.bends = s.corners.map((c) => { const n = s.pts.length, k = 5, at = (i) => s.pts[s.closed ? (i + n - 1) % (n - 1) : clamp(i, 0, n - 1)], p = at(c.i - k), o = at(c.i), q = at(c.i + k); return Math.sign((o.x - p.x) * (q.y - o.y) - (o.y - p.y) * (q.x - o.x)); }); });
  const size = (s) => 0.35 + 0.95 * Math.min(1, s.box.r / 0.75); // a big part counts for more than a small one (§10, blend ratio)

  // Nodes: every place where lines meet, with the directions they leave in.
  const nodes = [], meet = (x, y) => { let n = nodes.find((o) => hyp(o.x - x, o.y - y) < 0.09); if (!n) nodes.push((n = { x, y })); return n; };
  for (const k of m.knots) meet(k.x, k.y).cross = true;
  for (const s of live) if (!s.closed) for (const e of [s.pts[0], s.pts[s.pts.length - 1]]) if (live.some((o) => o !== s && o.pts.some((q) => hyp(q.x - e.x, q.y - e.y) < 0.075))) meet(e.x, e.y).touch = true;
  for (const n of nodes) { // arms are looked at a little way out, so that a bending line shows which way it leans
    n.arms = []; let bent = 0; for (const s of live) { let i = -1, b = 0.09; s.pts.forEach((q, j) => { const d = hyp(q.x - n.x, q.y - n.y); if (d < b) { b = d; i = j; } }); if (i < 0) continue; for (const way of [-1, 1]) { let j = i, d = 0; const N = s.pts.length; for (let k = 0; k < N; k++) { const nx = s.closed ? (j + way + N) % N : j + way; if (nx < 0 || nx >= N) break; j = nx; d = hyp(s.pts[j].x - n.x, s.pts[j].y - n.y); if (d > 0.42) break; } if (d > 0.13) { n.arms.push(Math.atan2(s.pts[j].y - n.y, s.pts[j].x - n.x)); if (!s.straight) bent++; } } }
    n.bent = bent; const a = [...n.arms].sort((p, q) => p - q); n.gap = 0; a.forEach((v, i) => (n.gap = Math.max(n.gap, (i + 1 < a.length ? a[i + 1] : a[0] + TAU) - v))); n.lean = a.length ? hyp(a.reduce((t, v) => t + Math.cos(v), 0), a.reduce((t, v) => t + Math.sin(v), 0)) / a.length : 0;
  }
  const arrows = nodes.filter((n) => n.arms.length >= 3 && n.gap > Math.PI * 1.08), forks = nodes.filter((n) => n.arms.length >= 3 && !arrows.includes(n) && (n.lean > 0.3 || !n.cross) && !(n.arms.length === 3 && live.filter((s) => s.closed).some((s) => s.pts.some((q) => hyp(q.x - n.x, q.y - n.y) < 0.08)))), stars = nodes.filter((n) => n.cross && n.arms.length >= 4 && !forks.includes(n) && !arrows.includes(n));
  const tied = (s) => m.knots.filter((k) => s.pts.some((q) => hyp(q.x - k.x, q.y - k.y) < 0.05)).length;

  // leap: a line that jumps up and down in sharp turns
  const round = (s) => { const t = (i, k) => { const at = (j) => s.pts[clamp(j, 0, s.pts.length - 1)], p = at(i - k), o = at(i), q = at(i + k); let d = Math.atan2(q.y - o.y, q.x - o.x) - Math.atan2(o.y - p.y, o.x - p.x); while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); }; let a = 0; for (const c of s.corners) a += Math.max(t(c.i - 1, 2), t(c.i, 2), t(c.i + 1, 2)) / (Math.max(t(c.i, 6), t(c.i, 5)) + 0.05); return a / s.corners.length; }; // a true corner turns all at once
  for (const s of live) { s.soft = !s.closed && s.corners.length > 1 && round(s) < ROUND; if (s.soft) { say("flow", 0.95 * size(s) + 0.15, `a smooth line with ${s.corners.length} bends`); continue; } let run = 1, best = s.bends.length ? 1 : 0; for (let i = 1; i < s.bends.length; i++) { run = s.bends[i] !== s.bends[i - 1] ? run + 1 : 1; best = Math.max(best, run); } if (!s.closed && best >= 2) say("leap", [0, 0, 0.55, 0.95, 1.15][Math.min(4, best)] * size(s), `${best} sharp peaks`); else if (!s.closed && s.bends.length === 1 && s.share > 0.5) say("leap", 0.45, "one sharp turn"); else if (s.closed && best >= 5) say("leap", 0.55 * size(s), "a jagged outline"); }
  // order: lines through one point, evenly all round · weave: lines crossing in many places · grow: lines dividing
  const span = (n) => { const q = live.filter((o) => o.pts.some((v) => hyp(v.x - n.x, v.y - n.y) < 0.07)); return clamp(q.reduce((t, o) => t + o.len, 0) / q.length / 1.5, 0.12, 1.15); }; // how big the star is
  const busy = live.filter((o) => tied(o) >= 2), mesh = m.knots.filter((k) => busy.some((o) => o.pts.some((q) => hyp(q.x - k.x, q.y - k.y) < 0.05))).length + m.knots.filter((k) => k.n > 1).length * 0;
  if (mesh > 2) { say("weave", Math.min(1.6, 0.6 + 0.16 * mesh), `${mesh} crossings`); for (const n of stars) if (n.arms.length >= 6) say("order", 0.6 * span(n), `${Math.round(n.arms.length / 2)} lines through one point`); } else [...stars].sort((p, q) => span(q) - span(p)).forEach((n, i) => say("order", (i ? 0.45 : 1) * (0.45 + 0.13 * n.arms.length) * (0.08 + 0.92 * span(n) ** 1.1), `${Math.round(n.arms.length / 2)} lines through one point`));
  const reach = (n) => Math.min(1, live.filter((s) => s.pts.some((q) => hyp(q.x - n.x, q.y - n.y) < 0.09)).reduce((a, s) => a + s.len, 0) / 2.2); if (forks.length) say("grow", Math.min(1.5, forks.reduce((a, n) => a + reach(n), 0) * 0.4 + 0.5 * Math.max(...forks.map(reach))), forks.length > 1 ? `it branches in ${forks.length} places` : "it branches");
  // weigh, hollow, shine, join: closed lines, by their corners, what is in them and how they sit together
  const inner = (o, s) => { const p = o.box || o; return o !== s && hyp(p.x - s.box.x, p.y - s.box.y) < s.box.r * 0.75 && (!o.box || o.box.r < s.box.r * 0.9); };
  const separate = closed.filter((s) => !closed.some((o) => o !== s && hyp(o.box.x - s.box.x, o.box.y - s.box.y) < (o.box.r + s.box.r) * 0.75)), joined = separate.length >= 2 ? separate.length : 0;
  if (joined) say("join", 0.75 + 0.25 * joined + (live.some((s) => !s.closed && separate.filter((o) => o.pts.some((q) => [s.pts[0], s.pts[s.pts.length - 1]].some((e) => hyp(e.x - q.x, e.y - q.y) < 0.12))).length >= 2) ? 0.4 : 0), `${joined} separate loops`);
  let rounds = 0; for (const s of closed) {
    const c = s.corners.length, part = joined && separate.includes(s) ? 0.12 : 1, dots = m.dots.filter((d) => inner(d, s)).length, nest = closed.filter((o) => inner(o, s)).length;
    if (tied(s) > 2) continue; if (c >= 3) say("weigh", (0.95 + (nest ? 0.2 : 0)) * size(s) * (c > 6 ? 0.6 : 1) * part, `a closed shape with ${c} corners`);
    else if (dots) say("shine", 1.2 * size(s) * part, "a dot at the centre of a circle"); else if (nest || closed.some((o) => inner(s, o))) { if (c < 2) rounds++; } else say("hollow", 0.95 * size(s) * part * (c ? 0.85 : 1), "a smooth closed line with nothing in it");
    if (c && c <= 2) say("pierce", 0.4 * size(s), "it comes to a point");
  }
  if (rounds > 1) say("shine", 0.55 + 0.25 * rounds, `${rounds} circles, one inside another`); else if (rounds) say("hollow", 0.6, "a smooth closed line");
  if (m.dots.length && !w.shine) say("shine", Math.min(1.1, 0.5 + 0.25 * m.dots.length), `${m.dots.length} dot${m.dots.length > 1 ? "s" : ""}`);
  const rays = live.filter((s) => s.straight && s.box.r > 0.05 && !tied(s) && Math.abs(Math.cos(s.dir - Math.atan2(s.box.y, s.box.x))) > 0.94 && hyp(s.box.x, s.box.y) > 0.35); const fan = new Set(rays.map((s) => Math.round((Math.atan2(s.box.y, s.box.x) + Math.PI) / (TAU / 12)) % 12)).size, sunny = rays.length >= 4 && fan >= 4; if (sunny) say("shine", 1.3, `${rays.length} rays from one centre`);
  // coil, flow
  for (const c of m.curls) if (Math.abs(c.turns) > 1.22) say("coil", (tied(live.find((s) => s.index === c.stroke)) > 2 ? 0.2 : 1) * clamp((Math.abs(c.turns) - 0.75) * 1.05, 0.4, 1.35) * (0.5 + 0.75 * Math.min(1, c.r / 0.8)), `it winds ${Math.abs(c.turns).toFixed(1)} times`);
  for (const s of live) if (!s.closed && !s.straight && !s.soft && s.corners.length < 2 && !m.curls.some((c) => c.stroke === s.index && Math.abs(c.turns) > 1.22) && tied(s) < 3) { const v = m.waves.find((o) => o.stroke === s.index), forked = forks.some((n) => s.pts.some((q) => hyp(q.x - n.x, q.y - n.y) < 0.09)); if (v) say("flow", 0.85 * size(s) + 0.15, `a smooth wave with ${v.crests} bends`); else say("flow", (0.3 + 0.35 * s.share) * size(s) * (forked ? 0.35 : 1), "a smooth open curve"); }
  // echo: the same line again · pierce: a straight line left alone, or a point
  const lines = live.filter((s) => s.straight && !stars.some((n) => s.pts.some((q) => hyp(q.x - n.x, q.y - n.y) < 0.05) && tied(s) < 2) && !rays.some((r) => r === s && sunny)), like = lines.map((a) => lines.filter((b) => Math.abs(Math.sin(a.dir - b.dir)) < 0.2 && Math.abs(a.len / b.len - 1) < 0.4).length), par = Math.max(0, ...like), again = m.rhymes.filter((r) => Math.abs(Math.log(r.s)) < 0.15 && Math.abs(r.rot) < 0.25 && !r.mirror && !(joined && !r.a.plain)).length;
  if (par >= 2 && !(w.weave && m.knots.length > 2)) say("echo", [0, 0, 0.65, 1.05, 1.25, 1.35][Math.min(5, par)] * (lines.some((s) => tied(s) > 1) ? 0.5 : 1), `${par} lines side by side`); if (again) say("echo", 0.3 * Math.min(2, again), again > 1 ? `the same mark ${again + 1} times over` : "the same mark twice");
  for (const n of arrows) say("pierce", 0.95, "it comes to an arrow point"); for (const s of lines) if (par < 2) say("pierce", clamp(0.75 * s.len / 1.9, 0.12, 0.75) * (forks.length ? 0.2 : tied(s) ? 0 : 1), "a straight line standing alone");
  const acute = m.tips.filter((t) => !t.lone && t.angle < 40 && t.s > 0.15 && closed.some((s) => s.corners.length < 6 && s.pts.some((q) => hyp(q.x - t.x, q.y - t.y) < 0.04))); if (acute.length) say("pierce", 0.8 + 0.6 * Math.max(...acute.map((t) => 1 - t.angle / 40)), `a point of ${Math.round(acute[0].angle)}°`);
  if (!Object.values(w).some((v) => v > 0)) say("flow", 0.3, "a loose line");
  const rank = HABITS.filter((h) => w[h] > 0.12).sort((a, b) => w[b] - w[a]); return { round, m, w, why, rank, nodes, forks, stars, live, dots: m.dots };
}

// ---------------------------------------------------------------- vessel, heart, rim, sill
const centre = (s) => { let x = 0, y = 0, W = 0; for (let i = 1; i < s.length; i++) { const w = hyp(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y) + 1e-6; x += w * (s[i].x + s[i - 1].x) / 2; y += w * (s[i].y + s[i - 1].y) / 2; W += w; } return W ? { x: x / W, y: y / W, len: W } : { x: s[0].x, y: s[0].y, len: 0 }; };
function vesselOf(strokes) {
  const c = strokes.map((s, i) => {
    if (s.length < 12) return null; const k = centre(s), xs = s.map((q) => q.x), ys = s.map((q) => q.y); if (k.len < 1.2) return null;
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, r = s.reduce((a, q) => a + hyp(q.x - cx, q.y - cy), 0) / s.length; let turn = 0, last = null; for (const q of s) { const a = Math.atan2(q.y - cy, q.x - cx); if (last !== null) { let d = a - last; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; turn += d; } last = a; }
    const spread = Math.sqrt(s.reduce((a, q) => a + (hyp(q.x - cx, q.y - cy) - r) ** 2, 0) / s.length) / r, a = s[0], b = s[s.length - 1]; if (r < 0.22 || Math.abs(turn) < 3.7 || Math.abs(turn) > 7.4 || spread > 0.34) return null;
    return { i, s, cx, cy, r, turn, spread, gap: Math.max(0, 360 - Math.abs(deg(turn))), gapDir: Math.atan2((a.y + b.y) / 2 - cy, (a.x + b.x) / 2 - cx) };
  }).filter(Boolean).sort((a, b) => b.r - a.r); if (!c.length) return null;
  const o = c[0]; const within = strokes.filter((s, i) => i !== o.i && (() => { const k = centre(s); return hyp(k.x - o.cx, k.y - o.cy) < o.r; })()).length; if (!within && strokes.length > 1 && o.r < 0.4) return null;
  const m = measure([o.s]), sides = m && m.strokes[0].corners ? m.strokes[0].corners.length : 0; o.sides = o.spread > 0.045 && sides >= 3 && sides <= 8 && o.gap < 30 ? sides : 0; if (o.gap < 14 || o.sides) o.gap = 0;
  o.tiers = [o, ...c.slice(1).filter((q) => q.r > o.r * 0.6 && hyp(q.cx - o.cx, q.cy - o.cy) < o.r * 0.16)].slice(0, 3); return o;
}
export function read(raw) {
  const strokes = (raw || []).filter((s) => s && s.length); if (!strokes.length) return null;
  const v = vesselOf(strokes), out = { strokes, vessel: null, tiers: 0, form: "burst", angle: 0, count: 1, spread: 0, echoes: 0, waits: null, inward: false, extras: [], roles: strokes.map(() => "heart") };
  let cx = 0, cy = 0, R; const rest = strokes.map((s, i) => ({ s, i, ...centre(s) }));
  if (v) { cx = v.cx; cy = v.cy; R = v.r; out.vessel = { sides: v.sides, gap: v.gap }; out.tiers = v.tiers.length; for (const t of v.tiers) out.roles[t.i] = "vessel"; out.inward = v.turn > 0; out.mixed = v.tiers.some((t) => t.turn * v.turn < 0); }
  else { const all = strokes.flat(), xs = all.map((q) => q.x), ys = all.map((q) => q.y); cx = (Math.min(...xs) + Math.max(...xs)) / 2; cy = (Math.min(...ys) + Math.max(...ys)) / 2; R = Math.max(0.2, ...all.map((q) => hyp(q.x - cx, q.y - cy))) * 1.15; }
  Object.assign(out, { cx, cy, R }); const corners = v?.sides ? 1.25 : 1; let heart = rest.filter((o) => out.roles[o.i] === "heart"), rim = [];
  if (v) {
    const base = heart.find((o) => o.len > 1.25 * R && o.y < cy - 0.9 * R && Math.abs(o.s[0].y - o.s[o.s.length - 1].y) < 0.3 * o.len && hyp(o.s[0].x - o.s[o.s.length - 1].x, o.s[0].y - o.s[o.s.length - 1].y) > 0.9 * o.len);
    if (base) { out.roles[base.i] = "sill"; const on = heart.filter((o) => o !== base && o.y < cy - 0.95 * R && Math.abs(o.y - base.y) < 0.35 * R && Math.abs(o.x - cx) < R); on.forEach((o) => (out.roles[o.i] = "sill")); out.waits = on.length; }
    const edge = (o) => { const a = Math.atan2(o.y - cy, o.x - cx); if (!v.sides) return v.r; let r = 9; for (let k = 1; k < v.s.length; k++) { const p = v.s[k]; let d = Math.atan2(p.y - cy, p.x - cx) - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; if (Math.abs(d) < 0.09) r = Math.min(r, hyp(p.x - cx, p.y - cy)); } return r === 9 ? v.r : r; };
    for (const o of heart) if (out.roles[o.i] === "heart") { const e = edge(o); if (hyp(o.x - cx, o.y - cy) > e * 0.97 && !(o.len > 2.5 * R)) { out.roles[o.i] = "rim"; rim.push(o); } } heart = heart.filter((o) => out.roles[o.i] === "heart");
  }
  void corners;
  // the rim: strokes that touch are one mark; where it stands is its clock angle
  const groups = []; for (const o of rim) { const g = groups.find((q) => q.some((p) => p.s.some((a, i) => i % 2 === 0 && o.s.some((b) => hyp(a.x - b.x, a.y - b.y) < 0.045)))); if (g) g.push(o); else groups.push([o]); }
  const marks = groups.map((g) => { const L = g.reduce((a, o) => a + o.len, 0) || 1e-6, x = g.reduce((a, o) => a + o.x * (o.len || 1e-6), 0) / L, y = g.reduce((a, o) => a + o.y * (o.len || 1e-6), 0) / L, a = Math.atan2(y - cy, x - cx), pts = g.flatMap((o) => o.s), far = Math.max(...pts.map((q) => (q.x - cx) * Math.cos(a) + (q.y - cy) * Math.sin(a))), near = Math.min(...pts.map((q) => (q.x - cx) * Math.cos(a) + (q.y - cy) * Math.sin(a))), wide = Math.max(...pts.map((q) => Math.abs(-(q.x - cx) * Math.sin(a) + (q.y - cy) * Math.cos(a))));
    const M = { a, clock: (450 - deg(a)) % 360, L, tall: (far - near) / R, wide: wide / R, strokes: g.map((o) => o.s) }; if (Math.max(far - near, wide * 2) < 0.075 * R + 0.02) { M.kind = "bead"; return M; }
    const h = habitsOf(M.strokes), out1 = [Math.cos(a), Math.sin(a)], tip = h.m.tips.filter((t) => !t.lone).sort((p, q) => q.s - p.s)[0]; M.habit = h.rank[0]; const lean = tip ? tip.dx * out1[0] + tip.dy * out1[1] : 0;
    if (tip && lean > 0.8 && tip.angle < 100 && M.tall > 0.2 && h.live.reduce((n, s) => n + s.corners.length, 0) <= 3) M.kind = "barb"; else if (h.live.length === 1 && h.live[0].straight) M.kind = M.tall > M.wide * 1.2 ? (M.tall > 0.42 ? "lance" : "spoke") : "bar"; else M.kind = "rune"; return M; });
  const main = marks.find((k) => k.kind === "barb") || marks.find((k) => k.kind === "lance"); if (main) { out.form = main.kind === "barb" ? "throw" : "beam"; out.angle = main.a; }
  else if (v?.sides) { out.form = "ward"; out.posts = v.sides; } else if (v && v.gap > 40) { out.form = "cone"; out.angle = v.gapDir; out.wide = (v.gap * Math.PI) / 180; }
  else out.angle = Math.PI / 2; out.raw = !v; out.clock = (450 - deg(out.angle)) % 360;
  const spokes = marks.filter((k) => k.kind === "spoke"), beads = marks.filter((k) => k.kind === "bead"), more = marks.filter((k) => k.kind === "barb" && k !== main); out.count = 1 + spokes.length + more.length; out.count = Math.min(7, out.count); if (out.count > 1) { let s = 0; for (const k of [...spokes, ...more]) { let d = k.a - out.angle; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; s = Math.max(s, Math.abs(d)); } out.spread = clamp(s, 0.15, Math.PI); }
  out.echoes = Math.min(5, beads.length); out.bars = marks.filter((k) => k.kind === "bar").length; out.extras = marks.filter((k) => k.kind === "rune").map((k) => ({ habit: k.habit, clock: k.clock })); out.marks = marks.map(({ kind, clock, habit }) => ({ kind, clock, habit }));
  // the heart
  if (!heart.length) { out.empty = true; return out; } const h = habitsOf(heart.map((o) => o.s)); if (!h) { out.empty = true; return out; }
  const [a, b, c] = h.rank, W = h.w; out.body = a; out.of = b && W[b] > 0.3 * W[a] ? b : a; out.moves = c && W[c] > 0.24 * W[a] && out.of !== a ? c : out.of; out.pure = out.of === a; out.heart = h; out.power = clamp(R / 0.56, 0.5, 1.6) * [1, 1, 1.18, 1.34][out.tiers]; return out;
}
