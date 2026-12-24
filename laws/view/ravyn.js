// ravyn.js: Ravyn herself, ready for the game. Load her, tell her what to cast and how big it is, and step her forward.
import * as THREE from "three"; import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, { min, max, abs, sin, PI } = Math, clamp = (x, a = 0, b = 1) => min(max(x, a), b), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
export const LAWS = { Gravity: [0.30, 0.10, 0.92], Stone: [1, 0.30, 0.05], Life: [0.10, 0.80, 0.12], Pressure: [1, 0.06, 0.03], Void: [0.85, 0.07, 0.75], Space: [0.04, 0.58, 1], Chaos: [1, 0.80, 0.10], Lightning: [0.50, 0.62, 1] };
const FPS = 24, START = { raise: 1, lower: 111 }, MARK = { ready: 1, out: 34, scoop: 48, full: 67, held: 76, end: 104 };
const INK = [[1, 0], [12, 0], [30, 0.42], [46, 0.66], [60, 1], [77, 1], [97, 0], [104, 0]], along = (T, x) => { for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return mix(T[i - 1][1], T[i][1], smooth(T[i - 1][0], T[i][0], x)); return T[T.length - 1][1]; };

// ---- strips that hang: her skirt and her hair. Points on strings, pushed out of round shapes, turned back into bones.
class Hang {
  constructor(root, chains, balls, o) {
    this.o = o; this.C = chains.length; this.K = chains[0].bones.length; this.n = this.K + 1; const at = (n) => root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
    this.bones = chains.map((c) => c.bones.map(at)); this.hold = at(o.hold); this.P0 = chains.map((c) => c.pts.map((p) => new V3(...p))); const inv = this.hold.matrixWorld.clone().invert(); this.home = this.P0.map((c) => c.map((p) => p.clone().applyMatrix4(inv)));
    this.L = this.P0.map((c) => c.slice(1).map((p, k) => p.distanceTo(c[k]))); this.P = this.P0.map((c) => c.map((p) => p.clone())); this.O = this.P0.map((c) => c.map((p) => p.clone())); this.G = this.P0.map((c) => c.map((p) => p.clone())); this.Gp = this.P0.map((c) => c.map((p) => p.clone()));
    this.balls = balls.map(([b, x, y, z, r]) => { const bone = at(b), p = new V3(x, y, z); return { bone, at: p.clone().applyMatrix4(bone.matrixWorld.clone().invert()), r, now: p.clone(), was: p.clone(), c: p.clone(), rest: p }; });
    this.T = [0, 0.33, 0.67, 1]; const s = new V3(); this.need = this.P0.map((c) => c.slice(1).map((p, k) => this.T.map((t) => this.balls.map((b) => min(b.r + o.margin, s.lerpVectors(c[k], p, t).distanceTo(b.rest) - 0.0005)))));
    this.pairs = []; if (o.woven) for (let i = 0; i < this.C - 2; i++) this.pairs.push([i, i + 1, this.P0[i].map((p, k) => p.distanceTo(this.P0[i + 1][k]))]); this.restQ = this.bones.map((c) => c.map((b) => b.quaternion.clone())); this.holdQ0 = this.hold.getWorldQuaternion(new Q4()); this.worldQ0 = this.bones.map((c) => c.map((b) => b.getWorldQuaternion(new Q4()))); this.first = true;
  }
  step(dt, gravity, wind) {
    const { P, O, G, Gp, L, C, K, n, balls, o } = this, H = this.hold.matrixWorld, d = new V3(), s = new V3(), SUB = max(2, min(8, Math.round(dt * 144)));
    for (const b of balls) { b.was.copy(b.now); b.now.copy(b.at).applyMatrix4(b.bone.matrixWorld); } for (let c = 0; c < C; c++) for (let k = 0; k < n; k++) { Gp[c][k].copy(G[c][k]); G[c][k].copy(this.home[c][k]).applyMatrix4(H); }
    if (this.first || G[0][0].distanceTo(Gp[0][0]) > 1.5) { this.first = false; for (let c = 0; c < C; c++) for (let k = 0; k < n; k++) { P[c][k].copy(G[c][k]); O[c][k].copy(G[c][k]); Gp[c][k].copy(G[c][k]); } for (const b of balls) b.was.copy(b.now); }
    const h = dt / SUB, keep = Math.pow(o.keep, h * 144); for (let q = 1; q <= SUB; q++) {
      const a = q / SUB; for (const b of balls) b.c.lerpVectors(b.was, b.now, a);
      for (let c = 0; c < C; c++) for (let k = 0; k < n; k++) { const p = P[c][k], w = O[c][k]; d.subVectors(p, w).multiplyScalar(keep); w.copy(p); p.add(d); p.y -= gravity * h * h; if (wind) p.addScaledVector(wind, h * h * k / K); s.lerpVectors(Gp[c][k], G[c][k], a); p.lerp(s, k ? 1 - Math.pow(1 - o.stiff[k], h * 144) : 1); }
      for (let it = 0; it < 6; it++) {
        for (let c = 0; c < C; c++) for (let k = 0; k < K; k++) { const A = P[c][k], B = P[c][k + 1]; d.subVectors(B, A); const l = d.length() || 1e-6; d.multiplyScalar(1 - L[c][k] / l); const w = k ? 0.35 : 0; A.addScaledVector(d, w); B.addScaledVector(d, -(1 - w)); }
        for (const [i, j, R] of this.pairs) for (let k = 1; k < n; k++) { d.subVectors(P[j][k], P[i][k]); const l = d.length() || 1e-6, g = clamp(l, R[k] * 0.55, R[k] * 1.06); d.multiplyScalar(0.5 * (l - g) / l); P[i][k].add(d); P[j][k].sub(d); }
        for (let c = 0; c < C; c++) for (let k = 0; k < K; k++) for (let m = 0; m < 4; m++) { const t = this.T[m]; s.lerpVectors(P[c][k], P[c][k + 1], t); let best = 0, bb = null; const N = this.need[c][k][m]; for (let b = 0; b < balls.length; b++) { const e = N[b] - s.distanceTo(balls[b].c); if (e > best) { best = e; bb = balls[b]; } } if (bb) { d.subVectors(s, bb.c).normalize().multiplyScalar(best); if (k) P[c][k].addScaledVector(d, (1 - t) * 0.9); P[c][k + 1].addScaledVector(d, max(t, 0.12)); } }
      }
      for (let c = 0; c < C; c++) { P[c][0].lerpVectors(Gp[c][0], G[c][0], a); if (o.floor !== undefined) for (let k = 1; k < n; k++) P[c][k].y = max(P[c][k].y, o.floor); }
    }
    // points back into bones
    const hq = this.hold.getWorldQuaternion(new Q4()).multiply(this.holdQ0.clone().invert()), pq = new Q4(), sw = new Q4(), a0 = new V3(), b0 = new V3();
    for (let c = 0; c < C; c++) { this.bones[c][0].parent.getWorldQuaternion(pq); for (let k = 0; k < K; k++) { a0.subVectors(this.P0[c][k + 1], this.P0[c][k]).normalize().applyQuaternion(hq); b0.subVectors(P[c][k + 1], P[c][k]).normalize(); sw.setFromUnitVectors(a0, b0); const w = sw.clone().multiply(hq).multiply(this.worldQ0[c][k]); this.bones[c][k].quaternion.copy(pq.clone().invert().multiply(w)); pq.copy(w); } this.bones[c][0].updateMatrixWorld(true); }
  }
}

