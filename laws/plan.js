// plan.js — a sigil as a list of parts, before it's drawn. The builder and the random sigil both make
// one, and draft() lays it out as lines on the page. What a plan does is never written down here: the
// page reads the drafted lines with the same reader that reads your hand.
import * as D from "./drawings.js"; import { GLYPH, MARK, ring, printedBy } from "./glyphs.js"; import { CORES } from "./lexicon.js"; import { PRINTED as R } from "./spell.js"; 
const { abs, min, max } = Math, turn = (a) => ((a % 360) + 540) % 360 - 180;
export const FROM = { straight: 0, right: 62, left: -62, below: 180 };
export const blank = (core = "ember") => ({ core, second: null, form: "open", from: "straight", take: false, take2: null, hold: false, rings: 1, ticks: 0, dots: 0, bar: false, curl: false, gap: false, wait: -1, then: 0, lean: 0, wide: 0 }); // wait: -1 no, 0 until something comes near, then seconds
// Every mark needs its own stretch of rim. Each takes the first free place it likes.
export function draft(P) {
  const out = [], rings = [], taken = [], put = (kind, half, likes) => { for (const a of [...likes, ...Array.from({ length: 72 }, (_, i) => likes[0] + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 5)]) if (taken.every(([b, h]) => abs(turn(a - b)) >= half + h)) { taken.push([a, half]); out.push(...MARK[kind](a)); return; } };
  // the vessel: the printed ring will do, unless there's more than one, or it leaks, or a square sits inside it
  const n = P.rings > 1 || P.gap ? P.rings : 0; for (let i = 0; i < n; i++) rings.push(P.gap && !i ? D.arc(0, 0, R, 40, 340 - 40) : ring(R - 0.06 * i)); let room = n ? R - 0.06 * (n - 1) : R;
  if (P.hold) { const h = n ? room * 0.675 : 0.4; rings.push(D.line([[-h, -h], [-h, h], [h, h], [h, -h], [-h, -h]])); room = n ? h : 0.44; }
  const k = room / R, core = (c, s, x, y) => D.transform(GLYPH[c](), { s: s * k, dx: x * k, dy: y * k, rot: 0 }), heart = P.second && P.then ? [...core(P.core, 0.36, -0.225, 0), ...Array.from({ length: P.then }, (_, i) => MARK.then(0, 0.065 + 0.07 * (i - (P.then - 1) / 2), 0).map((s) => s.map((q) => ({ ...q, x: q.x * k, y: q.y * k })))).flat(), ...core(P.second, 0.25, 0.3, 0.01)] : P.second ? [...core(P.core, 0.44, -0.1, 0), ...core(P.second, 0.22, 0.27, 0.02)] : core(P.core, 0.5, 0, 0);
  const lob = P.form === "barb" && P.from === "below"; if (P.form === "barb") put("arrow", 13, [FROM[P.from]]); if (P.form === "lance") put("line", 7, [0]); const t2 = P.second ? P.take2 ?? P.take : false; if (P.second) { if (P.take) put("inward", 13, [-90]); if (t2) put("inward", 13, [P.from === "right" ? 100 : 90]); } else if (P.take) put("inward", 13, P.from === "right" ? [-90, 100] : [90, -90]);
  for (let i = 0; i < P.ticks; i++) put("tick", 6, P.form !== "open" && !lob && P.from === "straight" ? [30, -30, 48, -48] : [15, -15, 35, -35]); if (P.bar) put("bar", 19, [180, 148]); if (P.curl) put("coil", 14, [222, 135]); for (let i = 0; i < P.dots; i++) put("bead", 6, [138, 122, 154, -138]);
  if (P.wait >= 0) { const y = lob ? -0.93 : -0.78; out.push(D.line([[-0.6, y], [0.6, y]])); for (let i = 0; i < P.wait; i++) { const x = 0.5 - 0.11 * i; out.push(D.line([[x, y + 0.02], [x, y + 0.13]])); } }
  // the hand, if you ask for one: the glyph and its vessel lean or stretch together
  const a = (P.lean || 0) * 0.42, w = 1.27 ** (P.wide || 0), body = [...rings, ...heart]; if (!a && !P.wide) return printedBy([...body, ...out]); const far = Math.max(...body.flatMap((s) => s.map((q) => Math.hypot(q.x * w + (a * q.y) / w, q.y / w)))), z = min(1, (P.hold ? 0.6 : 0.55) / far);
  const T = body.map((s) => s.map((q) => ({ ...q, x: (q.x * w + (a * q.y) / w) * z, y: (q.y / w) * z }))); return printedBy([...T, ...out]);
}
// A sigil at random: mostly short ones, with every part within reach.
export function roll(rnd = Math.random, last = null) {
  const one = (a) => a[(rnd() * a.length) | 0], P = blank(one(CORES.filter((c) => c !== last?.core))), f = rnd(); P.form = f < 0.34 ? "open" : f < 0.72 ? "barb" : "lance"; P.take = rnd() < 0.2; P.hold = rnd() < 0.25; if (rnd() < 0.42) P.second = one(CORES.filter((c) => c !== P.core)); if (P.form === "barb" && rnd() < 0.25) P.from = one(["right", "left", "below"]);
  const extra = [() => (P.ticks = 1 + ((rnd() * 3) | 0)), () => (P.dots = 1 + ((rnd() * 2) | 0)), () => (P.bar = true), () => (P.curl = true), () => (P.rings = rnd() < 0.7 ? 2 : 3), () => (P.wait = (rnd() * 3) | 0), () => (P.gap = true)]; for (let n = [0, 0, 1, 1, 1, 2, 2, 3][(rnd() * 8) | 0]; n > 0; n--) extra.splice((rnd() * extra.length) | 0, 1)[0](); return P;
}
// ---------------------------------------------------------------- how a drawing compares with the guide
const num = ["no", "one", "two", "three", "four", "five", "six"], many = (n, w) => `${num[min(6, n)]} ${w}${n === 1 ? "" : "s"}`, CORE = { force: "the Stone core", ember: "the Fire core", rime: "the Pressure core", gale: "the Air core", volt: "the Lightning core", lumen: "the Void core", bloom: "the Life core", span: "the Space core", silk: "the Chaos core", gravity: "the Gravity core" };
const side = (S) => (S.tail ? (S.tail.x ? (S.tail.x > 0 ? "on the right" : "on the left") : "at the bottom") : "at the top");
const parts = (S) => { const m = new Map(); for (const c of S.cores || []) m.set(CORE[c.core], 1); if (S.stage === "blank") return m; if (S.form === "barb") m.set(`the arrow out ${side(S)}`, 1); if (S.form === "lance") m.set("the long line out", 1); if (S.take) m.set("the arrow in", 1); if (S.hold) m.set("the square", 1); if (S.bar || S.wide) m.set("the bar", 1); if (S.linger) m.set("the curl", 1); if (S.wait) m.set("the line underneath", 1); if (S.gap) m.set("the gap in the ring", 1); return m; };
export function compare(goal, S) { // two lists: still to draw, and drawn but not in the guide
  const a = parts(goal), b = parts(S), need = [...a.keys()].filter((k) => !b.has(k)), over = [...b.keys()].filter((k) => !a.has(k)), n = (x, y, w) => { if (x > y) need.push(many(x - y, w)); if (y > x) over.push(many(y - x, w)); };
  n(goal.count - 1, max(0, (S.count || 1) - 1), "tick"); n(goal.echo, S.echo || 0, "dot"); n(goal.tiers, S.tiers || 1, "ring"); if (goal.wait && S.wait) n(goal.wait.delay, S.wait.delay, "tick on the line"); return { need, over: S.stage === "blank" ? [] : over };
}
