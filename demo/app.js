// app.js — the iPad canvas: capture, Strike, practice aids, and the reading panel.
import {
  sigilStrokes, outerRadius, specFromAttributes, randomAttributes, toScreenStrokes, CAT, CAT_NAME, CORES,
} from "./sigil.js";
import { read, expectedFromSpec, summarize, TUNE } from "./engine.js";
import { plainText, spellName, isDiscovery } from "./describe.js";
import { loadBook, saveBook, pageFromReading, pageFromFailure, strokesFromPage, castFromPage, specFromParse, signatureOf } from "./book.js";

const $ = (s) => document.querySelector(s);
// The effects page (/fx, or ?fx locally) is this same app with the particle layer switched on.
const FX_MODE = /\/fx\/?$/.test(location.pathname) || new URLSearchParams(location.search).has("fx");
let fx = null;
const canvas = $("#pad"), ctx = canvas.getContext("2d");
const INK = "#2a2119", PAPER = "#f6eedb";

const state = {
  strokes: [], current: null, ink: true, guide: false, fit: true, mode: "craft",
  attrs: { vessel: "ring", tiers: 1, direction: "cw", gap: "none", gapAt: 0, core1: "ember", core2: "none", blend: 0.55,
    form: "barb", formAngle: 0, mods: { fore: {}, aft: {}, flank: {} } },
  spec: null, target: null, result: null, sealed: false, penSeen: false, flash: null, w: 0, h: 0,
};

// ---------------------------------------------------------------------------
// canvas sizing
// ---------------------------------------------------------------------------
function resize() {
  const r = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  state.w = r.width; state.h = r.height;
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state.guide) refreshTarget();
  draw();
}
new ResizeObserver(resize).observe($("#stage"));
const shortSide = () => Math.min(state.w, state.h);
const guideFrame = () => {
  const spec = state.spec;
  return { cx: state.w / 2, cy: state.h / 2, scale: (TUNE.armRadiusFrac * shortSide()) / outerRadius(spec || { vessel: "ring", tiers: 1 }) };
};