// ---- the ink. Every shape is stored as a distance to its edge, so one can melt into another: her blades run to liquid, and the liquid sets into the pattern of the law.
const WHERE = { Gravity: [0, 0], Stone: [0, 1], Life: [0, 2], Pressure: [1, 0], Void: [1, 1], Space: [1, 2], Chaos: [2, 0], Lightning: [1, 0] /* borrows the bursts and spikes of Pressure until it has a pattern of its own */ };
function inkOn(mat, map, u) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uInk: { value: map } }); s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
uniform sampler2D uInk, uInkA, uInkB, uInkC; uniform float uCast, uGlow, uSeal, uInkT; uniform vec3 uLaw, uLaw2, uSealC, uWho[3], uWho2[3]; float inkA = 0., inkL = 0., inkSd = -9., inkS = -9.; vec3 inkC = vec3(0.);`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{ vec3 k = texture2D(uInk, vMapUv).rgb; float t = uCast * 1.45 - k.b, high = smoothstep(.34, .44, k.b), wild = mix(uWho[2].x, uWho2[2].x, high), set = smoothstep(.16, .52, t); inkL = smoothstep(0., .30, t); inkC = mix(uLaw, uLaw2, high);
vec2 v = vMapUv + wild * set * .0011 * vec2(sin(vMapUv.y * 130. + uInkT * 1.7) + .6 * sin(vMapUv.x * 210. - uInkT * 2.3), cos(vMapUv.x * 150. - uInkT * 1.4) + .6 * sin(vMapUv.y * 190. + uInkT * 2.9)); // Chaos won't keep still
vec3 A = texture2D(uInkA, v).rgb, B = texture2D(uInkB, v).rgb, C = texture2D(uInkC, v).rgb; float law = mix(dot(A, uWho[0]) + dot(B, uWho[1]) + C.r * uWho[2].x, dot(A, uWho2[0]) + dot(B, uWho2[1]) + C.r * uWho2[2].x, high);
inkSd = (mix(k.r, mix(k.g, law, set), inkL) - .5) * 24.; inkS = (C.g - .5) * 24.; float w = max(fwidth(inkSd) * .75, .12), w2 = max(fwidth(inkS) * .75, .12); inkA = smoothstep(-w, w, inkSd); float sealA = smoothstep(-w2, w2, inkS);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.0075, .0062, .0072), inkC * .05, inkL), inkA * .955); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.0075, .0062, .0072), uSealC * .25, uSeal), sealA * .94); inkA = max(inkA, sealA); }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, .47, inkA);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
{ float inside = smoothstep(-.3, .3, inkSd), full = smoothstep(.70, 1., uCast), line = smoothstep(1.25, 0., abs(inkSd - .45)), halo = smoothstep(-7., 0., inkSd) * (1. - inside), deep = smoothstep(5., .3, inkSd) * inside; totalEmissiveRadiance += inkC * uGlow * inkL * (line * mix(.75, 4.2, full) + halo * mix(.05, .20, full) + deep * mix(.14, .40, full));
totalEmissiveRadiance += uSealC * uSeal * (smoothstep(-.4, .5, inkS) * 3.4 + smoothstep(-9., 0., inkS) * .30); }`);
  }; mat.customProgramCacheKey = () => "ink 2"; return mat;
}

