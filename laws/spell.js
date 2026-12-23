// spell.js — reads a sigil. From the inside out, as the doc has it (SIGIL_SYSTEM §1):
//   heart   the core glyphs. The biggest is the body; a second is poured into it.
//   vessel  the ring printed on the page, or your own. A square holds. Each further ring is stronger. A gap leaks.
//   rim     marks round the outside: arrow out, long line, arrow in, ticks, dots, bars, curls
//   sill    a long line underneath: it waits. Ticks on it count seconds.
// The size and the exact shape of a mark don't matter. Which mark it is, and where, does.
import { sort, even, box, areaOf, length, closing, describe, inside } from "./marks.js"; import { hand, remarks } from "./flaws.js"; import { NAME, DOES, LAW, LABEL, WITH } from "./lexicon.js";
const { hypot, max, min, abs, PI, sqrt, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const PRINTED = 0.52; const printed = Array.from({ length: 100 }, (_, i) => ({ x: PRINTED * Math.sin((i / 48) * PI), y: PRINTED * Math.cos((i / 48) * PI), p: 0.5 }));
const roundness = (p) => (4 * PI * abs(areaOf(p))) / (length([...p, p[0]]) ** 2 || 1);
export const area = (p) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a / 2; };
export function outline(pts, most = 9) { // a closed line's corners, with the hand's wobble taken out
  let p = pts.map((q) => [q.x, q.y]); const n0 = p.length, far = p.reduce((b, q, i) => (hypot(q[0] - p[0][0], q[1] - p[0][1]) > b[1] ? [i, hypot(q[0] - p[0][0], q[1] - p[0][1])] : b), [0, 0])[0], size = sqrt(abs(area(p))) || 0.1;
  const rdp = (a, b, tol) => { let k = -1, m = tol; const P = p[a % n0], Q = p[b % n0], dx = Q[0] - P[0], dy = Q[1] - P[1], l = hypot(dx, dy) || 1e-9; for (let i = a + 1; i < b; i++) { const q = p[i % n0], d = abs((q[0] - P[0]) * dy - (q[1] - P[1]) * dx) / l; if (d > m) { m = d; k = i; } } return k < 0 ? [a] : [...rdp(a, k, tol), ...rdp(k, b, tol)]; };
  let out = p; for (let t = 0.06; t < 0.5; t *= 1.35) { out = [...rdp(0, far, t * size), ...rdp(far, n0, t * size)].map((i) => p[i % n0]); if (out.length <= most) break; } if (out.length < 3) return null; return area(out) < 0 ? out.reverse() : out;
}
// ---------------------------------------------------------------- the vessel
function vessels(D) {
  const live = D.filter((d) => !d.dot), out = []; for (const d of live) { if (d.e.r < 0.24) continue; const c = closing(d.p), e = d.e; let sweep = 0; for (let i = 1; i < d.p.length; i++) { let a = atan2(d.p[i].y - e.cy, d.p[i].x - e.cx) - atan2(d.p[i - 1].y - e.cy, d.p[i - 1].x - e.cx); while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; sweep += a; } const rad = d.p.map((q) => hypot(q.x - e.cx, q.y - e.cy)), R = rad.reduce((a, b) => a + b, 0) / rad.length, off = sqrt(rad.reduce((a, b) => a + (b - R) ** 2, 0) / rad.length) / R; if (!(c || (abs(sweep) > 3.7 && off < 0.2)) || off > (c ? 0.4 : 0.27) || abs(sweep) > 8.8) continue;
    const poly = c ? c.p : d.p, held = live.filter((o) => o !== d && o.e.r < 0.86 * e.r && o.p.filter((q) => inside(poly, q.x, q.y)).length > 0.8 * o.p.length), square = c && roundness(even(c.p, e.r / 14)) < 0.865; const V = { d, R, cx: e.cx, cy: e.cy, square, sweep, held }; if (held.length ? box(held.flatMap((o) => o.p)).r > 0.09 : !square && R > 0.33 && live.length > 0) out.push(V); }
  return out.sort((a, b) => b.R - a.R);
}
// ---------------------------------------------------------------- marks round the rim
function rimMarks(rest, V, S) {
  const far = (q) => hypot(q.x - V.cx, q.y - V.cy) / V.R, clock = (q) => atan2(q.x - V.cx, q.y - V.cy), used = new Set(), near = (a, b, m) => a.p.some((q) => b.p.some((r) => hypot(q.x - r.x, q.y - r.y) < m));
  // the sill: a long flat line below everything, and what stands on it
  const sill = rest.filter((d) => !d.dot && d.e.x1 - d.e.x0 > 0.95 * V.R && d.e.y1 - d.e.y0 < 0.3 * (d.e.x1 - d.e.x0) && d.e.cy < V.cy - 0.98 * V.R).sort((a, b) => b.L - a.L)[0]; if (sill) { used.add(sill); S.wait = { delay: 0 }; S.marks.push({ kind: "sill", d: [sill] }); for (const d of rest) if (d !== sill && !used.has(d) && !d.dot && d.e.r < 0.17 && d.e.cy < V.cy - 0.95 * V.R && near(d, sill, 0.09)) { used.add(d); S.wait.delay++; S.marks.push({ kind: "tick", d: [d] }); } }
  const left = rest.filter((d) => !used.has(d)), groups = []; for (const d of left.filter((d) => !d.dot).sort((a, b) => b.L - a.L)) { const g = groups.find((g) => g.some((o) => near(o, d, 0.075))); g ? g.push(d) : groups.push([d]); } for (const d of left) if (d.dot) { S.echo = min(4, S.echo + 1); S.marks.push({ kind: "bead", d: [d] }); }
  for (const g of groups) {
    const P = g.flatMap((d) => d.p), r = P.map(far), lo = min(...r), hi = max(...r), radial = (hi - lo) * V.R, L = g.reduce((t, d) => t + d.L, 0), main = g[0], mid = [P.reduce((t, q) => t + q.x, 0) / P.length, P.reduce((t, q) => t + q.y, 0) / P.length], at = clock({ x: mid[0], y: mid[1] }); let a0 = 9, a1 = -9; for (const q of P) { let a = clock(q) - at; while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; a0 = min(a0, a); a1 = max(a1, a); } const wide = (a1 - a0) * V.R * (lo + hi) / 2, put = (kind, more = {}) => { S.marks.push({ kind, d: g, at, ...more }); return kind; };
    if (g.length === 1 && main.type === "well") { S.linger++; put("coil"); continue; }
    // an arrow: a stem with a head, in one stroke or several, or a bare chevron. Which way does it point?
    const a = main.p[0], b = main.p[main.p.length - 1], chord = hypot(a.x - b.x, a.y - b.y), bare = g.length === 1; let dir = 0;
const lean = r.reduce((t, q) => t + q, 0) / r.length - (lo + hi) / 2; if (!bare) { if (L > 1.28 * max(radial, wide * 0.8) && abs(lean) > 0.04 * (hi - lo)) dir = Math.sign(lean); }
    else if (main.L > 1.22 * chord && !main.closed) { const mean = r.reduce((t, q) => t + q, 0) / r.length; if (wide > 0.75 * radial && main.L < 3.2 * max(wide, radial)) { const m = main.p.reduce((w, q, i) => { const d = abs((q.x - a.x) * (b.y - a.y) - (q.y - a.y) * (b.x - a.x)) / (chord || 1); return d > w[0] ? [d, i] : w; }, [0, 0])[1]; dir = far(main.p[m]) > (far(a) + far(b)) / 2 ? 1 : -1; if (main.L < 1.7 * chord && abs(far(main.p[m]) - (far(a) + far(b)) / 2) * V.R < 0.05) dir = 0; } else dir = mean > (lo + hi) / 2 ? 1 : -1; }
    if (dir > 0) { S.form = "barb"; let t = at; S.at12 = t; if (abs(t) > 0.66) S.tail = abs(t) > 2.45 ? { x: 0, y: 1 } : { x: Math.sign(t), y: 0.15 }; put("arrow"); continue; } if (dir < 0) { S.arrows.push(at); put("inward"); continue; }
    if (wide > 1.3 * radial) { S.wide = min(3, S.wide + 1); put("bar"); continue; } if (radial < 0.035) continue; if (radial < 0.42 * V.R && L < 0.24) { S.count = min(5, S.count + 1); put("tick"); continue; } if (S.form !== "barb") S.form = "lance"; put("line");
  }
}
// ---------------------------------------------------------------- the whole sigil
// Each ring reaches about three times as far as the last. The printed one counts, unless you drew over it.
const ringsOf = (Vs) => (Vs.length ? min(3, Vs.length + (Vs.some((v) => abs(v.R - PRINTED) < 0.085 || v.sweep === undefined || abs(v.sweep) < 5.4) ? 0 : 1)) : 1);
// No dice: whatever a shaky hand does to a spell is worked out from the shake itself.
const seedOf = (strokes) => { let h = 7; for (const s of strokes) for (let i = 0; i < s.length; i += 3) h = (Math.imul(h, 31) + Math.round(s[i].x * 200) * 13 + Math.round(s[i].y * 200) * 7) | 0; return (h >>> 0) % 997; };
export function compose(strokes) {
  strokes = strokes.filter((s) => s.length > 1); if (!strokes.length) return { stage: "blank", marks: [] }; const D = strokes.flatMap((s, i) => describe(s, i, 1)), Vs = vessels(D.filter((d, i) => D.findIndex((o) => o.src === d.src) === i)), own = Vs[0], V = own || { cx: 0, cy: 0, R: PRINTED }; const S = { stage: "ring", cx: V.cx, cy: V.cy, R: V.R, ring: own ? strokes[own.d.src] : printed, printed: !own, rings: Vs.filter((v) => v !== own && !v.square).map((v) => strokes[v.d.src]), form: "open", take: false, arrows: [], hold: Vs.some((v) => v.square), tiers: ringsOf(Vs.filter((v) => !v.square)), count: 1, echo: 0, wide: 0, linger: 0, wait: null, with: {}, cores: [], marks: [], strokes };
  const shells = new Set(Vs.map((v) => v.d.src)); for (const v of Vs) if (v.square) S.marks.push({ kind: "square", d: [v.d] }); const inner = Vs[Vs.length - 1] || V; if (own && !own.square) { const gap = max(0, 360 - (abs(own.sweep) * 180) / PI); if (gap > 30 && gap < 150) { const a = S.ring[0], b = S.ring[S.ring.length - 1], g = atan2((a.y + b.y) / 2 - V.cy, (a.x + b.x) / 2 - V.cx); S.gap = { deg: gap, x: Math.cos(g), y: Math.sin(g), leak: min(0.5, gap / 220) }; } }
  const far = (q) => hypot(q.x - V.cx, q.y - V.cy) / V.R, heart = [], rest = []; for (const d of D) { if (shells.has(d.src)) continue; const c = far({ x: d.e.cx, y: d.e.cy }), reach = d.dot ? c : max(...d.p.map(far)), low = d.dot ? c : min(...d.p.map(far)); const cross = own?.square ? 0.98 : 0.9; if (c > cross || (reach > 1.12 && low > 0.45) || reach > 1.45) rest.push(d); else heart.push(d); }
  rimMarks(rest, V, S); if (!heart.length) return S;
  const H = [...new Set(heart.map((d) => d.src))], G = sort(H.map((i) => strokes[i].map((q) => ({ x: (q.x - inner.cx) / inner.R, y: (q.y - inner.cy) / inner.R })))); if (!G.length) return { ...S, stage: "unknown" };
  const K = G.sort((a, b) => b.r - a.r); for (const g of K) { if (S.cores.length > 2) break; g.lines = g.src.map((i) => strokes[H[i]]); if (S.cores.some((o) => o.core === g.core)) { S.twin = true; S.cores.find((o) => o.core === g.core).lines.push(...g.lines); continue; } S.cores.push(g); }
  lowers(S, V); S.core = S.cores[0].core; S.glyph = S.cores[0].lines; S.flaw = hand({ cores: S.cores, vessel: own && !own.square ? own.d : null, square: Vs.find((v) => v.square)?.d, V, strokes, made: strokes.every((s) => s.made), closing, label: LABEL }); S.pace = S.flaw.pace; S.power = S.flaw.power * (1 - (S.gap?.leak || S.flaw.gap?.leak || 0)) * 1.5 ** (S.tiers - 1) * (S.twin ? 1.3 : 1); S.size = clamp(sqrt(S.power) * (S.hold ? 1.05 : 1), 0.6, 1.7);
  const f = S.cores.find((o) => o.core === "force"); S.poly = shape(f); S.at = [V.cx, V.cy]; S.seed = seedOf(strokes); S.stage = "ready"; return S;
}
// An arrow that points in lowers the core it points at. From square on, it points at both.
function lowers(S, V) {
  const at = S.cores.map((g) => { const b = box(g.lines.flat()); return [(b.x0 + b.x1) / 2 - V.cx, (b.y0 + b.y1) / 2 - V.cy]; }); for (const g of S.cores) g.take = false; let far = 0; for (const a of at) for (const b of at) far = max(far, hypot(a[0] - b[0], a[1] - b[1]));
  for (const t of S.arrows) { const v = at.map((a) => a[0] * Math.sin(t) + a[1] * Math.cos(t)), top = max(...v); S.cores.forEach((g, i) => { if (far < 0.12 * V.R || v[i] > top - 0.42 * far) g.take = true; }); } S.take = S.cores[0].take;
}
function shape(f) { const o = f && outline(f.S[0].raw || f.S[0].p); if (!o) return [[0, 0.4], [-0.38, -0.25], [0.38, -0.25]]; const x = o.reduce((t, q) => t + q[0], 0) / o.length, y = o.reduce((t, q) => t + q[1], 0) / o.length, k = 0.34 / sqrt(abs(area(o))) ** 1; return o.map((q) => [(q[0] - x) * k, (q[1] - y) * k]); } // the stone keeps your core's outline; its size comes from the vessel
// ---------------------------------------------------------------- what the page says
const n1 = ["no", "one", "two", "three", "four", "five"], N1 = (n) => n1[n][0].toUpperCase() + n1[n].slice(1), and = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
export const live = (S) => S.stage === "ready" && S.cores.every((c) => LAW[c.core]);
export function title(S) { const L = S.cores.map((c) => LABEL[c.core]); if (S.cores.every((c) => c.take === S.take) && S.cores.length > 1) return `${and(L)} ${S.take ? "lowered" : "raised"}`; return S.cores.map((c) => (NAME[c.core] ? NAME[c.core][c.take ? 1 : 0] : `${LABEL[c.core]} ${c.take ? "lowered" : "raised"}`)).join(", "); }
const SIZE = ["", "One ring: a few metres.", "Two rings: the whole field.", "Three rings: the valley. It costs you."];
export function lines(S) {
  const o = []; for (const c of S.cores) o.push(!LAW[c.core] ? `${LABEL[c.core]} has no law yet.` : S.cores.length > 1 && WITH[c.core] ? WITH[c.core][c.take ? 1 : 0] : DOES[c.core][c.take ? 1 : 0]); if (!live(S)) return o; o.push(SIZE[S.tiers]);
  if (S.form === "barb") o.push(S.hold ? "An arrow and a square: it stays with whatever is nearest, wherever that goes." : "An arrow: the changed place travels from you to where you tap."); if (S.form === "lance") o.push(S.cores.some((c) => c.core === "lumen" && c.take) ? "A long line: two holes, joined. What goes in where you tap comes out nearer you." : "A long line: the changed place is a road from you to where you tap."); if (S.hold && S.form !== "barb") o.push("A square: the law stays until you let it go."); if (S.flaw?.lean && S.cores.some((c) => c.core === "gravity")) o.push(`It leans ${S.flaw.lean > 0 ? "right" : "left"}, and down leans with it, twice as far.`);
  if (S.count > 1) o.push(`${N1(S.count - 1)} tick${S.count > 2 ? "s" : ""}: ${n1[S.count]} smaller places, side by side.`); if (S.echo) o.push(`${N1(S.echo)} dot${S.echo > 1 ? "s" : ""}: it happens ${["", "twice", "three times", "four times", "five times"][S.echo]}.`); if (S.wide) o.push("A bar: long and narrow, like a wall."); if (S.linger) o.push("A curl: it lasts longer."); if (S.gap) o.push("The gap leaks: a second, weaker patch of the same law spills out that side."); if (S.wait) o.push(S.wait.delay ? `A line under it: it waits for something to come near, then ${n1[min(5, S.wait.delay)]} second${S.wait.delay > 1 ? "s" : ""} more.` : "A line under it: it waits for something to come near."); o.push(...remarks(S.flaw, LABEL).filter((t) => !t.startsWith("It leans"))); return o;
}
export { LABEL };