// ---------------------------------------------------------------------------
// drawing
// ---------------------------------------------------------------------------
function draw() {
  ctx.clearRect(0, 0, state.w, state.h);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, state.w, state.h);
  if (state.guide && state.spec) drawGuide();
  const glow = state.sealed && state.result?.ok ? CAT[state.result.parse.heart[0]?.core] || CAT.none : null;
  for (const s of state.strokes) drawStroke(s, glow);
  if (state.current) drawStroke(state.current, null);
  if (state.sealed && state.fit && state.result?.ok) drawFit(state.result);
  if (state.flash) drawFlash();
}
function drawStroke(s, glow) {
  const P = s.pts;
  if (!P.length) return;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (P.length === 1) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(P[0].x, P[0].y, 3, 0, Math.PI * 2); ctx.fill();
    return;
  }
  if (glow) {
    ctx.strokeStyle = glow; ctx.globalAlpha = 0.28; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y); for (const p of P) ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = INK;
  for (let i = 1; i < P.length; i++) {
    const p = s.pointerType === "pen" ? (P[i].p + P[i - 1].p) / 2 : 0.5;
    ctx.lineWidth = s.pointerType === "pen" ? 1.4 + 4.6 * p : 3.2;
    ctx.beginPath(); ctx.moveTo(P[i - 1].x, P[i - 1].y); ctx.lineTo(P[i].x, P[i].y); ctx.stroke();
  }
}
function drawGuide() {
  const { cx, cy, scale } = guideFrame();
  const strokes = sigilStrokes(state.spec, { showDir: true });
  const T = (p) => [cx + p[0] * scale, cy - p[1] * scale];
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const st of strokes) {
    const col = CAT[st.cat] || CAT.none;
    ctx.globalAlpha = 0.22;
    if (st.kind === "dot") {
      const [x, y] = T(st.pts[0]);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(4, st.r * scale), 0, Math.PI * 2); ctx.fill();
      continue;
    }
    ctx.strokeStyle = col; ctx.lineWidth = st.role === "aux" ? 4 : 7;
    ctx.beginPath();
    st.pts.forEach((p, i) => { const [x, y] = T(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.stroke();
    if (st.role === "vessel" || st.role === "core") { // mark where each stroke starts
      const [x, y] = T(st.pts[0]);
      ctx.globalAlpha = 0.45; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
function drawFit(res) {
  ctx.save();
  ctx.setLineDash([6, 5]); ctx.lineWidth = 1.6;
  const label = (x, y, text, col) => {
    ctx.save(); ctx.setLineDash([]);
    ctx.font = "600 12px -apple-system, Helvetica, Arial, sans-serif";
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = "rgba(246,238,219,.9)"; ctx.fillRect(x - w / 2, y - 9, w, 18);
    ctx.fillStyle = col; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y);
    ctx.restore();
  };
  const vq = res.parts.filter((p) => p.role === "vessel");
  if (vq.length) { // one label for all tiers, at the vessel's left edge
    const left = vq[0].pts.reduce((a, b) => (b.x < a.x ? b : a));
    label(left.x - 8 - 30, left.y, `${vq[0].label.split(" ")[0]} q ${vq.map((p) => p.q.toFixed(2)).join(" · ")}`, "#6b5d4f");
  }
  for (const part of res.parts) {
    const col = part.role === "core" ? CAT[part.cat] : part.role === "vessel" ? "#6b5d4f" : "#8a5a1a";
    ctx.strokeStyle = col; ctx.fillStyle = col;
    const polys = part.pts ? [part.pts] : part.lines;
    let lx = 0, ly = -Infinity, n = 0, cx = 0, cy = 0;
    for (const poly of polys) {
      if (poly.dot) { ctx.beginPath(); ctx.arc(poly.dot.x, poly.dot.y, Math.max(3, poly.r), 0, Math.PI * 2); ctx.stroke(); cx += poly.dot.x; cy += poly.dot.y; n++; continue; }
      ctx.beginPath();
      poly.forEach((p, i) => { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); cx += p.x; cy += p.y; n++; if (-p.y > ly) { ly = -p.y; lx = p.x; } });
      ctx.stroke();
    }
    if (!n) continue;
    const q = `q ${part.q.toFixed(2)}`;
    if (part.role === "vessel") continue;
    else if (part.role === "core") label(cx / n, cy / n + 0, `${part.label} ${q}`, col);
    else label(cx / n, cy / n, q, col);
  }
  ctx.restore();
}
function drawFlash() {
  const f = state.flash;
  const t = (performance.now() - f.t0) / 450;
  if (t >= 1) { state.flash = null; return; }
  ctx.save();
  ctx.globalAlpha = 1 - t;
  ctx.strokeStyle = f.hit ? (f.col || "#d4532a") : "#6b5d4f";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(f.x, f.y, 10 + 40 * t, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  requestAnimationFrame(draw);
}

// ---------------------------------------------------------------------------
// input
// ---------------------------------------------------------------------------
const pt = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp, p: e.pointerType === "pen" ? (e.pressure || 0.5) : 0.5 };
};
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (e.pointerType === "pen") state.penSeen = true;
  if (!state.ink) { strike(pt(e), e.pointerType === "pen" ? e.pressure || 0 : 0); return; }
  if (state.penSeen && e.pointerType === "touch") { hint("Pencil detected: finger touches are ignored while inking (palm rejection)."); return; }
  if (state.current) return;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  state.current = { pts: [pt(e)], pointerType: e.pointerType, id: e.pointerId };
  unseal();
  draw();
});
canvas.addEventListener("pointermove", (e) => {
  const s = state.current;
  if (!s || e.pointerId !== s.id) return;
  e.preventDefault();
  const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ev of evs.length ? evs : [e]) s.pts.push(pt(ev));
  draw();
});
const end = (e) => {
  const s = state.current;
  if (!s || e.pointerId !== s.id) return;
  state.current = null;
  if (s.pts.length) state.strokes.push(s);
  draw();
};
canvas.addEventListener("pointerup", end);
canvas.addEventListener("pointercancel", end);
// stop iOS from treating the canvas as a page to scroll, zoom or select
for (const ev of ["touchstart", "touchmove", "gesturestart"]) canvas.addEventListener(ev, (e) => e.preventDefault(), { passive: false });

// ---------------------------------------------------------------------------
// the Seal: Strike the heart with ink off (§13)
// ---------------------------------------------------------------------------
function strike(p, force) {
  if (!state.strokes.length) { hint("Nothing to Strike yet: turn Ink on and draw a sigil."); return; }
  hint("Reading…");
  setTimeout(() => {
    let res;
    try { res = read(state.strokes, { shortSide: shortSide(), strikeForce: force }); }
    catch (err) { console.error(err); res = { ok: false, reason: "The reader hit an error: " + err.message }; }
    if (!res.ok) {
      state.flash = { x: p.x, y: p.y, t0: performance.now(), hit: false };
      setAttempt({ res: null, reason: res.reason });
      showFailure(res.reason); hint(res.reason); draw(); return;
    }
    const d = Math.hypot(p.x - res.heart.c.x, p.y - res.heart.c.y);
    if (d > res.heart.r + 14) {
      state.flash = { x: p.x, y: p.y, t0: performance.now(), hit: false };
      hint("That tap missed the heart. Strike inside the innermost ring.");
      draw(); return;
    }
    state.result = res; state.sealed = true;
    res.plain = plainText(res.spell, res.parse);
    res.name = spellName(res.spell, res.parse);
    // while labelling (test cases), nothing is recorded until the drawing is saved with its label
    res.discovered = !labelling() && isDiscovery(res.spell, res.parse) ? recordPage(res, { discovered: true }) : null;
    setAttempt({ res, reason: null });
    state.flash = { x: p.x, y: p.y, t0: performance.now(), hit: true, col: CAT[res.parse.heart[0]?.core] };
    showReading(res);
    if (fx) fx.play(res, state.strokes, { origin: [res.heart.c.x, res.heart.c.y], R: res.frame.Rpx });
    hint(res.spell.fizzle ? "Fizzle: the ink spatters. Nothing was spent." :
      res.discovered === "new" ? `✦ New discovery: ${res.name} · ${res.spell.stamp}` : `Sealed: ${res.name} · ${res.spell.stamp}`, 4000);
    draw();
  }, 16);
}
function unseal() {
  setAttempt(null);
  if (!state.sealed && !state.result) return;
  state.sealed = false; state.result = null;
  $("#readingBody").classList.add("hidden"); $("#details").classList.add("hidden"); $("#readingEmpty").classList.remove("hidden");
  $("#readingEmpty").innerHTML = "Unsealed. Draw a sigil, turn <b>Ink off</b>, then tap its heart to <b>Strike</b>.";
  $("#cmpBox").classList.add("hidden");
}

