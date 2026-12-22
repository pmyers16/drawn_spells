// arcs.js — lightning, drawn. Each stroke is a jagged line of quads turned to face you, broken again
// every few hundredths of a second for as long as it lasts, with thinner branches that go nowhere.
import * as THREE from "three";
const MAX = 1400, { random, min, max } = Math, A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), E = new THREE.Vector3(), N = new THREE.Vector3();
export class Arcs {
  constructor(scene) {
    const g = (this.g = new THREE.BufferGeometry()); this.p = new Float32Array(MAX * 12); this.s = new Float32Array(MAX * 8); const ix = []; for (let i = 0; i < MAX; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(ix); g.setAttribute("position", new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("aS", new THREE.BufferAttribute(this.s, 2).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `attribute vec2 aS; varying vec2 v; void main(){ v = aS; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`, fragmentShader: `varying vec2 v; void main(){ float d = abs(v.x), core = smoothstep(.24, .06, d), glow = pow(1. - min(1., d), 3.); gl_FragColor = vec4((vec3(.34, .52, 1.5) * glow * 1.1 + vec3(2.6, 3., 4.2) * core) * v.y, 1.); }` })); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m); this.list = []; this.light = { k: 0, p: [0, 0, 0] };
  }
  add(a, b, k = 1, life = 0) { this.list.push({ a, b, k, t: 0, life: life || 0.16 + 0.16 * min(1.2, k), re: 0, lines: [] }); if (this.list.length > 40) this.list.shift(); if (k > 0.3) { this.light.k = max(this.light.k, k); this.light.p = b; } }
  jag(a, b, rough, w, out, depth) { // break the line in half, and each half again
    let P = [new THREE.Vector3(...a), new THREE.Vector3(...b)]; const L = P[0].distanceTo(P[1]), n = L > 4 ? 5 : L > 1.2 ? 4 : 3; let r = L * rough; for (let i = 0; i < n; i++) { const Q = [P[0]]; for (let j = 1; j < P.length; j++) { const m = P[j - 1].clone().lerp(P[j], 0.4 + 0.2 * random()); m.x += (random() - 0.5) * r; m.y += (random() - 0.5) * r * 0.7; m.z += (random() - 0.5) * r; Q.push(m, P[j]); } P = Q; r *= 0.54; } out.push({ P, w });
    if (depth > 0 && L > 0.9) for (let i = 0; i < (L > 4 ? 4 : 1); i++) { const j = 1 + ((random() * (P.length - 2)) | 0), q = P[j], d = b.map((e, k) => (e - a[k]) * (0.1 + 0.16 * random()) + (random() - 0.5) * L * 0.24); this.jag(q.toArray(), [q.x + d[0], max(0.02, q.y + d[1]), q.z + d[2]], rough * 1.2, w * 0.42, out, 0); }
  }
  step(dt, camera) {
    let n = 0; const p = this.p, s = this.s; camera.getWorldPosition(E); for (const o of this.list) {
      o.t += dt; if (o.t > o.life) continue; if (o.t >= o.re) { o.re = o.t + 0.045; o.lines = []; this.jag(o.a, o.b, 0.2, 0.17 * (0.5 + 0.5 * o.k), o.lines, 1); } const f = (1 - (o.t / o.life) ** 2) * (0.75 + 0.5 * random()) * min(1.25, 0.35 + o.k);
      for (const { P, w } of o.lines) for (let i = 1; i < P.length && n < MAX; i++) { A.copy(P[i - 1]); B.copy(P[i]); D.subVectors(B, A); N.subVectors(E, A).cross(D).normalize().multiplyScalar(w * 0.5 * min(1.6, 0.35 + E.distanceTo(A) * 0.09)); const k = n * 12, j = n * 8, u = f * (w < 0.06 ? 0.7 : 1); p[k] = A.x - N.x; p[k + 1] = A.y - N.y; p[k + 2] = A.z - N.z; p[k + 3] = A.x + N.x; p[k + 4] = A.y + N.y; p[k + 5] = A.z + N.z; p[k + 6] = B.x - N.x; p[k + 7] = B.y - N.y; p[k + 8] = B.z - N.z; p[k + 9] = B.x + N.x; p[k + 10] = B.y + N.y; p[k + 11] = B.z + N.z; s[j] = -1; s[j + 1] = u; s[j + 2] = 1; s[j + 3] = u; s[j + 4] = -1; s[j + 5] = u; s[j + 6] = 1; s[j + 7] = u; n++; }
    }
    this.list = this.list.filter((o) => o.t <= o.life); this.g.setDrawRange(0, n * 6); this.g.attributes.position.needsUpdate = this.g.attributes.aS.needsUpdate = n > 0; this.light.k = max(0, this.light.k - dt * 5);
  }
}