// cloth stays outside skin: every point of the skirt is pushed clear of her legs as they move, but never further than it hangs at rest
function clearOfLegs(mat, legs) {
  const n = legs.length, u = { uNow: { value: legs.map((b) => new THREE.Vector4(...b.rest.toArray(), b.r)) }, uRest: { value: legs.map((b) => b.rest.clone()) } }; mat.vertexColors = false;
  mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
uniform vec4 uNow[${n}]; uniform vec3 uRest[${n}]; attribute float skirt;`).replace("#include <skinning_vertex>", `#include <skinning_vertex>
if (skirt > .5) for (int k = 0; k < 2; k++) for (int i = 0; i < ${n}; i++) { vec3 d = transformed - uNow[i].xyz; float l = length(d), need = min(uNow[i].w + .005, distance(position, uRest[i]) - .0005); if (l < need) transformed += d / max(l, 1e-4) * (need - l); }`); };
  mat.customProgramCacheKey = () => "cloth"; return u;
}
export async function loadRavyn(base = "./", aniso = 8, { glb } = {}) {
  // Unpack pictures as plain images: some hosts refuse fetch() on blob: addresses.
  const L = new GLTFLoader().register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: "plain-images" }; });
  const model = glb ? L.parseAsync(glb, base) : L.loadAsync(base + "ravyn.glb");
  const [g, rig, ink, ...laws] = await Promise.all([model, fetch(base + "ravyn-rig.json").then((r) => r.json()), ...["", "-a", "-b", "-c"].map((k) => new THREE.TextureLoader().loadAsync(`${base}ravyn-ink${k}.png`))]);
  return new Ravyn(g, rig, ink, aniso, laws);
}
export class Ravyn {
  constructor(g, rig, ink, aniso, laws) {
    this.body = g.scene; this.u = { uCast: { value: 0 }, uGlow: { value: 1 }, uLaw: { value: new THREE.Color(...LAWS.Gravity) }, uLaw2: { value: new THREE.Color(...LAWS.Gravity) }, uSeal: { value: 0 }, uSealC: { value: new THREE.Color(...LAWS.Gravity) }, uInkT: { value: 0 }, uInkA: { value: laws[0] }, uInkB: { value: laws[1] }, uInkC: { value: laws[2] }, uWho: { value: [0, 1, 2].map(() => new V3()) }, uWho2: { value: [0, 1, 2].map(() => new V3()) } }; for (const t of [ink, ...laws]) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; } this.names = ["Gravity", "Gravity"]; this.who = ["Gravity", "Gravity"].map((n) => { const w = [0, 0, 0, 0, 0, 0, 0, 0, 0]; w[0] = 1; return w; }); this.skin = null;
    this.body.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) m[k].anisotropy = aniso;
      if (m.name === "Skin under outfit") o.visible = false; if (m.name === "Skin") { inkOn(m, ink, this.u); this.skin = o; }
      if (m.name === "Outfit") { m.aoMap = m.roughnessMap; m.aoMapIntensity = 1; m.side = THREE.DoubleSide; m.normalScale.set(1.8, 1.8); m.envMapIntensity = 1.5; const c = o.geometry.attributes.color; if (c) { o.geometry.setAttribute("skirt", new THREE.BufferAttribute(Float32Array.from({ length: c.count }, (_, i) => c.getX(i)), 1)); o.geometry.deleteAttribute("color"); } this.cloth = m; }
      if (m.name === "Eyes") { m.roughness = 0.16; m.envMapIntensity = 0.30; }
      if (m.name === "Hair") { const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.name = "Hair"; p.specularIntensity = 0.5; p.color.setScalar(0.85); this.uTuck = { value: 0.0045 }; p.onBeforeCompile = (s) => { s.uniforms.uTuck = this.uTuck; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTuck;").replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed -= normalize(normal) * uTuck * smoothstep(.06, .24, uv.y);"); s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nfloat sheen = pow(texture2D(map, vMapUv).r, 4.); material.specularColor *= .10 + .90 * sheen; material.specularF90 = .25;"); }; o.material = p; } if (o.material.name === "Hair") { const m = o.material; m.transparent = false; m.depthWrite = true; m.alphaTest = 0.40; m.alphaToCoverage = true; m.side = THREE.DoubleSide; m.roughness = 0.58; m.metalness = 0; m.envMapIntensity = 0.35; } if (m.name === "Locks") { this.locks = o; const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.name = "Locks"; p.transparent = false; p.depthWrite = true; p.alphaTest = 0.4; p.alphaToCoverage = true; p.side = THREE.DoubleSide; p.metalness = 0; p.roughness = 0.40; p.envMapIntensity = 0.7; p.specularColor = new THREE.Color(0.62, 0.58, 1); p.normalScale.set(0.55, 0.55); if (p.normalMap) p.normalMap.anisotropy = aniso; o.material = p; } if (m.name === "Lashes") o.castShadow = false; });
    this.body.updateMatrixWorld(true); const legs = rig.legs.map(([b, x, y, z, r]) => [b, x, y, z, /^shin/.test(b) ? max(r + 0.012, 0.078) : r]); /* room for her boots */ this.skirt = new Hang(this.body, rig.skirt, legs, { hold: "hips", margin: 0.003, keep: 0.965, stiff: [1, 0.10, 0.030, 0.012, 0.006], woven: true, floor: 0.03 }); this.hair = new Hang(this.body, rig.hair, rig.upper, { hold: "head", margin: 0.012, keep: 0.955, stiff: [1, 0.06, 0.022, 0.010] });
    this.legs = clearOfLegs(this.cloth, this.skirt.balls); const clip = g.animations[0]; clip.tracks = clip.tracks.filter((t) => !/^(skirt|hair|eye[LR.]|eye_|lid)/.test(t.name)); this.mixer = new THREE.AnimationMixer(this.body); this.act = this.mixer.clipAction(clip); this.act.play(); this.bone = (n) => this.body.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));
    this.rest = {}; for (const n of ["eye.L", "eye.R", "lid_upper.L", "lid_upper.R", "lid_lower.L", "lid_lower.R"]) this.rest[n] = this.bone(n).quaternion.clone(); this.gaze = [0, 0]; this.f = 1; this.kind = "raise"; this.busy = false; this.size = 0.3; this.t = 0; this.calm = 1; this.poise = 1; this.beat = 0; this.going = this.float = this.draws = this.pace_ = this.hover = this.fly = this.bank = 0; this.sealed = 0; this.foot = 0.3; this.pen = { x: 0, y: 0 }; this.awake = 0; this.from = null; this.hipP = null;
    this.sole = {}; this.fingers = {}; for (const s of ["L", "R"]) { this.sole[s] = this.bone("foot." + s).getWorldQuaternion(new Q4()); this.fingers[s] = []; for (const f of ["index", "middle", "ring", "little"]) for (const i of [1, 2, 3]) { const o = this.bone(`${f}_${i}.${s}`), c = o.children.find((e) => e.isBone), p0 = new V3().setFromMatrixPosition(o.matrixWorld), d = c ? new V3().setFromMatrixPosition(c.matrixWorld).sub(p0).normalize() : new V3(0, 1, 0).applyQuaternion(o.getWorldQuaternion(new Q4())), n = new V3(s === "L" ? -1 : 1, 0, 0); n.addScaledVector(d, -n.dot(d)).normalize(); this.fingers[s].push([o, d.clone().cross(n).applyQuaternion(o.getWorldQuaternion(new Q4()).invert()).normalize(), f]); } }
    this.soft = []; this.body.traverse((o) => { if (o.isBone && !/^(skirt|hair|eye|lid|jaw|root)/.test(o.name)) this.soft.push(o); }); this.clean = new Map(); this.pose(1);
  }
  /** Which law, or which two: the first takes her forearm, the second her shoulder. */
  law(a, b = a) { this.names = [a, b]; }
  tint(dt) { const k = 1 - Math.exp(-dt * 5); [this.u.uLaw, this.u.uLaw2].forEach((u, i) => { const n = this.names[i], c = LAWS[n], [t, q] = WHERE[n], w = this.who[i], v = (i ? this.u.uWho2 : this.u.uWho).value; ["r", "g", "b"].forEach((e, o) => (u.value[e] += (c[o] - u.value[e]) * k)); for (let m = 0; m < 9; m++) w[m] += ((m === t * 3 + q ? 1 : 0) - w[m]) * k; v.forEach((e, m) => e.set(w[m * 3], w[m * 3 + 1], w[m * 3 + 2])); }); this.u.uInkT.value += dt; }
  /** kind: "raise" or "lower". size: 0 for a flick, 1 for something the size of a hill. */
  cast(kind, size) { this.hand_over(); this.kind = kind; this.size = clamp(size); this.f = 1; this.busy = true; this.lift0 = this.u.uCast.value; }
  /** let go of the end of a cast, to walk away from it */
  leave() { if (!this.busy) return; this.hand_over(0.35); this.busy = false; this.f = 1; this.kind = "raise"; this.awake = this.u.uCast.value; }
  /** seconds from the start of a cast of this size to a mark in it: "scoop", when she takes the weight; "full", when it's where she wants it */
  until(mark, size) { const s = this.size; this.size = clamp(size); let f = 1, t = 0; while (f < MARK[mark]) { f += FPS / 120 * this.pace(f); t += 1 / 120; } this.size = s; return t; }
  /** she can walk again */
  get free() { return !this.busy || this.f > MARK.held; }
  /** how fast each part of the move runs. A small spell is a flick of the arm; a huge one has to be gathered, got under, and heaved. */
  pace(f) { const s = this.size, w = Math.pow(s, 0.8); if (f < MARK.out) return mix(2.1, 0.95, w); if (f < MARK.scoop) return mix(2.0, 0.70, w); if (f < MARK.full) { const k = (f - MARK.scoop) / (MARK.full - MARK.scoop); return mix(2.2, mix(0.20, 0.62, smooth(0, 0.8, k)), w); } if (f < MARK.held) return mix(2.4, 0.34, w); return mix(1.7, 0.95, w); }
  /** 0 until she takes the weight, 1 when it is where she wants it. Tie the spell itself to this. */
  get lift() { return this.busy ? smooth(MARK.scoop - 2, MARK.full, this.f) : 0; }
  get strain() { return this.busy ? this.size * this.size * smooth(MARK.scoop - 4, MARK.scoop + 3, this.f) * (1 - smooth(MARK.full - 3, MARK.held, this.f)) : 0; }
  // ---- how she carries herself. Everything here is laid over the clean pose, in her own space: x to her left, y up, z ahead.
  tools() {
    const B = this.body, at = (n) => this.bone(n), axis = (x, y, z) => new V3(x, y, z).applyQuaternion(B.quaternion), place = (o) => new V3().setFromMatrixPosition(o.matrixWorld), pq = new Q4();
    const keep = (o) => { if (!this.clean.has(o)) this.clean.set(o, o.quaternion.clone()); }, turn = (o, q) => { keep(o); o.parent.getWorldQuaternion(pq); o.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq)); o.updateMatrixWorld(true); }, spin = (n, ax, a) => { if (abs(a) > 1e-5) turn(at(n), new Q4().setFromAxisAngle(ax, a)); };
    const aim = (o, now, want, k = 1) => turn(o, new Q4().slerp(new Q4().setFromUnitVectors(now.normalize(), want.normalize()), k));
    // two bones to a point, the joint between them pushed toward a pole
    const limb = (T, S, end, to, pole, k = 1) => { const h = place(T), n0 = place(S), a0 = place(end), l1 = h.distanceTo(n0), l2 = n0.distanceTo(a0), d = to.clone().sub(h), l = min(d.length(), (l1 + l2) * 0.9995); d.normalize(); const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), c = (l1 * l1 + l * l - l2 * l2) / (2 * l), n = h.clone().addScaledVector(d, c).addScaledVector(p, Math.sqrt(max(l1 * l1 - c * c, 0))), e = h.clone().addScaledVector(d, l); aim(T, n0.sub(h), n.clone().sub(h), k); const m = place(S); aim(S, place(end).sub(m), e.sub(n), k); };
    return { at, axis, place, keep, turn, spin, aim, limb };
  }
  /** Where a foot is at one moment of her stride. p: 0 to 1, from one landing to the next. The planted foot goes back exactly as fast as she goes forward, so it never slides. */
  stride(p, v, run) {
    const beat = mix(0.55 + 0.30 * v, 1.05 + 0.08 * v, run), len = v / beat, duty = mix(0.62, 0.275, run), go = duty * len, front = go * mix(0.42, 0.40, run), land = mix(-0.30, -0.06, run), off = mix(0.80, 0.98, run);
    const planted = (u) => { const a = u < 0.2 ? land * (1 - smooth(0, 0.2, u)) : off * smooth(mix(0.52, 0.38, run), 1, u), s = sin(a), c = Math.cos(a), z = front - u * go; return a > 0 ? [z + 0.12 + 0.068 * s - 0.12 * c, 0.068 * c + 0.12 * s, a] : [z - 0.05 + 0.068 * s + 0.05 * c, 0.068 * c - 0.05 * s, a]; };
    if (p < duty) return planted(p / duty); const q = (p - duty) / (1 - duty), A = planted(1), Z = planted(0), m = -go / duty * (1 - duty) * mix(0.45, 0.16, run), q2 = q * q, q3 = q2 * q;
    return [(2 * q3 - 3 * q2 + 1) * A[0] + (q3 - 2 * q2 + q) * m + (3 * q2 - 2 * q3) * Z[0] + (q3 - q2) * m, mix(A[1], Z[1], smooth(0, 1, q)) + mix(0.055, 0.34, run) * sin(PI * Math.pow(q, mix(0.75, 0.80, run))) * (1 - 0.25 * q), mix(A[2], Z[2], smooth(0.05, 0.95, q)) + mix(0, 0.55, run) * sin(PI * min(1, q * 1.5)) * (q < 0.667 ? 1 : 0)];
  }
  move(dt, real, { speed = 0, air = 0, draw = null, hover = 0, lean = 0 } = {}) {
    const ease = (n, to, r, d = dt) => (this[n] += (to - this[n]) * (1 - Math.exp(-d * r))); ease("poise", this.busy ? 0 : 1, this.busy ? 9 : 4); ease("float", max(air, hover), hover ? 3.2 : 5); ease("hover", hover, 3.2); ease("fly", hover * smooth(0.4, 4.2, speed), 2.6); ease("bank", hover * lean, 4); ease("going", this.busy ? 0 : smooth(0.12, 0.9, speed) * (1 - max(air, hover)), 9); ease("pace_", speed, 12); ease("draws", draw && !this.busy ? 1 : 0, 8, real);
    const v = max(this.pace_, 0.25), g = this.going, fl = this.float, fy = this.fly, dk = this.draws, run = smooth(1.9, 3.6, v), k = this.poise * (1 - g) * (1 - fl), beat = mix(0.55 + 0.30 * v, 1.05 + 0.08 * v, run); this.beat += dt * 0.80; this.foot = (this.foot + dt * beat) % 1; if (g < 0.01 && !(speed > 0.12)) this.foot = 0.30; if (k + g + fl + dk < 0.002) return;
    const { at, axis, place, spin, turn, aim, limb, keep } = this.tools(), w = this.beat * 2 * PI, live = 0.82 + 0.18 * sin(this.beat * 0.61), X = axis(1, 0, 0), Y = axis(0, 1, 0), Z = axis(0, 0, 1), P = this.foot, c1 = Math.cos(2 * PI * P), s1 = sin(2 * PI * P), duty = mix(0.62, 0.275, run);
    this.body.updateMatrixWorld(true); const M = this.body.matrixWorld, legs = ["L", "R"].map((s) => { const F = at("foot." + s); return { s, d: s === "L" ? 1 : -1, T: at("thigh." + s), S: at("shin." + s), F, a: place(F), q: F.getWorldQuaternion(new Q4()), n: place(at("shin." + s)), h: place(at("thigh." + s)) }; });
    // hips: a light bounce at rest; in a walk high over the planted foot, in a run low over it
    const hips = at("hips"), lift = -mix(0.040, 0.085, run) + mix(-0.014, -0.034, run) * Math.cos(4 * PI * (P - duty / 2)) * mix(-1, 1, run); this.hipP = hips.position.clone();
    const p = place(hips).addScaledVector(Y, -k * (0.024 - 0.006 * live * Math.cos(w)) + g * lift - fl * 0.02 + this.hover * 0.030 * sin(this.t * 1.35)).addScaledVector(X, k * 0.007 * sin(w * 0.25) + g * mix(0.018, 0.008, run) * sin(2 * PI * (P + 0.25 - duty / 2))).addScaledVector(Z, k * 0.002 * sin(w)); hips.position.copy(hips.parent.worldToLocal(p)); hips.updateMatrixWorld(true);
    spin("hips", Y, -g * mix(0.09, 0.13, run) * c1); spin("hips", Z, g * 0.03 * sin(2 * PI * (P + 0.25 - duty / 2)) + this.bank * 0.45); spin("hips", X, fy * 0.40 + this.hover * (1 - fy) * 0.03 * sin(this.t * 0.8)); if (fy > 0.002) { spin("spine_2", X, -fy * 0.10); spin("chest", X, -fy * 0.08); spin("neck", X, -fy * 0.12); spin("head", X, -fy * 0.14); } // leaning into it, eyes ahead
    spin("spine_1", X, k * (0.045 + 0.006 * live * sin(w - 0.5)) + g * mix(0.045, 0.15, run) + dk * 0.02); spin("spine_2", Y, k * 0.014 * sin(w * 0.25 + 0.4) + g * mix(0.10, 0.16, run) * c1); spin("chest", X, k * (0.020 + 0.005 * live * sin(w - 0.9)) + g * mix(0.01, 0.07, run)); spin("chest", Y, g * mix(0.06, 0.12, run) * c1); spin("neck", X, -k * (0.045 + 0.008 * live * sin(w - 0.9)) - g * mix(0.03, 0.17, run)); spin("neck", Y, -g * mix(0.05, 0.10, run) * c1);
    for (const { s, d } of legs) { // arms: loose and half raised at rest; swinging against the legs when she goes; spread when nothing holds her
      const sw = d * c1; spin("upperarm." + s, Z, d * (k * (0.032 + 0.007 * live * sin(w - 1.1)) - g * mix(0.10, 0.16, run) + fl * (0.42 - 0.20 * this.hover + 0.02 * fy + 0.05 * sin(this.t * 0.9 + d)))); spin("upperarm." + s, X, g * (sw * mix(0.30, 0.62, run) + mix(0.16, 0.14, run)) + fl * (0.15 - 0.08 * this.hover) + fy * (0.42 + 0.04 * sin(this.t * 1.7 + d))); spin("forearm." + s, X, -(k * (0.24 + 0.020 * live * sin(w - 1.4)) + g * (mix(-0.12, 1.42, run) - sw * mix(0.10, 0.22, run)) + fl * (0.35 - 0.10 * this.hover) - fy * 0.16)); if (g * run > 0.01) spin("forearm." + s, Y, -d * g * run * 0.42);
      if (g * run > 0.01) this.curl(s, 0.75 * g * run, 0.7 * g * run);
    }
    for (const l of legs) { // feet
      const to = l.a.clone(), q = l.q.clone(), flat = (a) => this.body.getWorldQuaternion(new Q4()).multiply(new Q4().setFromAxisAngle(new V3(1, 0, 0), a)).multiply(this.sole[l.s]); let bend = l.n.clone().sub(l.h).addScaledVector(Z, 0.03);
      if (g > 0.001) { const [z, y, a] = this.stride((P + (l.d < 0 ? 0.5 : 0)) % 1, v, run); to.lerp(new V3(l.d * mix(0.075, 0.045, run), y, z - 0.02).applyMatrix4(M), g); q.slerp(flat(a), g); bend.lerp(Z.clone().addScaledVector(X, l.d * 0.10), g); }
      if (fl > 0.001) { const b = sin(this.t * 1.1 + l.d) * 0.025; const up = l.d > 0; to.lerp(new V3(l.d * mix(0.065, 0.05, fy), mix(0.15 + (up ? 0.11 : 0), up ? 0.44 : 0.27, fy) + b, mix(up ? -0.20 : -0.08, up ? -0.42 : -0.56, fy)).applyMatrix4(M), fl); q.slerp(flat(mix(0.85, 1.35, fy)), fl); bend.lerp(Z, fl); }
      limb(l.T, l.S, l.F, to, bend); keep(l.F); l.F.off = place(l.F).distanceTo(to); l.F.quaternion.copy(l.S.getWorldQuaternion(new Q4()).invert().multiply(q)); l.F.updateMatrixWorld(true);
    }
    if (dk > 0.002) { // drawing: the tip of her left first finger is the pen
      if (draw) { const r = 1 - Math.exp(-real * 22); this.pen.x += (draw.x - this.pen.x) * r; this.pen.y += (draw.y - this.pen.y) * r; } const x = clamp(this.pen.x, -1, 1), y = clamp(this.pen.y, -1, 1); spin("spine_2", Y, -dk * (0.10 + 0.10 * x)); spin("chest", Y, -dk * (0.08 + 0.08 * x)); spin("neck", Y, dk * 0.12); spin("clavicle.L", Z, dk * 0.06 * y);
      const tip = this.penAt(x, y), D = axis(-0.10 - 0.12 * x, 0.16 + 0.10 * y, 1).normalize(), wrist = tip.clone().addScaledVector(D, -0.178), H = at("hand.L"); limb(at("upperarm.L"), at("forearm.L"), H, wrist, axis(0.75, -1, -0.25), dk);
      aim(H, place(at("middle_1.L")).sub(place(H)), D.clone(), dk); turn(H, new Q4().setFromAxisAngle(D, 0.75 * dk)); this.curl("L", 0.95 * dk, -0.22 * dk); H.updateMatrixWorld(true); { const t = at("index_3.L"), m = place(at("index_2.L")), e = place(t), end = e.clone().addScaledVector(e.clone().sub(m).normalize(), 0.024), q = H.getWorldQuaternion(new Q4()); limb(at("upperarm.L"), at("forearm.L"), H, place(H).addScaledVector(tip.clone().sub(end), dk), axis(0.75, -1, -0.25)); H.quaternion.copy(at("forearm.L").getWorldQuaternion(new Q4()).invert().multiply(q)); H.updateMatrixWorld(true); } /* the fingertip itself, on the line */ const h = place(at("head")), e = tip.clone().sub(h); const yaw = Math.atan2(e.dot(X), e.dot(Z)), pit = Math.atan2(-e.dot(Y), Math.hypot(e.dot(X), e.dot(Z))); spin("neck", X, dk * pit * 0.18); spin("head", X, dk * pit * 0.30); spin("head", Y, dk * yaw * 0.35); this.look = [yaw * 0.3, -pit * 0.35];
    } else this.look = null;
  }
  /** where the pen is, for a point on the page (-1 to 1 each way), in the world */
  penAt(x, y, out = new V3()) { return out.set(0.32 - 0.17 * x, 1.49 + 0.16 * y, 0.43).applyMatrix4(this.body.matrixWorld); }
  /** curl her fingers: the three outer ones, and the first */
  curl(s, k, first) { for (const [o, ax, f] of this.fingers[s]) { const a = (f === "index" ? first : k); if (abs(a) < 0.002) continue; if (!this.clean.has(o)) this.clean.set(o, o.quaternion.clone()); o.quaternion.multiply(new Q4().setFromAxisAngle(ax, a)); } }
  /** start from exactly how she is now, and be fully in the new pose a moment later */
  hand_over(T = 0.28) { this.from = this.soft.map((o) => o.quaternion.clone()); this.fromHip = this.bone("hips").position.clone(); this.over = 0; this.overT = T; }
  settle(dt) { if (!this.from) return; this.over += dt / this.overT; if (this.over >= 1) { this.from = null; return; } const k = smooth(0, 1, this.over); this.soft.forEach((o, i) => { if (!this.clean.has(o)) this.clean.set(o, o.quaternion.clone()); const q = o.quaternion.clone(); o.quaternion.copy(this.from[i]).slerp(q, k); }); const h = this.bone("hips"); if (!this.hipP) this.hipP = h.position.clone(); h.position.lerpVectors(this.fromHip, h.position.clone(), k); }
  /** "locks": rolled, stacked locks over fine strands. "strands": the fine strands alone. */
  hairStyle(k) { this.locks.visible = k === "locks"; this.uTuck.value = this.locks.visible ? 0.0045 : 0; }
  pose(f) { for (const [o, q] of this.clean) o.quaternion.copy(q); this.clean.clear(); if (this.hipP) { this.bone("hips").position.copy(this.hipP); this.hipP = null; } this.mixer.setTime((START[this.kind] + f - 1 - 1) / FPS); }
  /** dt: the world's time. real: hers, when the world is slowed. speed: how fast she's going, ahead. air: 1 when nothing's under her. draw: where the pen is, {x, y}, or null. awake: how far up her arm the ink stays lit. floor: how high the ground is. */
  step(dt, { gravity = 9.8, wind = null, real = dt, speed = 0, air = 0, draw = null, awake = 0, floor = this.body.position.y, hover = 0, lean = 0, bare = 0 } = {}) {
    dt = min(dt, 0.05); real = min(real, 0.05); this.t += (dt + real) / 2; if (this.busy) { this.f += dt * FPS * this.pace(this.f); if (this.f >= MARK.end) { this.f = 1; this.busy = false; this.kind = "raise"; } } this.pose(this.f);
    this.move(dt, real, { speed, air, draw, hover, lean });
    // Everything below is laid over the clean pose, which is put back at the start of the next step. (The mixer only rewrites a bone when its clip moves.)
    const b = this.t, tw = (n, x, y, z) => { const o = this.bone(n); if (!o) return; if (!this.clean.has(o)) this.clean.set(o, o.quaternion.clone()); o.quaternion.multiply(new Q4().setFromEuler(new THREE.Euler(x, y, z))); };
    // At rest: a slow breath (in quicker than out), and the smallest drift of attention. Quieter still while she works.
    this.calm = mix(this.calm, this.busy ? 0.35 : 1, 1 - Math.exp(-dt * 3)); const ph = (b / 4.6) % 1, breath = this.calm * (ph < 0.4 ? smooth(0, 0.4, ph) : 1 - smooth(0.4, 0.95, ph)), dr = this.calm;
    tw("chest", -0.007 * breath, 0, 0); tw("chest_upper", -0.006 * breath, 0, 0); tw("neck", 0.008 * breath, 0, 0); tw("head", dr * 0.007 * sin(b * 0.31), dr * 0.014 * sin(b * 0.23 + 1), dr * 0.005 * sin(b * 0.19)); // breath
    const q = this.strain; if (q > 0.01) { const a = q * 0.013; tw("upperarm.L", a * sin(b * 53), 0, a * sin(b * 61 + 1)); tw("forearm.L", a * sin(b * 47 + 2), 0, a * sin(b * 59)); tw("spine_2", q * 0.05 + a * 0.4 * sin(b * 43), 0, 0); tw("head", a * 0.5 * sin(b * 51), 0, 0); } // the weight of it
    const c = (b % 4.3), bl = c < 0.16 ? sin(c / 0.16 * PI) : 0; // her eyes follow the work, no further than eyes can turn
    const up = this.busy ? this.lift * (this.kind === "raise" ? 0.20 : -0.26) : 0, side = this.busy ? 0.22 * smooth(MARK.ready + 8, MARK.out, this.f) * (1 - smooth(MARK.scoop, MARK.full, this.f)) : 0; this.gaze[0] = mix(this.gaze[0], (this.look ? this.look[0] : side) + sin(b * 0.37) * 0.03, 1 - Math.pow(0.02, real * 3)); this.gaze[1] = mix(this.gaze[1], this.look ? this.look[1] : up, 1 - Math.pow(0.02, real * 3));
    for (const s of ["L", "R"]) { for (const n of ["eye.", "lid_upper.", "lid_lower."]) this.bone(n + s).quaternion.copy(this.rest[n + s]); tw("eye." + s, this.gaze[1], 0, this.gaze[0]); tw("lid_upper." + s, this.gaze[1] * 0.5 - 0.10 - bl * 0.65, 0, 0); tw("lid_lower." + s, this.gaze[1] * 0.2 + bl * 0.15, 0, 0); } // and blink
    this.tint(real); this.settle(real); this.body.updateMatrixWorld(true); this.skirt.o.floor = floor + 0.03; const li = this.hover; this.skirt.step(dt, gravity * (1 - 0.35 * li), wind); /* the seal takes the weight out of her hair first */ const sweep = max(li, bare), hw = (wind ? wind.clone() : new V3()).addScaledVector(new V3(1, 0, 0).applyQuaternion(this.body.quaternion), 44 * sweep).addScaledVector(new V3(0, 0, 1).applyQuaternion(this.body.quaternion), 3 * sweep); this.hair.step(dt, mix(gravity, gravity * 0.35, sweep), hw); /* swept to her left, clear of the seal */ this.sealed = mix(this.sealed, max(hover, bare), 1 - Math.exp(-real * 5)); this.u.uSeal.value = this.sealed * (0.80 + 0.20 * sin(this.t * 2.2)); const inv = this.body.matrixWorld.clone().invert(), v = new V3(); this.skirt.balls.forEach((o, i) => { v.copy(o.now).applyMatrix4(inv); this.legs.uNow.value[i].set(v.x, v.y, v.z, o.r); }); this.awake = mix(this.awake, max(awake, draw ? 0.42 : 0), 1 - Math.exp(-real * 3)); this.u.uCast.value = this.busy ? max(along(INK, this.f), this.awake) : this.awake; this.u.uGlow.value = mix(0.55, 0.95, this.busy ? this.size : 0.4);
  }
}
