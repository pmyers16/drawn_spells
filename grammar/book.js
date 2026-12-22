// book.js — the tome. It lies open in front of you, and the right-hand page is where you draw. The
// ink is the Architects': nearly black, with something moving in it. When the page understands a
// mark, that mark takes the colour of what it has become. When the spell leaves, the ink lifts off
// and the page turns. Page units: the middle of the page is 0, half its height is 1.
import * as THREE from "three"; import { inkGeometry } from "./ink.js";
const { min, max, PI, exp, sin, random } = Math, { clamp } = THREE.MathUtils;
export const WIDE = 0.82, TINT = { ember: 0xc23a10, force: 0x5a4a3a, rime: 0x0f6f9c, gale: 0x2b8a78, volt: 0x1550e8, lumen: 0xb07c00, bloom: 0x33741f, span: 0x8a2f9e, silk: 0x5d6f95, gravity: 0x4a35c4, mark: 0x7a3b12, ink: 0x0a0b18 };
const rise = (u) => 0.055 * (1 - exp(-u * 7)) - 0.02 * max(0, u - 1.1) ** 2; // a page lifts out of the gutter and falls a little toward its edge
function paper(seed) { // parchment, painted once
  const w = 512, h = 624, c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); let a = seed; const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647); g.fillStyle = "#d9c7a0"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * 90, q = g.createRadialGradient(x, y, 0, x, y, r), d = rnd() < 0.55; q.addColorStop(0, d ? "rgba(120,82,40,.055)" : "rgba(255,244,214,.07)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(90,62,30,${0.03 + rnd() * 0.05})`; g.beginPath(); const x = rnd() * w, y = rnd() * h, t = rnd() * 6.3, l = 4 + rnd() * 14; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(t) * l * 0.5 + 3, y + sin(t) * l * 0.5, x + Math.cos(t) * l, y + sin(t) * l); g.stroke(); }
  for (const [x, y, r] of [[0, 0, 260], [w, 0, 230], [0, h, 250], [w, h, 280]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, "rgba(84,52,20,.30)"); q.addColorStop(1, "rgba(84,52,20,0)"); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const inkMaterial = (hue) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(hue) }, uK: { value: 1 }, uLive: { value: 0 }, uT: { value: 0 }, uGone: { value: 0 }, uGold: { value: 0 } }, vertexShader: `attribute vec3 aI; varying vec2 vS; varying vec3 vP; void main(){ vS = aI.xz; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 uC; uniform float uK, uLive, uT, uGone, uGold; varying vec2 vS; varying vec3 vP; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    void main(){ float d = abs(vS.x), g = n(vP.xy * 26.), edge = smoothstep(1., .62, d + (g - .5) * .35); if (uGone > 0.) edge *= smoothstep(uGone * 1.3 - .3, uGone * 1.3, n(vP.xy * 11.) + .02); float pool = smoothstep(.1, .8, d) * .25; vec3 c = uC * (.75 + pool); float fleck = smoothstep(.80, .95, n(vP.xy * 60. + vec2(uT * .5, -uT * .3))); c += (uC * 2.2 + .12) * fleck * (.35 + uLive); c = mix(c, vec3(.95, .62, .12), uGold * smoothstep(.45, .95, d)); c += vec3(1., .75, .25) * uGold * fleck * 1.2; c += uC * uLive * (1.3 + .5 * sin(uT * 3. - vS.y * 14.)); gl_FragColor = vec4(c, edge * uK * .95); }` });