// ---------------------------------------------------------------------------
// reading panel
// ---------------------------------------------------------------------------
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
function showFailure(reason) {
  state.result = null; state.sealed = false;
  $("#readingBody").classList.add("hidden"); $("#details").classList.add("hidden");
  $("#readingEmpty").classList.remove("hidden");
  $("#readingEmpty").textContent = reason;
}
function showReading(res, { fromBook = null } = {}) {
  const sp = res.spell, pz = res.parse;
  $("#plain").textContent = res.plain || "";
  const ins = $("#inscribeBtn"), note = $("#inscribeNote");
  if (fromBook) { ins.classList.add("hidden"); note.textContent = `From the spellbook: ${fromBook.name}`; }
  else if (sp.fizzle) { ins.classList.add("hidden"); note.textContent = ""; }
  else {
    const page = findPage(res);
    ins.classList.toggle("hidden", !!page);
    note.textContent = res.discovered === "new" ? `✦ New discovery recorded: ${page?.name}` :
      page ? `In your spellbook as “${page.name}” (cast ${page.casts}×)` : `Would be named “${res.name}”`;
  }
  $("#readingEmpty").classList.add("hidden");
  $("#readingBody").classList.remove("hidden"); $("#details").classList.remove("hidden");
  const st = $("#stamp"); st.className = "stamp " + sp.stamp; st.textContent = sp.stamp;
  $("#readout").innerHTML = md(sp.readout);
  $("#notes").innerHTML = res.notes.map((n) => `<li>${esc(n)}</li>`).join("");
  const car = sp.carriers.map((c) => `${c.kind}${c.count > 1 ? " ×" + c.count : ""}`).join(" + ");
  const drain = Object.entries(sp.drain).map(([k, v]) => `${v} ${k}`).join(" + ") || "—";
  const rows = [
    ["Payload", `${sp.name}${sp.verb ? " — " + sp.verb : ""}`],
    ["Carrier", car],
    ["Polarity", `${sp.polarity} · ${sp.persistence}`],
    ["Q / stamp", `${sp.Q.toFixed(2)} · ${sp.stamp}`],
    ["Power ×", `${sp.quality.power_mult} (Q^1.5${sp.Q >= 0.95 ? " × 1.15" : ""})`],
    ["Efficiency η", sp.quality.eta],
    ["Potency", `${sp.payload.potency}${sp.carriers[0].count > 1 ? ` (${sp.payload.per_shot} per shot)` : ""}`],
    ["Drain", drain + (sp.upkeep_per_s ? ` · then ${sp.upkeep_per_s}/s` : "")],
    ["Leak", sp.leak.fraction ? `${Math.round(sp.leak.fraction * 100)}% → spray ${sp.leak.spray_potency}` : "none"],
    ["Aim", `${sp.aim.deflect_deg ? sp.aim.deflect_deg + "° deflection" : "straight"}${sp.aim.spin_deg ? ` · spin ${sp.aim.spin_deg}°` : ""}${sp.aim.shape !== "even" ? ` · ${sp.aim.shape}` : ""}`],
    ["Size", `${sp.size.cm} cm · ${sp.size.class} (×${sp.size.factor})`],
    ["Hand", `${sp.hand.temperament} · launch ×${sp.hand.launch_speed} · power ×${sp.hand.power}`],
    ["Pressure", `${pz.whole.pressure} (${pz.whole.pressure_source})`],
    ["Whole fit", `shear ${pz.whole.shear_deg}° · rotation ${pz.whole.rotation_deg}° · stretch ${pz.whole.aspect}`],
    ["Old Forge", sp.forge.castsBeforeEmpty != null ? `≈ ${sp.forge.castsBeforeEmpty} casts before its pool is empty` : "—"],
  ];
  $("#kv").innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("");
  $("#qparts").innerHTML = sp.parts.map((p) =>
    `<div class="qrow"><span>${esc(p.name)}</span><span class="qbar"><i style="width:${Math.round(p.q * 100)}%"></i></span><span>${p.q.toFixed(2)}</span></div>`).join("") +
    pz.heart.map((h) => `<p class="note">${CAT_NAME[h.core]}: topology ${h.topology.holes} loop(s), ${h.topology.dots} dot(s), ${h.topology.ends} free end(s)${h.topology_ok ? " ✓" : " (off-spec)"} · runner-up ${CAT_NAME[h.runner_up] || "—"}</p>`).join("");
  $("#json").textContent = JSON.stringify(pz, null, 2);
  const { readout, notes, parts, ...rest } = sp;
  $("#spellJson").textContent = JSON.stringify(rest, null, 2);
  renderCompare();
}
function renderCompare() {
  const box = $("#cmpBox");
  if (!state.guide || !state.spec || !state.result?.ok) { box.classList.add("hidden"); return; }
  const want = expectedFromSpec(state.spec), got = summarize(state.result);
  const fmt = (v) => (Array.isArray(v) ? (v.length ? v.join(", ") : "none") : String(v));
  const names = { vessel: "Vessel", tiers: "Tiers", polarity: "Polarity", gap: "Gap", cores: "Cores", rim: "Rim marks" };
  const rows = Object.keys(want).map((k) => {
    const ok = JSON.stringify(want[k]) === JSON.stringify(got[k]);
    return `<li><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</span><span>${names[k]}</span><span>${esc(fmt(got[k]))}${ok ? "" : ` <span class="muted">(target: ${esc(fmt(want[k]))})</span>`}</span></li>`;
  });
  $("#cmp").innerHTML = rows.join("");
  box.classList.remove("hidden");
}
let hintTimer = null;
function hint(text, ms = 3200) {
  const h = $("#hint");
  h.textContent = text; h.style.opacity = 1;
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => { h.textContent = state.ink ? "Ink on: draw. Turn Ink off to Strike." : "Ink off: tap the heart to Strike."; }, ms);
}

