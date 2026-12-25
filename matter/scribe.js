// scribe.js: drawing a sigil straight onto whatever you point at. Time stops, the camera turns to face the surface, and the ink goes where the pen goes.
import * as THREE from "three"; import { turn, back } from "./world.js"; import { compose } from "./ink/spell.js"; import { ring, GLYPH, MARK } from "./ink/glyphs.js"; import { spell, speedOf, usual, SAY } from "./spells.js";
const $ = (id) => document.getElementById(id), R0 = 0.52, SEE = 0.92, { hypot, max, min, tan, PI } = Math, add = (a, b, k) => a.map((v, i) => v + b[i] * k), LOOK = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion();
const HELP = [...["force", "gravity", "rime", "bloom", "volt", "lumen", "silk", "gale", "span"].map((k) => [SAY[k], () => GLYPH[k]()]), ["Goes this way", () => MARK.arrow(0), 1], ["Reversed", () => MARK.inward(0), 1], ["This object", () => MARK.loop(345), 1], ["Lasts longer", () => MARK.coil(20), 1], ["Again", () => MARK.bead(0), 1], ["Waits", () => MARK.sill(), 1], ["Stronger", () => [ring(0.6)], 1]];
export class Scribe {
  /** done(make): called with what to add to the world */
  constructor(view, canvas, done, leave) {
    Object.assign(this, { view, canvas, done, leave, on: false, strokes: [], wet: null, lines: [], reach: 0.8, mode: "click", past: [] }); try { this.mode = localStorage.getItem("mode") || "click"; this.past = JSON.parse(localStorage.getItem("hand") || "[]"); } catch {}
    const spot = (e) => this.spot(e.clientX, e.clientY, e.timeStamp, e.pressure), holds = (e) => this.mode === "hold" || e.pointerType !== "mouse";
    canvas.addEventListener("pointerdown", (e) => { if (!this.on || e.button || this.t < 1) return; e.preventDefault(); if (this.wet) { if (!holds(e)) { this.more(e); this.lift(); } return; } const q = spot(e); if (!q) return; try { canvas.setPointerCapture(e.pointerId); } catch {} this.wet = [q]; this.wet.id = e.pointerId; this.lines.push({ pts: [this.stick(q)] }); this.told(); });
    addEventListener("pointermove", (e) => { if (this.wet && e.pointerId === this.wet.id) { this.more(e); this.inked(); } }); for (const k of ["pointerup", "pointercancel"]) addEventListener(k, (e) => { if (this.wet && e.pointerId === this.wet.id && holds(e)) this.lift(); });
    $("cast").onclick = () => this.cast(); $("unline").onclick = () => this.undo(); $("wipe").onclick = () => { this.strokes = []; this.lines = []; this.wet = null; this.read(); }; $("quit").onclick = () => this.stop(); $("less").onclick = () => this.size(1 / 1.25); $("more").onclick = () => this.size(1.25); $("pen").onclick = () => { this.mode = this.mode === "click" ? "hold" : "click"; if (this.wet) this.lift(); try { localStorage.setItem("mode", this.mode); } catch {} this.told(); };
    $("key").replaceChildren(...HELP.map(([n, f, rim]) => { const d = document.createElement("div"), c = document.createElement("canvas"); c.width = c.height = 96; const x = c.getContext("2d"), S = f(), P = S.flat(), mx = P.map((q) => q.x), my = P.map((q) => q.y), cx = (max(...mx) + min(...mx)) / 2, cy = (max(...my) + min(...my)) / 2, k = !rim ? 74 : n === "Waits" ? 50 : n === "Stronger" ? 62 : 128, whole = n === "Waits" || n === "Stronger"; x.setTransform(k, 0, 0, -k, 48 - (whole ? 0 : cx * k), n === "Waits" ? 42 : 48 + (whole ? 0 : (cy - 0.06) * k)); x.lineCap = x.lineJoin = "round"; const line = (s, w, col) => { x.strokeStyle = x.fillStyle = col; x.lineWidth = w; x.beginPath(); s.forEach((q, i) => (i ? x.lineTo(q.x, q.y) : x.moveTo(q.x, q.y))); if (s.every((q) => hypot(q.x - s[0].x, q.y - s[0].y) < 0.03)) { x.beginPath(); x.arc(s[0].x, s[0].y, 6 / k, 0, 7); x.fill(); } else x.stroke(); }; if (rim) line(ring(), 2.6 / k, "#a99bb8"); for (const s of S) line(s, 4.6 / k, "#241d2b"); d.append(c, n); return d; }));
  }
  /** hit: { block, at, n } in the world */
  start(world, hit, view) {
    this.world = world; const p = hit.block?.part || null, up = Math.abs(hit.n[1]) > 0.75 ? new THREE.Vector3().subVectors(LOOK.fromArray(hit.at), this.view.cam.position).toArray() : [0, 1, 0], d = up.reduce((s, v, i) => s + v * hit.n[i], 0), v0 = add(up, hit.n, -d), l = hypot(...v0) || 1, v = v0.map((x) => x / l), n = hit.n, u = [v[1] * n[2] - v[2] * n[1], v[2] * n[0] - v[0] * n[2], v[0] * n[1] - v[1] * n[0]];
    const inn = (o) => (p ? back(p.q, o) : o); this.own = { at: inn(p ? hit.at.map((x, i) => x - p.t[i]) : hit.at), u: inn(u), v: inn(v), n: inn(n) }; Object.assign(this, { on: true, t: 0, out: false, block: hit.block, at: hit.at, u, v, n, strokes: [], lines: [], wet: null, was: { p: this.view.cam.position.clone(), q: this.view.cam.quaternion.clone(), near: this.view.cam.near } }); this.view.orbit.enabled = false; this.view.pose = (c) => this.look(c); document.body.classList.add("scribing"); this.round(); this.read(); void view;
  }
  get part() { return this.block?.part || null; }
  /** the surface may be moving, slowly, while it's drawn on. The page goes with it */
  follow() { const p = this.part, { own } = this; if (!p) return; let { t, q } = p; const o = p.old, k = this.view.part ?? 1; if (o && !p.still && !p.rooted && k < 1) { t = t.map((v, i) => o.t[i] + (v - o.t[i]) * k); const s = o.q.reduce((a, v, i) => a + v * q[i], 0) < 0 ? -1 : 1, m = q.map((v, i) => o.q[i] + (v * s - o.q[i]) * k), l = hypot(...m); q = m.map((v) => v / l); } this.at = turn(q, own.at).map((v, i) => v + t[i]); this.u = turn(q, own.u); this.v = turn(q, own.v); this.n = turn(q, own.n); }
  size(k) { const r = max(0.35, min(3, this.reach * k)); if (r === this.reach) return; this.reach = r; this.lines = this.strokes.map((s) => ({ pts: s.map((q) => this.stick(q)) })); if (this.wet) this.lines.push({ pts: this.wet.map((q) => this.stick(q)) }); this.round(); this.read(); }
  round() { this.edge = { faint: true, pts: ring().map((q) => this.stick(q)) }; }
  far(c) { return ((this.reach / R0) * SEE) / tan((c.fov * PI) / 360) / min(1, c.aspect); }
  look(c) {
    if (this.on && this.block && !this.part) this.stop(); if (this.on) { this.follow(); this.preview(); }
    const now = performance.now(), dt = min(0.05, (now - (this.clock || now)) / 1000); this.clock = now; this.t = min(1, this.t + dt * 2.6); const k = (this.out ? 1 - this.t : this.t), e = k * k * (3 - 2 * k), to = LOOK.fromArray(add(this.at, this.n, this.far(c))), q = Q.setFromRotationMatrix(M.makeBasis(new THREE.Vector3(...this.u), new THREE.Vector3(...this.v), new THREE.Vector3(...this.n)));
    c.position.lerpVectors(this.was.p, to, e); c.quaternion.slerpQuaternions(this.was.q, q, e); c.near = this.was.near + (max(0.1, this.far(c) - 1.1) - this.was.near) * (k > 0.98 ? 1 : 0); c.updateProjectionMatrix(); if (this.out && this.t >= 1) { this.view.pose = null; this.view.orbit.enabled = true; c.near = this.was.near; c.updateProjectionMatrix(); this.clock = 0; }
  }
  /** where on the sheet a pointer is, in page units */
  spot(x, y, t, p) { const b = this.canvas.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.view.cam); const o = r.ray.origin.toArray(), d = r.ray.direction.toArray(), dn = d.reduce((s, v, i) => s + v * this.n[i], 0); if (Math.abs(dn) < 1e-4) return null; const k = this.at.reduce((s, v, i) => s + (v - o[i]) * this.n[i], 0) / dn, q = add(o, d, k).map((v, i) => v - this.at[i]), f = R0 / this.reach; return { x: q.reduce((s, v, i) => s + v * this.u[i], 0) * f, y: q.reduce((s, v, i) => s + v * this.v[i], 0) * f, p: p || 0.5, t }; }
  /** find the surface under a point of the sheet, and stick to it. Off the edge, ink hangs in the air beside the thing */
  stick(q) {
    const k = this.reach / R0, p = this.part, { own } = this, P = add(add(add(own.at, own.u, q.x * k), own.v, q.y * k), own.n, 0.7), out = (v) => (p ? turn(p.q, v) : v), hit = this.world.along(p ? out(P).map((v, i) => v + p.t[i]) : P, out(own.n).map((v) => -v)), ok = hit.far < 1.5 && (p ? hit.block?.part === p : !hit.block); return { b: p ? (ok ? hit.block : this.block) : null, l: add(P, own.n, -(ok ? hit.far - 0.045 : 0.66)), n: own.n };
  }
  more(e) { const l = e.getCoalescedEvents?.(); for (const q of l?.length ? l : [e]) { const p = this.spot(q.clientX, q.clientY, q.timeStamp, q.pressure), w = this.wet[this.wet.length - 1]; if (p && hypot(p.x - w.x, p.y - w.y) > 0.004) { this.wet.push(p); this.lines[this.lines.length - 1].pts.push(this.stick(p)); } } }
  lift() { const s = this.wet; this.wet = null; if (!s) return; if (s.length < 2) { s.push({ ...s[0], x: s[0].x + 0.001, t: s[0].t + 1 }); const o = s[0], d = 0.012; this.lines[this.lines.length - 1].pts = [[-d, 0], [d, 0], [0, d], [0, -d], [-d, 0]].map(([x, y]) => this.stick({ x: o.x + x, y: o.y + y })); } this.strokes.push(s); this.read(); }
  undo() { if (this.wet) { this.wet = null; this.lines.pop(); } else if (this.strokes.length) { this.strokes.pop(); this.lines.pop(); } this.read(); }
  inked() { this.view.inks.set("draft", [this.edge, ...this.lines], 0.013 * (this.reach / R0)); }
  read() {
    this.inked(); const S = this.strokes.length ? compose(this.strokes.map((s) => s.map((q) => ({ ...q }))), { usual: usual(this.past, speedOf(this.strokes)) }) : null; this.S = S; const r = (this.said = spell(S, { ring: this.reach, thing: !!this.part, lender: (t) => this.lender(t) }));
    $("reads").textContent = r.words; $("frets").textContent = [r.warn, ...(r.hand || []).slice(0, 2)].filter(Boolean).join(" "); this.lit = r.ok && r.make.self ? this.block : null; this.preview(); this.told();
  }
  preview() { const m = this.said?.ok && this.said.make; this.view.inks.draft = m && (!m.self || m.point) ? { mid: m.self ? this.world.middle(this.part) : add(this.at, this.n, m.reach * (m.point ? 0.15 : 0.55)), reach: m.reach, k: 0.4, dir: this.way(m.dir), flow: 3, tint: m.tint } : null; }
  /** what an arrow points at, from here along the surface. With no arrow, whatever is nearest */
  lender(t) {
    const { world, part } = this; if (t === null) { let best = null, m = 9; for (const p of world.parts) if (p !== part) for (const b of p.blocks) { const d = hypot(...world.where(b).map((v, i) => v - this.at[i])); if (d < m) { m = d; best = b; } } return best; }
    const d = this.way([Math.sin(t), Math.cos(t), 0]); let best = null, far = 30; for (const [o, h] of [[0.25, 0], [-0.3, 0], [0.9, 0], [0.5, -0.8], [0.5, 0.8]]) { const side = this.way([-Math.cos(t), Math.sin(t), 0]), r = world.along(add(add(this.at, this.n, o), side, h), d, part); if (r.block && r.far < far) { far = r.far; best = r.block; } } return best;
  }
  way(d) { return add(add(this.u.map((v) => v * d[0]), this.v, d[1]), this.n, d[2]); }
  told() { $("cast").disabled = !this.said?.ok || !!this.wet; $("unline").disabled = $("wipe").disabled = !this.strokes.length && !this.wet; $("pen").textContent = this.mode === "click" ? "Pen: click to start and stop" : "Pen: hold to draw"; }
  /** the block under the middle of the core keeps the spell if the thing breaks */
  heart() { const l = this.S.cores.flatMap((c) => c.lines.flat()), xs = l.map((q) => q.x), ys = l.map((q) => q.y), q = this.stick({ x: (max(...xs) + min(...xs)) / 2, y: (max(...ys) + min(...ys)) / 2 }); return q.b || this.block; }
  cast() {
    if (this.wet) this.lift(); if (!this.said?.ok) return; const s = speedOf(this.strokes); this.past = [...this.past, s].slice(-24); try { localStorage.setItem("hand", JSON.stringify(this.past)); } catch {}
    const m = this.said.make; this.done({ ...m, block: this.part ? this.heart() : null, at: this.at, u: this.u, v: this.v, n: this.n, dir: this.way(m.dir), ink: { lines: [this.edge, ...this.lines], wide: 0.013 * (this.reach / R0) } }); this.stop();
  }
  stop() { if (!this.on) return; this.on = false; this.lit = null; this.wet = null; this.view.inks.draft = null; this.view.inks.drop("draft"); document.body.classList.remove("scribing"); this.out = true; this.t = 1 - this.t; const c = this.view.cam; c.near = this.was.near; c.updateProjectionMatrix(); this.leave?.(); }
}
