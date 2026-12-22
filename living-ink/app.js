// app.js — the page: drawing on the pool, casting, and saying what the drawing means.
import { Stage } from "./stage.js"; import { read } from "./reader.js"; import { sentence, reasons, nameOf, COLOR, LAW_TEXT } from "./words.js"; import * as D from "./drawings.js";
const $ = (id) => document.getElementById(id), canvas = $("pool");
let stage; try { stage = new Stage(canvas); } catch (e) { $("fail").style.display = "grid"; throw e; }

const TRIES = [
  ["Teardrop", () => D.teardrop(-60, 1.1)], ["Whirl", () => [D.spiral(0, 0, 0.08, 0.72, 3.2)]], ["Star", () => D.star(5)],
  ["Said twice", () => D.twice(D.squiggle(), { s: 0.4, dx: -0.55, dy: -0.1 }, { s: 0.85, dx: 0.32 })], ["Open ring", () => D.pac(35, 60)], ["Eye", () => D.eye()], ["Net", () => D.net()], ["Wave", () => D.wave(3)], ["Caged dart", () => [...D.transform(D.arrow([-0.6, 0], [0.6, 0]), { s: 0.6 }), D.arc(0, 0, 0.7)]], ["Sun", () => D.sun(9)], ["Fern", () => D.fern()],
];
const LAW_DRAW = { line: () => [D.curve((u) => [-0.8 + 1.6 * u, 0.25 * Math.sin(u * 3)])], point: () => D.star(3, 0.8, 0.22), turn: () => [D.spiral(0, 0, 0.08, 0.75, 3)], close: () => [D.arc(0, 0, 0.7)], cross: () => [D.line([[-0.7, -0.6], [0.7, 0.6]]), D.line([[-0.7, 0.6], [0.7, -0.6]])], dot: () => [D.dot(0, 0), D.dot(0.5, 0.4), D.dot(-0.5, 0.35)], wave: () => D.wave(3), again: () => D.twice(D.squiggle(), { s: 0.4, dx: -0.55, dy: -0.1 }, { s: 0.85, dx: 0.32 }) };
let strokes = [], wet = null, reading = null, playing = null, t0 = performance.now();

// ------------------------------------------------------------------ saying it
function say() {
  reading = strokes.length ? read(strokes) : null; stage.setInk(reading);
  $("undo").disabled = $("clear").disabled = $("cast").disabled = !strokes.length; const p = $("say"), ul = $("why"); ul.textContent = "";
  if (!reading) { $("name").textContent = "Living Ink"; p.textContent = "Draw anything on the pool, then cast it. There is no list of spells: what you draw is what it does."; $("more").hidden = true; return; }
  $("name").textContent = nameOf(reading); p.textContent = "";
  for (const s of sentence(reading)) { if (typeof s === "string") p.append(s); else { const b = document.createElement("span"); b.textContent = s[1]; b.style.color = COLOR[s[0]]; p.append(b); } }
  for (const q of reasons(reading).slice(0, 6)) { const li = document.createElement("li"), i = document.createElement("i"); i.style.background = COLOR[q.law]; li.append(i, q.text); ul.append(li); } $("more").hidden = false;
}
function mode() { const d = stage.mode === "draw"; canvas.classList.toggle("look", !d); $("cast").textContent = d ? "Cast" : stage.mode === "cast" ? "Let go" : "Cast again"; $("undo").textContent = d ? "Undo" : "Draw"; }

// ------------------------------------------------------------------ the pen
const fingers = new Map(); let pen = false, pinch = 0;
const point = (e) => { const q = stage.toPad(e.clientX, e.clientY); return { x: q.x, y: q.y, p: e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.5, t: e.timeStamp }; };
canvas.addEventListener("pointerdown", (e) => {
  if (e.button) return; if (e.pointerType === "pen") pen = true; else if (pen && e.pointerType === "touch" && stage.mode === "draw") return; // a resting palm
  stop(); fingers.set(e.pointerId, e); try { canvas.setPointerCapture(e.pointerId); } catch {} if (stage.mode === "draw" && fingers.size === 1 && stage.view < 0.05) wet = { id: e.pointerId, pts: [point(e)] }; stage.cam.held = stage.mode !== "draw";
});
canvas.addEventListener("pointermove", (e) => {
  if (!fingers.has(e.pointerId)) return; const was = fingers.get(e.pointerId); fingers.set(e.pointerId, e);
  if (wet?.id === e.pointerId) { for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const q = point(c), l = wet.pts[wet.pts.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) > 0.004) wet.pts.push(q); } stage.setWet(wet.pts); }
  else if (stage.mode !== "draw") { if (fingers.size === 1) stage.orbit(e.clientX - was.clientX, e.clientY - was.clientY); else { const [a, b] = [...fingers.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) stage.zoom(pinch / d); pinch = d; } }
});
const lift = (e) => { fingers.delete(e.pointerId); pinch = 0; if (!fingers.size) stage.cam.held = false; if (wet?.id === e.pointerId) { strokes.push(wet.pts); wet = null; stage.setWet(null); say(); } };
canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("wheel", (e) => { if (stage.mode !== "draw") { e.preventDefault(); stage.zoom(Math.exp(e.deltaY * 0.001)); } }, { passive: false });