// ---------------------------------------------------------------------------
// toolbar
// ---------------------------------------------------------------------------
function setInk(on) {
  state.ink = on;
  const b = $("#inkBtn");
  b.setAttribute("aria-pressed", on); b.textContent = on ? "✒︎ Ink on" : "✋ Ink off";
  canvas.style.cursor = on ? "crosshair" : "pointer";
  hint(on ? "Ink on: draw your sigil." : "Ink off: tap the heart to Strike.");
}
$("#inkBtn").onclick = () => setInk(!state.ink);
$("#undoBtn").onclick = () => { state.strokes.pop(); unseal(); draw(); };
$("#clearBtn").onclick = () => { state.strokes = []; unseal(); draw(); };
$("#fitBtn").onclick = () => { state.fit = !state.fit; $("#fitBtn").setAttribute("aria-pressed", state.fit); draw(); };
$("#guideBtn").onclick = () => {
  state.guide = !state.guide;
  if (!state.guide) endTrace(false);
  $("#guideBtn").setAttribute("aria-pressed", state.guide);
  $("#guidePanel").classList.toggle("hidden", !state.guide);
  if (state.guide) refreshTarget(); else renderCompare();
  draw();
};
window.addEventListener("keydown", (e) => {
  if (e.target.closest("select, input")) return;
  if (e.key === "i") setInk(!state.ink);
  else if (e.key === "z") $("#undoBtn").click();
  else if (e.key === "c") $("#clearBtn").click();
  else if (e.key === "d") drawSpec();
  else if (e.key === " " && state.strokes.length) { // desktop convenience: Strike at the heart
    e.preventDefault();
    const res = read(state.strokes, { shortSide: shortSide() });
    // a failed read still goes through strike(), so it can be saved as a labelled drawing
    strike(res.ok ? res.heart.c : { x: state.w / 2, y: state.h / 2 }, 0);
  }
});

// ---------------------------------------------------------------------------
// practice aids: craft form and random sigils
// ---------------------------------------------------------------------------
const opt = (v, t) => `<option value="${v}">${t}</option>`;
$("#fCore1").innerHTML = CORES.map((c) => opt(c, CAT_NAME[c])).join("");
$("#fCore2").innerHTML = opt("none", "None") + CORES.map((c) => opt(c, CAT_NAME[c])).join("");
const MOD_ROWS = [["spoke", "Spoke"], ["bead", "Bead"], ["bar", "Bar"]], SECS = [["fore", "Fore"], ["aft", "Aft"], ["flank", "Flank"]];
$("#modsTable").innerHTML = `<tr><th></th>${SECS.map(([, n]) => `<th>${n}</th>`).join("")}</tr>` +
  MOD_ROWS.map(([k, n]) => `<tr><th style="text-align:left">${n}</th>${SECS.map(([s]) =>
    `<td><span class="step" data-k="${k}" data-s="${s}"><button data-d="-1" aria-label="fewer">−</button><span>0</span><button data-d="1" aria-label="more">+</button></span></td>`).join("")}</tr>`).join("");