export class Book {
  constructor(camera) {
    const B = (this.group = new THREE.Group()); camera.add(B); this.k = 0.25; this.t = 0; this.turning = 9; this.inks = []; const leather = new THREE.MeshStandardMaterial({ color: 0x3a1c12, roughness: 0.62 }), brass = new THREE.MeshStandardMaterial({ color: 0x7d5a28, roughness: 0.55, metalness: 0.6 }), edge = new THREE.MeshStandardMaterial({ color: 0xb59d72, roughness: 0.95 });
    const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); B.add(o); return o; }, W = WIDE * 2; for (const s of [-1, 1]) { box(W + 0.1, 2.16, 0.035, s * (W / 2 + 0.05), 0, -0.16, leather); box(W - 0.02, 2.0, 0.13, s * (W / 2 + 0.01), 0, -0.075, edge); for (const y of [-1, 1]) { box(0.2, 0.2, 0.045, s * (W + 0.02), y * 0.99, -0.158, brass); } } box(0.16, 2.16, 0.05, 0, 0, -0.17, leather);
    this.leaf = (s) => { const g = new THREE.PlaneGeometry(W, 2, 36, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + WIDE; p.setZ(i, rise(u)); p.setX(i, s * u); } if (s < 0) { g.index.array.reverse(); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); } g.computeVertexNormals(); return g; };
    const mat = (seed) => new THREE.MeshStandardMaterial({ map: paper(seed), roughness: 0.92, side: THREE.DoubleSide, emissive: 0x6b5a3c, emissiveIntensity: 0.55 }); this.right = new THREE.Mesh(this.leaf(1), mat(77)); this.left = new THREE.Mesh(this.leaf(-1), mat(1234)); B.add(this.right, this.left); this.flip = new THREE.Mesh(this.leaf(1), this.right.material); this.flip.visible = false; B.add(this.flip);
    this.page = new THREE.Group(); this.page.position.set(WIDE, 0, 0.004); B.add(this.page); const mk = (parent, hue, k) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), inkMaterial(hue)); m.visible = false; m.frustumCulled = false; m.renderOrder = 11; m.material.uniforms.uK.value = k; parent.add(m); return m; }; this.mk = mk; this.guide = mk(this.page, 0x5a3a1c, 0.6); this.spent = new THREE.Group(); this.spent.position.set(WIDE, 0, 0.006); this.flip.add(this.spent); this.lift = new THREE.Group(); this.page.add(this.lift);
    { const ring = Array.from({ length: 73 }, (_, i) => ({ x: 0.52 * sin((i / 36) * PI), y: 0.52 * Math.cos((i / 36) * PI) })), g = (this.faint = mk(this.page, 0x6b4a24, 0.34)); this.put(g, [ring, ...[0, 1, 2, 3].map((i) => { const a = (i * PI) / 2; return [{ x: 0.55 * sin(a), y: 0.55 * Math.cos(a) }, { x: 0.59 * sin(a), y: 0.59 * Math.cos(a) }]; })], 0.004); }
    B.traverse((o) => { if (o.isMesh && !o.material.isShaderMaterial) o.layers.enable(1); }); this.ray = new THREE.Raycaster(); this.solid = B.children.filter((o) => o.isMesh && o !== this.flip);
  }
  // where the tome lies: the whole spread when there's room, only the right page on a phone
  layout(camera) { const d = 1.25, h = d * Math.tan((camera.fov * PI) / 360), w = h * camera.aspect, one = (this.one = camera.aspect < 0.86); const k = (this.k = one ? min((w * 0.95) / WIDE, h * 0.5) : min(h * 0.48, (w * 0.95) / (2 * WIDE + 0.12))); this.group.scale.setScalar(k); this.tilt = 0.36; this.group.rotation.set(-this.tilt, 0, 0); this.group.position.set(one ? -k * WIDE : 0, -h + k * (one ? 1.08 : 1.07), -d); this.group.updateMatrixWorld(true); }
  // a point on the page, in the room
  world(x, y, up = 0) { this.group.updateWorldMatrix(true, false); return this.page.localToWorld(new THREE.Vector3(x, y, rise(x + WIDE) + up)); }
  get normal() { return new THREE.Vector3(0, 0, 1).transformDirection(this.page.matrixWorld); }
  // which point of the page is under the pointer? null if it isn't on the page
  hit(ndc, camera, loose = false) { this.group.updateWorldMatrix(true, true); this.ray.setFromCamera(ndc, camera); const o = this.page.worldToLocal(this.ray.ray.origin.clone()), d = this.page.worldToLocal(this.ray.ray.origin.clone().add(this.ray.ray.direction)).sub(o); let t = 0, x = 0, y = 0; for (let i = 0, z = 0.05; i < 4; i++) { t = (z - o.z) / d.z; x = o.x + d.x * t; y = o.y + d.y * t; z = rise(clamp(x + WIDE, 0, 2 * WIDE)); } if (t < 0) return null; if (!loose && (x < -WIDE || x > WIDE * 1.1 || Math.abs(y) > 1.07)) return null; return { x: clamp(x, -WIDE * 0.96, WIDE * 0.96), y: clamp(y, -0.96, 0.96) }; }
  over(ndc, camera) { this.ray.setFromCamera(ndc, camera); return this.ray.intersectObjects(this.solid, false).length > 0; }
  // how many screen pixels one page unit is, for the wet line
  scale(camera, h) { const a = this.world(0, -0.5).project(camera), b = this.world(0, 0.5).project(camera); return (Math.abs(a.y - b.y) * h) / 2; }
  put(m, strokes, w = 0.013) { m.geometry.dispose(); const s = (strokes || []).filter((q) => q.length > 1); m.visible = s.length > 0; m.geometry = m.visible ? inkGeometry(s, w, (x) => rise(x + WIDE)) : new THREE.BufferGeometry(); }
  // faint lines to trace, and a dot that runs along them in the order a pen would
  trace(strokes) {
    this.put(this.guide, strokes, 0.008); const s = (strokes || []).filter((q) => q.length > 1); this.path = null; if (!s.length) return; this.path = []; this.walk = -0.35; let t = 0; for (const q of s) { let l = 0; const at = q.map((p, i) => (i ? (l += Math.hypot(p.x - q[i - 1].x, p.y - q[i - 1].y)) : 0)), T = max(0.18, l / 1.15); this.path.push({ q, at, l, t, T }); t += T + 0.22; } this.round = t + 1.1;
    if (!this.nib) { this.nib = new THREE.Mesh(new THREE.CircleGeometry(0.024, 20), new THREE.MeshBasicMaterial({ color: 0x8a3512, transparent: true, depthWrite: false })); this.nib.renderOrder = 12; this.page.add(this.nib); this.still = matchMedia("(prefers-reduced-motion: reduce)"); }
  }
  runs(dt) {
    if (!this.nib) return; this.nib.visible = false; if (!this.path || this.still.matches) return; this.walk = this.walk + dt; if (this.walk > this.round) this.walk = -0.35; const s = this.path.find((o) => this.walk >= o.t && this.walk <= o.t + o.T); if (!s) return; const d = ((this.walk - s.t) / s.T) * s.l; let i = 1; while (i < s.at.length - 1 && s.at[i] < d) i++; const a = s.q[i - 1], b = s.q[i], k = clamp((d - s.at[i - 1]) / (s.at[i] - s.at[i - 1] || 1), 0, 1), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k; this.nib.visible = true; this.nib.position.set(x, y, rise(x + WIDE) + 0.006);
  }
  // every glyph the page has read gets its own colour
  ink(strokes, S) {
    for (const m of this.inks) { this.page.remove(m); m.geometry.dispose(); } this.inks = []; const left = new Set(strokes), add = (list, hue, live) => { if (!list.length) return; const m = this.mk(this.page, hue, 1); this.put(m, list); m.material.uniforms.uLive.value = live; m.live = live; m.material.uniforms.uGold.value = S?.flaw?.master ? 1 : 0; this.inks.push(m); list.forEach((s) => left.delete(s)); };
    if (S?.stage === "ready") { add([S.ring, ...S.rings], TINT[S.core], 0.5); for (const c of S.cores) add(c.lines, TINT[c.core], 0.6); } if (S) add([...new Set(S.marks.flatMap((m) => m.d.map((d) => S.strokes[d.src])))].filter((q) => q && left.has(q)), S.core ? TINT.mark : TINT.ink, S.core ? 0.45 : 0); if (left.size) add([...left], TINT.ink, 0);
  }
  // the ink leaves; the page turns over with the ghost of the drawing on it
  release(strokes, S) { const move = [...this.inks]; for (const m of move) { this.page.remove(m); this.lift.add(m); m.material.uniforms.uLive.value = 1.6; } this.inks = []; this.lifting = 0; this.turning = -0.18; for (const c of [...this.spent.children]) { this.spent.remove(c); c.geometry.dispose(); } const g = this.mk(this.spent, 0x6b5030, 0.32); this.put(g, strokes); void S; }
  step(dt) {
    this.t += dt; this.runs(dt); for (const m of [...this.inks, this.guide, ...this.lift.children]) m.material.uniforms.uT.value = this.t;
    if (this.lift.children.length) { this.lifting += dt; const k = this.lifting / 0.5; for (const m of [...this.lift.children]) { m.material.uniforms.uGone.value = clamp(k, 0.001, 1); m.position.z = 0.35 * k * k; if (k >= 1) { this.lift.remove(m); m.geometry.dispose(); } } }
    this.turning += dt; const k = clamp(this.turning / 0.62, 0, 1), e = k * k * (3 - 2 * k); this.flip.visible = this.turning < 0.62; if (this.flip.visible) { this.flip.rotation.y = -PI * e; this.flip.position.z = 0.012 + 0.02 * sin(PI * e); }
  }
  // the left page's place on the screen, for the writing on it
  leftRect(camera, w, h) { this.group.updateWorldMatrix(true, true); const P = [[-2 * WIDE + 0.12, 0.93], [-0.12, 0.93], [-2 * WIDE + 0.12, -0.93], [-0.12, -0.93]].map(([x, y]) => { const v = this.group.localToWorld(new THREE.Vector3(x, y, 0.05)).project(camera); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h]; }); return { x: max(P[0][0], P[2][0]), y: P[0][1], w: min(P[1][0], P[3][0]) - max(P[0][0], P[2][0]), h: P[2][1] - P[0][1] }; }
}
void random;