// ------------------------------------------------------------------ casting
function cast() { stop(); if (!reading) return; if (stage.mode === "cast") { stage.endCast(); return; } stage.cast(); mode(); }
function draw() { stage.toDraw(); mode(); }
function clear() { stop(); strokes = []; stage.toDraw(); say(); stage.resetWorld(); mode(); }
stage.onend = mode;
function stop() { if (playing) { strokes = playing.all; playing = null; stage.setWet(null); say(); } }
function show(all, then = true) { clear(); all = all.map((s) => s.map((q) => ({ ...q }))); const len = all.flat().length; playing = { all, k: 0, i: 0, rate: len / Math.min(1.6, 0.5 + len / 260), then, wait: 0.55 }; }
function play(dt) { // draw it stroke by stroke, then cast
  const p = playing; if (!p) return; if (stage.view > 0.05) return; if (p.k >= p.all.length) { if ((p.wait -= dt) < 0) { const go = p.then; stop(); if (go) cast(); } return; }
  p.i += p.rate * dt; const s = p.all[p.k]; if (p.i >= s.length) { strokes = p.all.slice(0, ++p.k); p.i = 0; stage.setWet(null); if (p.k % 3 === 0 || p.k === p.all.length || p.all.length < 7) say(); } else stage.setWet(s.slice(0, Math.max(2, p.i | 0)));
}
$("cast").onclick = cast; $("clear").onclick = clear; $("undo").onclick = () => { if (stage.mode !== "draw") return draw(); stop(); strokes = strokes.slice(0, -1); say(); };
$("matter").addEventListener("change", (e) => { stage.setMatter(e.target.value); mode(); }); $("more").onclick = () => $("why").classList.toggle("open");
$("lawsBtn").onclick = () => $("laws").showModal(); $("shut").onclick = () => $("laws").close();
addEventListener("keydown", (e) => { if (e.metaKey || e.ctrlKey ? e.key !== "z" : e.target.closest("dialog, input")) return; if (e.key === "z") $("undo").click(); else if (e.key === "Enter" && e.target === document.body) cast(); else if (e.key === "c") clear(); else if (e.key === "n") novel(); });

// ------------------------------------------------------------------ drawings to try
function thumb(all, px, law) { const c = document.createElement("canvas"), k = 2, g = c.getContext("2d"), r = read(all), m = Math.max(...all.flat().map((q) => Math.hypot(q.x, q.y))) * 1.1; c.width = c.height = px * k; g.lineWidth = 1.7 * k; g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = law ? COLOR[law] : COLOR[Object.entries(r.laws).sort((a, b) => b[1] - a[1])[0][0]]; for (const s of all) { g.beginPath(); s.forEach((q, i) => g[i ? "lineTo" : "moveTo"]((px * k * (1 + q.x / m)) / 2, (px * k * (1 - q.y / m)) / 2)); g.stroke(); if (s.length && Math.hypot(s[0].x - s[s.length >> 1].x, s[0].y - s[s.length >> 1].y) < 0.03) { g.beginPath(); g.arc((px * k * (1 + s[0].x / m)) / 2, (px * k * (1 - s[0].y / m)) / 2, 3 * k, 0, 7); g.fill(); } } return c; }
function novel() { show(D.invent(D.rng((Math.random() * 4e9) >>> 0))); }
{ const b = document.createElement("button"); b.className = "new"; b.textContent = "Invent one"; b.onclick = novel; $("tries").append(b); }
for (const [name, make] of TRIES) { const b = document.createElement("button"); b.append(thumb(make(), 56), name); b.onclick = () => show(make()); $("tries").append(b); }
for (const [law, [title, text]] of Object.entries(LAW_TEXT)) { const b = document.createElement("button"), d = document.createElement("div"), h = document.createElement("b"); h.textContent = title; h.style.color = COLOR[law]; d.append(h, text); b.append(thumb(LAW_DRAW[law](), 64, law), d); b.onclick = () => { $("laws").close(); show(LAW_DRAW[law]()); }; $("lawList").append(b); }

// ------------------------------------------------------------------ running
const fit = () => { const wide = innerWidth > 820; stage.offX = 0; stage.offY = wide ? 0 : -innerHeight * -0.03; stage.resize(); }; new ResizeObserver(fit).observe(canvas); fit(); say(); mode();
let slow = 0; function frame(now) { const dt = Math.min(0.05, (now - t0) / 1000); const real = now - t0; t0 = now; play(dt); stage.advance(dt); stage.render(); slow = slow * 0.96 + (real > 27 ? 1 : 0) * 0.04; if (slow > 0.7 && stage.ratio > 0.8) { stage.ratio *= 0.8; stage.resize(); slow = 0; } if (!document.hidden || true) requestAnimationFrame(frame); }
window.ink = { stage, show, cast, clear, draw, read, D, set: (s) => { strokes = s; say(); }, get reading() { return reading; } };
if (new URLSearchParams(location.search).has("still")) window.ink.ready = true; else { requestAnimationFrame(frame); show(TRIES[0][1]()); }