$("#modsTable").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-d]");
  if (!b) return;
  const st = b.closest(".step"), k = st.dataset.k, s = st.dataset.s;
  const m = state.attrs.mods[s];
  m[k] = Math.max(0, Math.min(4, (m[k] || 0) + Number(b.dataset.d)));
  endTrace(false); syncForm(); refreshTarget();
});
const FORE_AT = {
  0: ["12 (straight)", "12 (straight)"], 45: ["1:30 (curve right)", "1:30 (sweeps right)"], 90: ["3 (curve right)", "3 (sweeps right)"],
  135: ["4:30", "4:30 (sweeps right)"], 180: ["6 (lobbed)", "6 (straight)"], 225: ["7:30", "7:30 (sweeps left)"],
  270: ["9 (curve left)", "9 (sweeps left)"], 315: ["10:30 (curve left)", "10:30 (sweeps left)"],
};
function readForm() {
  const a = state.attrs;
  a.vessel = $("#fVessel").value;
  a.tiers = Number(document.querySelector('input[name="fTiers"]:checked').value);
  a.direction = document.querySelector('input[name="fDir"]:checked').value;
  a.gap = $("#fGap").value; a.gapAt = Number($("#fGapAt").value);
  a.core1 = $("#fCore1").value; a.core2 = $("#fCore2").value;
  a.blend = Number($("#fBlend").value) / 100;
  a.form = $("#fForm").value; a.formAngle = Number($("#fFormAt").value);
}
function syncForm() {
  const a = state.attrs;
  $("#fVessel").value = a.vessel;
  document.querySelector(`input[name="fTiers"][value="${a.tiers}"]`).checked = true;
  document.querySelector(`input[name="fDir"][value="${a.direction}"]`).checked = true;
  $("#fGap").value = a.gap; $("#fGapAt").value = String(a.gapAt);
  $("#fCore1").value = a.core1; $("#fCore2").value = a.core2;
  $("#fBlend").value = Math.round(a.blend * 100);
  $("#fForm").value = a.form; $("#fFormAt").value = String(a.formAngle);
  // what the form mark's position does: a barb curves (§8.1), a lance sweeps its beam
  const lance = a.form === "lance";
  for (const o of $("#fFormAt").options) o.textContent = FORE_AT[o.value][lance ? 1 : 0];
  $("#blendNote").textContent = a.core2 === "none" ? "Only with two cores" : `${CAT_NAME[a.core1]} ${Math.round(a.blend * 100)} / ${CAT_NAME[a.core2]} ${100 - Math.round(a.blend * 100)} (drawn size)`;
  for (const st of document.querySelectorAll(".step")) st.querySelector("span").textContent = a.mods[st.dataset.s][st.dataset.k] || 0;
  const noVessel = a.vessel === "none";
  for (const id of ["#fGap", "#fGapAt", "#fForm", "#fFormAt"]) $(id).disabled = noVessel;
  $("#fBlend").disabled = a.core2 === "none";
}
$("#craftForm").addEventListener("input", () => { endTrace(false); readForm(); syncForm(); refreshTarget(); });
$("#craftForm").addEventListener("change", () => { endTrace(false); readForm(); syncForm(); refreshTarget(); });
for (const r of document.querySelectorAll('input[name="mode"]')) r.addEventListener("change", (e) => {
  state.mode = e.target.value;
  $("#randomBox").classList.toggle("hidden", state.mode !== "random");
  if (state.mode === "random") roll();
});
$("#rollBtn").onclick = roll;
// Draw it for me: put the crafted (or rolled) sigil on the canvas as ink, drawn perfectly at
// Arm size, and switch Ink off so a tap on the heart Strikes it.
$("#drawSpecBtn").onclick = drawSpec;
function drawSpec() {
  const spec = specFromAttributes(state.attrs);
  if (state.strokes.length && !confirm("Replace the ink on the canvas with this sigil?")) return;
  const scale = (TUNE.armRadiusFrac * shortSide()) / outerRadius(spec);
  state.strokes = toScreenStrokes(sigilStrokes(spec), state.w / 2, state.h / 2, scale, { speed: 0.6, pressure: 0.55 });
  unseal(); draw();
  setInk(false);
  hint("Drawn. Tap the heart to Strike (Space on a keyboard), or turn Ink on to add to it.", 4000);
}
function roll() {
  endTrace(false);
  const a = randomAttributes();
  state.attrs = { ...a, mods: { fore: { ...a.mods.fore }, aft: { ...a.mods.aft }, flank: { ...a.mods.flank } } };
  syncForm(); refreshTarget();
}
let targetTimer = null;
function refreshTarget() {
  state.spec = state.trace ? state.trace.spec : specFromAttributes(state.attrs);
  draw();
  clearTimeout(targetTimer);
  $("#targetReadout").innerHTML = '<span class="muted">reading the ideal…</span>';
  targetTimer = setTimeout(() => {
    // the target reading is what the engine reads from a perfect drawing of the spec
    const { cx, cy, scale } = guideFrame();
    const res = read(toScreenStrokes(sigilStrokes(state.spec), cx, cy, scale), { shortSide: shortSide() });
    state.target = res;
    $("#targetReadout").innerHTML = res.ok ? md(res.readout.replace(/ · Q [\d.]+ \*\*\w+\*\*/, "")) : esc(res.reason);
    renderCompare();
  }, 120);
}

