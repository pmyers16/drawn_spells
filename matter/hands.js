// hands.js: what the visitor does with things and with the view. Turning, coming closer, pointing at what's behind something else,
// and picking things up. None of this is magic, and nothing in the engine depends on it.
import * as THREE from "three"; import { turn, back } from "./world.js"; const $ = (id) => document.getElementById(id), { hypot, max, min, abs, sin, cos, PI } = Math, UP = new THREE.Vector3(0, 1, 0);

/** looking round. A trackpad swipe or the arrow keys turn, a pinch or a mouse wheel comes closer */
export class Eyes {
  constructor(view, canvas) {
    Object.assign(this, { view, held: null, keys: new Set(), glide: null, kind: "", last: 0 }); const o = view.orbit; o.minDistance = 1.2; o.maxDistance = 40; o.rotateSpeed = 1.1;
    canvas.addEventListener("wheel", (e) => {
      if (view.pose) return; e.preventDefault(); e.stopImmediatePropagation(); const now = performance.now(); if (now - this.last > 200) this.kind = !e.ctrlKey && !e.deltaX && (e.deltaMode || abs(e.deltaY) >= 90) ? "wheel" : "pad"; this.last = now; const k = e.deltaMode ? 30 : 1;
      if (this.held?.(e.deltaY * k)) return; if (e.ctrlKey) this.zoom(Math.exp(e.deltaY * 0.012)); else if (this.kind === "wheel") this.zoom(Math.exp(e.deltaY * k * 0.0012)); else if (e.shiftKey) this.slide(e.deltaX * 0.006, e.deltaY * 0.006); else this.turn(e.deltaX * 0.0045, e.deltaY * 0.0045);
    }, { capture: true, passive: false });
    for (const b of document.querySelectorAll("#eyes [data-go]")) { const go = b.dataset.go; b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.keys.add(go); }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, () => this.keys.delete(go)); b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); this.step(go, 0.25); } }); }
    addEventListener("blur", () => this.keys.clear());
  }
  turn(a, b) { const { cam, orbit } = this.view, s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target)); s.theta += a; s.phi = max(0.04, min(orbit.maxPolarAngle, s.phi + b)); cam.position.setFromSpherical(s).add(orbit.target); this.glide = null; }
  zoom(k) { const { cam, orbit } = this.view, d = cam.position.clone().sub(orbit.target), l = max(orbit.minDistance, min(orbit.maxDistance, d.length() * k)); cam.position.copy(orbit.target).add(d.setLength(l)); this.glide = null; }
  slide(x, z) { const { cam, orbit } = this.view, f = orbit.target.clone().sub(cam.position).setY(0); if (f.lengthSq() < 1e-6) f.copy(cam.up).setY(0).lengthSq() || f.set(0, 0, -1); f.normalize(); const r = f.clone().cross(UP), k = max(0.4, cam.position.distanceTo(orbit.target) / 9), m = r.multiplyScalar(x * k).addScaledVector(f, -z * k), t = orbit.target.clone().add(m); if (max(abs(t.x), abs(t.z)) > 18) return; orbit.target.copy(t); cam.position.add(m); this.glide = null; }
  /** come and look at a point. from: which way to look from, or as now */
  see(p, far = 7, from = null) { const { cam, orbit } = this.view, to = new THREE.Vector3(...p), d = from ? new THREE.Vector3(...from) : cam.position.clone().sub(orbit.target); if (!from) { d.normalize(); d.y = max(0.35, d.y); } this.glide = { t: 0, a: orbit.target.clone(), b: to, p: cam.position.clone(), q: to.clone().add(d.setLength(far)) }; }
  step(go, s) { const k = s * 1.7; ({ left: () => this.turn(-k, 0), right: () => this.turn(k, 0), up: () => this.turn(0, -k * 0.7), down: () => this.turn(0, k * 0.7), in: () => this.zoom(Math.exp(-s * 1.4)), out: () => this.zoom(Math.exp(s * 1.4)), west: () => this.slide(-s * 6, 0), east: () => this.slide(s * 6, 0), north: () => this.slide(0, -s * 6), south: () => this.slide(0, s * 6) })[go]?.(); }
  frame(dt) { if (this.view.pose) return; for (const k of this.keys) this.step(k, dt); const g = this.glide; if (g) { g.t = min(1, g.t + dt * 2.2); const e = g.t * g.t * (3 - 2 * g.t); this.view.orbit.target.lerpVectors(g.a, g.b, e); this.view.cam.position.lerpVectors(g.p, g.q, e); if (g.t >= 1) this.glide = null; } }
}