// ---------------------------------------------------------------------------
// spellbook (§20.2 discovery, §13 pages)
// ---------------------------------------------------------------------------
state.book = loadBook();
// labelled drawings (test cases) are never merged, so ordinary pages ignore them
function findPage(res) { const sig = signatureOf(res); return state.book.find((p) => !p.labelled && p.signature === sig); }
// Add a page, or update the page for the same spell (keeping its name; better ink replaces worse).
function recordPage(res, { discovered = false } = {}) {
  const page = findPage(res);
  if (page) {
    page.casts++; page.updated = Date.now();
    if (res.spell.Q > page.Q) {
      const fresh = pageFromReading(res, state.strokes);
      Object.assign(page, { Q: fresh.Q, stamp: fresh.stamp, readout: fresh.readout, parse: fresh.parse, ink: fresh.ink });
    }
    persist(); return "seen";
  }
  const p = pageFromReading(res, state.strokes, { discovered });
  state.book.unshift(p);
  persist();
  return "new";
}
function persist() {
  if (!saveBook(state.book)) hint("The spellbook couldn't be saved on this device (storage is off). Export it to keep it.", 5000);
  renderBook();
}
// ---------------------------------------------------------------------------
// labelled drawings: the intent, and saving each Strike as its own page (SDS §16.5)
// ---------------------------------------------------------------------------
const INTENT_KEY = "inkbinder.intent.v1";
state.label = (() => { try { return JSON.parse(localStorage.getItem(INTENT_KEY)) || null; } catch { return null; } })();
state.attempt = null; // the last Strike: { strokes, res, reason, saved }
function labelling() { return !!state.label?.intent; }
function setLabel(label) {
  state.label = label && label.intent.trim() ? { ...label, intent: label.intent.trim().slice(0, 120) } : null;
  try { state.label ? localStorage.setItem(INTENT_KEY, JSON.stringify(state.label)) : localStorage.removeItem(INTENT_KEY); } catch {}
  syncLabel();
}
function setAttempt(a) {
  state.attempt = a ? { ...a, strokes: state.strokes.map((s) => ({ ...s, pts: s.pts.slice() })), saved: false } : null;
  syncLabel();
}
function syncLabel() {
  const on = labelling(), a = state.attempt;
  if (document.activeElement !== $("#intentInput")) $("#intentInput").value = state.label?.intent || "";
  $("#labelState").textContent = on ? `· labelling: ${state.label.intent}` : "";
  if (on) $("#labelBox").open = true;
  const btn = $("#saveLabelledBtn");
  btn.disabled = !on || !a || a.saved;
  btn.textContent = a?.saved ? "Saved ✓" : a && !a.res ? "Save unread drawing" : "Save labelled drawing";
}
$("#intentInput").addEventListener("input", (e) => {
  const v = e.target.value;
  // an intent typed by hand has no target signature; one filled from the target keeps it until edited
  setLabel({ intent: v, intentSig: state.label?.targetText === v ? state.label.intentSig : null, targetText: state.label?.targetText === v ? v : null });
});
$("#intentClearBtn").onclick = () => { setLabel(null); hint("Labelling off: Strikes record discoveries as usual again."); };
$("#intentTargetBtn").onclick = () => {
  const t = state.target;
  if (!state.guide || !t?.ok) { hint("Open Practice aids and craft or roll a target first."); return; }
  const text = spellName(t.spell, t.parse);
  setLabel({ intent: text, intentSig: signatureOf(t), targetText: text });
  hint(`Intent: ${text}. Each saved drawing is checked against the target's reading.`);
};
$("#saveLabelledBtn").onclick = () => {
  const a = state.attempt;
  if (!labelling() || !a || a.saved) return;
  const label = { intent: state.label.intent, intentSig: state.label.intentSig || null };
  const page = a.res ? pageFromReading(a.res, a.strokes, { label }) : pageFromFailure(a.strokes, a.reason, label);
  state.book.unshift(page);
  a.saved = true;
  persist(); syncLabel();
  const verdict = page.asIntended === true ? " · read as intended ✓" : page.asIntended === false ? " · didn't read as intended ✗" : "";
  hint(`Saved: “${page.intent}” → ${a.res ? page.name : "unread"}${verdict}`, 4000);
};