/** pointing and carrying */
export class Hands {
  /** say(words): tell the visitor. before(): keep the world as it was, so it can be undone */
  constructor(view, { say, before, forget, facing }) {
    Object.assign(this, { view, say, before, forget, facing, deep: 0, many: 1, mouse: null, load: null }); const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 65 }, (_, i) => new THREE.Vector3(cos((i / 32) * PI), sin((i / 32) * PI), 0))); this.mark = new THREE.Group(); for (const [k, c, o] of [[1.035, 0x241d2b, 0.55], [1, 0xe6dcff, 1]]) { const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false })); l.scale.setScalar(k); this.mark.add(l); } const pin = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 0.6)]), new THREE.LineBasicMaterial({ color: 0xe6dcff, transparent: true, depthTest: false })); this.mark.add(pin); this.mark.traverse((o) => { o.renderOrder = 9; o.frustumCulled = false; o.layers.set(1); }); this.mark.visible = false; view.inks.scene.add(this.mark);
  }
  ray(x, y) { const b = $("room").getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.view.cam); return { o: r.ray.origin.toArray(), d: r.ray.direction.toArray() }; }
  /** what's under the pointer, as deep as the visitor has asked to look */
  pick(o, d) { const l = this.world.layers(o, d); this.many = l.length; return l[min(this.deep, l.length - 1)] || { far: Infinity, block: null }; }
  through() { this.deep = this.many > 1 ? (this.deep + 1) % this.many : 0; this.aim(); }
  aim() {
    const { mark } = this, box = $("room"), mouse = this.mouse || [box.clientWidth / 2, box.clientHeight * 0.45], tool = $("tool").value; let n = "Look through"; mark.visible = false;
    if (!this.view.pose && !this.load) { const { o, d } = this.ray(...mouse), hit = tool === "throw" ? { ...this.world.along(o, d) } : this.pick(o, d); if (tool === "throw") this.many = 1; if (hit.far < 60) { const at = o.map((v, i) => v + d[i] * hit.far), f = this.facing(hit, at); mark.visible = !!this.mouse || this.deep > 0; mark.position.set(...at.map((v, i) => v + f[i] * 0.03)); mark.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...f)); mark.scale.setScalar(tool === "sigil" ? this.ring() : 0.3); this.spot = { at, hit }; } if (this.many > 1 && tool !== "throw") n = `Look through: ${min(this.deep, this.many - 1) + 1} of ${this.many}`; }
    const b = $("deep").firstChild; if (b.data !== `${n} `) b.data = `${n} `;
  }
  // ---------------------------------------------------------------- carrying
  /** take hold of a piece. What's inside it comes too, water and all */
  take(x, y) {
    const { world } = this, { o, d } = this.ray(x, y), hit = this.pick(o, d), p = hit.block?.part; if (!p) { this.say("That's the floor. Click a thing to pick it up."); return; } this.before(); const at = o.map((v, i) => v + d[i] * hit.far), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const b of p.blocks) for (let a = 0; a < 3; a++) { lo[a] = min(lo[a], b.l[a]); hi[a] = max(hi[a], b.l[a]); }
    const inside = (q, e) => { const l = back(p.q, q.map((v, i) => v - p.t[i])); return [0, 1, 2].every((a) => l[a] > lo[a] - (a === 1 ? 0.3 : -e) && l[a] < hi[a] + (a === 1 ? 0.6 : -e)); }, with_ = p.blocks.length > 8 ? world.parts.filter((q) => q !== p && !q.rooted && q.blocks.length < p.blocks.length && inside(world.middle(q), 0.2)) : [], drops = []; if (p.blocks.length > 8) for (let i = 0; i < world.water.n; i++) if (inside([world.water.x[i * 3], world.water.x[i * 3 + 1], world.water.x[i * 3 + 2]], 0)) drops.push(i);
    const h = min(at[1], this.view.cam.position.y - 1.5); this.load = { p, all: new Set([p, ...with_]), drops, h, from: this.flat(o, d, h), mid: world.middle(p), start: world.middle(p), y0: world.middle(p)[1], lift: 0, ok: null, bad: false, moved: false, x, y }; $("higher").disabled = $("lower").disabled = p.rooted; this.view.orbit.enabled = false; this.mark.visible = false; document.body.classList.add("carrying"); this.say(p.rooted ? "Move it, then click to put it down. Q and E turn it." : "Move it, then click to put it down. Scroll to raise it, Q and E to turn it.");
  }
  flat(o, d, h) { const t = d[1] < -0.03 ? min(45, (h - o[1]) / d[1]) : 45; return [o[0] + d[0] * t, o[2] + d[2] * t]; }
  drag(x, y) { const L = this.load; if (!L) return; const { o, d } = this.ray(x, y), q = this.flat(o, d, L.h); L.want = [L.start[0] + q[0] - L.from[0], L.start[2] + q[1] - L.from[1]].map((v) => max(-18, min(18, v))); if (hypot(x - L.x, y - L.y) > 7) L.moved = true; }
  raise(k) { const L = this.load; if (!L) return false; if (!L.p.rooted) L.lift = max(0, min(14, L.lift + k)); return true; }
  spin(a) { const L = this.load; if (L) this.world.shift([...L.all], L.drops, [0, 0, 0], a, this.world.middle(L.p)), (L.again = true); }
  frame() {
    if (!this.world) return; const L = this.load; if (!L) { this.aim(); return; } const { world } = this, m = world.middle(L.p), want = L.want || [m[0], m[2]], put = (y) => { const c = world.middle(L.p); world.shift([...L.all], L.drops, [want[0] - c[0], y - c[1], want[1] - c[2]], 0); }; if (L.want || L.again || L.was !== L.lift) {
      L.was = L.lift; L.again = false; if (L.p.rooted) put(L.y0); else { let low = 9e9; const c = world.middle(L.p); for (const b of L.p.blocks) { const e = [0, 1, 2].reduce((s, a) => s + abs(turn(L.p.q, [a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0])[1]), 0) * b.s * 0.5; low = min(low, world.where(b)[1] - c[1] - e); } let y = L.lift - low + 0.01; put(y); for (let i = 0; i < 90 && world.meets(L.p, L.all); i++) put((y += 0.125)); }
      L.bad = world.meets(L.p, L.all); if (!L.bad) L.ok = { mid: world.middle(L.p), q: [...L.p.q] }; L.want = null; }
  }
  drop() {
    const L = this.load; if (!L) return; const { world } = this; if (L.bad) { this.say("Something's in the way there."); return; } this.let(); for (const p of L.all) if (!p.rooted) { p.body.setLinvel({ x: 0, y: 0, z: 0 }, true); p.body.setAngvel({ x: 0, y: 0, z: 0 }, true); p.v = [0, 0, 0]; p.w = [0, 0, 0]; p.still = false; } for (const p of world.parts) if (!p.rooted) { p.body.wakeUp(); p.still = false; } world.laws.version++; this.say("");
  }
  let() { this.load = null; this.deep = 0; this.view.orbit.enabled = true; document.body.classList.remove("carrying"); }
  cancel() { if (!this.load) return; this.let(); this.forget(); this.say(""); }
}