$("#inscribeBtn").onclick = () => {
  if (!state.result?.ok || !state.sealed) return;
  recordPage(state.result);
  showReading(state.result);
  hint(`Inscribed: ${findPage(state.result)?.name}`);
};
$("#bookBtn").onclick = () => {
  const on = $("#bookBtn").getAttribute("aria-pressed") !== "true";
  $("#bookBtn").setAttribute("aria-pressed", on);
  $("#bookPanel").classList.toggle("hidden", !on);
  if (on) { renderBook(); $("#panel").scrollTop = 0; }
};
function thumb(cv, page) {
  const g = cv.getContext("2d"), dpr = window.devicePixelRatio || 1, S = 72;
  cv.width = S * dpr; cv.height = S * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
  let m = 1;
  for (const s of page.ink) for (const [x, y] of s.pts) m = Math.max(m, Math.abs(x), Math.abs(y));
  const k = (S / 2 - 5) / m;
  g.strokeStyle = CAT[page.parse?.heart[0]?.core] || INK; g.lineWidth = 1.6; g.lineCap = g.lineJoin = "round";
  for (const s of page.ink) {
    g.beginPath();
    s.pts.forEach(([x, y], i) => (i ? g.lineTo(S / 2 + x * k, S / 2 + y * k) : g.moveTo(S / 2 + x * k, S / 2 + y * k)));
    if (s.pts.length === 1) g.arc(S / 2 + s.pts[0][0] * k, S / 2 + s.pts[0][1] * k, 1.5, 0, Math.PI * 2);
    g.stroke();
  }
}
function renderBook() {
  const list = $("#bookList");
  const nLab = state.book.filter((p) => p.labelled).length;
  $("#bookCount").textContent = state.book.length ? `· ${state.book.length} page${state.book.length > 1 ? "s" : ""}${nLab ? ` (${nLab} labelled)` : ""}` : "";
  $("#clearUnlabelledBtn").classList.toggle("hidden", !nLab || nLab === state.book.length);
  $("#clearBookBtn").disabled = !state.book.length;
  if (!state.book.length) { list.innerHTML = '<p class="muted">Empty. Strike a sigil with a compound or a modifier to make your first discovery, or Inscribe any sealed sigil.</p>'; return; }
  list.innerHTML = state.book.map((p) => `
    <div class="page" data-id="${p.id}">
      <canvas></canvas>
      <div>
        <div class="pname">${esc(p.name)}${p.discovered ? '<span class="tag">✦ discovery</span>' : ""}${p.labelled ? '<span class="tag lab">labelled</span>' : ""}</div>
        ${p.labelled ? `<div class="pintent">Intent: <b>${esc(p.intent)}</b>${p.asIntended === true ? ' <span class="ok">✓ as intended</span>' : p.asIntended === false ? ' <span class="no">✗ not as intended</span>' : ""}</div>` : ""}
        <div class="pmeta">${p.parse ? `${esc(p.stamp)} · Q ${p.Q.toFixed(2)} · cast ${p.casts}×${p.name !== p.autoName ? ` · reads as “${esc(p.autoName)}”` : ""}` : `Unread: ${esc(p.readout)}`} · ${new Date(p.created).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
        <div class="row">
          ${p.parse ? '<button data-a="cast">Cast</button><button data-a="trace">Trace</button>' : ""}<button data-a="ink">Ink</button>
          ${p.labelled ? '<button data-a="label">Label</button>' : ""}<button data-a="rename">Rename</button><button data-a="delete">Delete</button>
        </div>
      </div>
    </div>`).join("");
  for (const el of list.querySelectorAll(".page")) thumb(el.querySelector("canvas"), state.book.find((p) => p.id === el.dataset.id));
}
$("#bookList").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-a]");
  if (!b) return;
  const page = state.book.find((p) => p.id === b.closest(".page").dataset.id);
  if (!page) return;
  const a = b.dataset.a;
  if (a === "cast") {
    const res = castFromPage(page);
    page.casts++; persist();
    showReading(res, { fromBook: page });
    if (fx) {
      const R = TUNE.armRadiusFrac * shortSide();
      fx.play(res, strokesFromPage(page, state.w / 2, state.h / 2, R), { origin: [state.w / 2, state.h / 2], R });
    }
    $("#readingCard").scrollIntoView({ behavior: "smooth", block: "start" });
    hint(`Cast from the page: ${page.name} · ${res.spell.stamp}`);
  } else if (a === "trace") {
    state.trace = { spec: specFromParse(page.parse), name: page.name };
    $("#traceName").textContent = page.name;
    $("#traceBanner").classList.remove("hidden");
    for (const id of ["#craftCard", "#modeRow", "#randomBox"]) $(id).classList.add("hidden");
    if (!state.guide) $("#guideBtn").click(); else refreshTarget();
    hint(`Trace the guide for ${page.name}, then Strike to compare.`);
  } else if (a === "ink") {
    if (state.strokes.length && !confirm("Replace the ink on the canvas with this page?")) return;
    state.strokes = strokesFromPage(page, state.w / 2, state.h / 2, TUNE.armRadiusFrac * shortSide());
    unseal(); draw();
    hint("Page ink loaded. Turn Ink off and Strike to read it.");
  } else if (a === "label") {
    const n = prompt("What did you mean to draw?", page.intent);
    if (n && n.trim() && n.trim() !== page.intent) {
      page.intent = n.trim().slice(0, 120); page.intentSig = null; page.asIntended = null; page.updated = Date.now(); persist();
    }
  } else if (a === "rename") {
    const n = prompt("Rename this spell", page.name);
    if (n && n.trim()) { page.name = n.trim().slice(0, 60); page.updated = Date.now(); persist(); }
  } else if (a === "delete") {
    if (confirm(`Tear out “${page.name}”? This can't be undone.`)) { state.book = state.book.filter((p) => p !== page); persist(); }
  }
});
function endTrace(refresh = true) {
  if (!state.trace) return;
  state.trace = null;
  $("#traceBanner").classList.add("hidden");
  $("#craftCard").classList.remove("hidden"); $("#modeRow").classList.remove("hidden");
  $("#randomBox").classList.toggle("hidden", state.mode !== "random");
  if (refresh) refreshTarget();
}
$("#traceEndBtn").onclick = () => endTrace(true);
$("#exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify({ format: "inkbinder-spellbook", version: 1, pages: state.book }, null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = "spellbook.json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
$("#importBtn").onclick = () => $("#importFile").click();
$("#clearBookBtn").onclick = () => {
  const n = state.book.length;
  if (!n || !confirm(`Tear out all ${n} page${n > 1 ? "s" : ""}? This can't be undone. Export first if you want a copy.`)) return;
  state.book = []; persist(); if (state.result) showReading(state.result);
  hint("Spellbook cleared.");
};
$("#clearUnlabelledBtn").onclick = () => {
  const n = state.book.filter((p) => !p.labelled).length;
  if (!n || !confirm(`Tear out the ${n} unlabelled page${n > 1 ? "s" : ""}? Labelled drawings stay. This can't be undone.`)) return;
  state.book = state.book.filter((p) => p.labelled); persist(); if (state.result) showReading(state.result);
  hint(`Removed ${n} unlabelled page${n > 1 ? "s" : ""}.`);
};
$("#importFile").onchange = async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    const pages = (data.pages || []).filter((p) => p && p.id && p.parse && p.ink);
    const have = new Set(state.book.map((p) => p.id));
    const added = pages.filter((p) => !have.has(p.id));
    state.book = [...added, ...state.book];
    persist();
    hint(`Imported ${added.length} page${added.length === 1 ? "" : "s"}${pages.length - added.length ? ` (${pages.length - added.length} already here)` : ""}.`);
  } catch { hint("That file isn't a spellbook export."); }
};

// ---------------------------------------------------------------------------
// the effects page
// ---------------------------------------------------------------------------
function headerLink(href, text, title) {
  const a = document.createElement("a");
  a.href = href; a.textContent = text; a.title = title; a.className = "navlink";
  $("header").appendChild(a);
}
function headerButton(id, text, title, onclick) {
  const b = document.createElement("button");
  b.id = id; b.textContent = text; b.title = title; b.onclick = onclick;
  $("header .spacer").before(b);
  return b;
}
if (FX_MODE) {
  document.title = "Inkbinder · Sigil effects";
  $("header h1").textContent = "Inkbinder · Effects";
  headerButton("replayBtn", "↻ Replay", "Play the last cast again (R)", () => { if (!fx?.replay()) hint("Strike a sigil first."); });
  headerButton("surpriseBtn", "🎲 Surprise", "Draw and cast a random sigil", surprise);
  headerLink(location.search.includes("fx") ? location.pathname : "/", "Drawing only", "The plain drawing demo, without effects");
  import("./fx.js").then((m) => {
    fx = m.createFx($("#stage"), { forceCanvas2D: new URLSearchParams(location.search).has("canvas2d") });
    hint(fx.renderer === "webgl" ? "Effects on (WebGL). Draw and Strike, or try 🎲 Surprise." : "Effects on (Canvas 2D fallback: this device has no WebGL).", 4500);
  }).catch((e) => { console.error(e); hint("The effects layer couldn't load on this device; the drawing demo still works."); });
  window.addEventListener("keydown", (e) => { if (e.key === "r" && !e.target.closest("select, input")) $("#replayBtn").click(); });
} else {
  headerLink(location.protocol === "file:" ? "?fx" : "/fx", "✨ Effects", "The same demo with procedural spell effects");
}
// Surprise: roll a random v1 sigil, draw it as ink at Arm size, and Strike it.
function surprise() {
  const spec = specFromAttributes(randomAttributes());
  const scale = (TUNE.armRadiusFrac * shortSide()) / outerRadius(spec);
  state.strokes = toScreenStrokes(sigilStrokes(spec), state.w / 2, state.h / 2, scale, { speed: 0.6, pressure: 0.55 });
  unseal(); draw();
  const res = read(state.strokes, { shortSide: shortSide() });
  if (res.ok) strike(res.heart.c, 0); else hint(res.reason);
}

syncForm();
renderBook();
syncLabel();
setInk(true);
resize();
