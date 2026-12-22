// stage.js — the pool, the ink, and what the ink does. Everything drawn here is built from the
// reading (reader.js) and the world (world.js); no spell has artwork of its own.
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { N, SPAN, posOf, applyRhyme, smoothstep, LAWS } from "./reader.js";
import { createWorld, step, envelope, sample, gripAt, regionAt, MATTER } from "./world.js";
import { COLOR } from "./words.js";

export const PAD = 5;            // world units per pad unit
const S = 3.5;                   // a cast sigil's radius on the pool
const BODIES = 680, SPARE = 140, DUST = matchMedia("(pointer: coarse)").matches ? 8000 : 13000;
const KINDLE = 1.15, RISE = 0.9, FADE = 1.3;
const hyp = Math.hypot, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const C = Object.fromEntries(Object.entries(COLOR).map(([k, v]) => [k, new THREE.Color(v)]));
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// --------------------------------------------------------------------------- ribbons
// Every line of light is a camera-facing ribbon with a flat position (on the pool) and a raised one.
const ribbonMaterial = (o = {}) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 }, uDrawn: { value: 1 }, uRise: { value: 0 }, uGlow: { value: 1 }, uDash: { value: 0 }, uAct: { value: 0 }, uWidth: { value: 1 }, ...o },
  vertexShader: `attribute vec3 aUp, aTanA, aTanB; attribute vec4 aInfo; attribute vec3 aWave; attribute vec3 color; uniform float uRise, uTime, uAct, uWidth; varying vec3 vC; varying vec4 vI; varying float vSide;
    void main(){ vec3 p = mix(position, aUp, uRise); p.y += aWave.x * uAct * sin(aWave.y - uTime * 5.2) ; vec3 t = normalize(mix(aTanA, aTanB, uRise) + 1e-5);
      vec4 w = modelMatrix * vec4(p, 1.); vec3 T = normalize(mat3(modelMatrix) * t), V = normalize(cameraPosition - w.xyz); vec3 side = cross(V, T); side /= max(length(side), .15);
      w.xyz += side * aInfo.x * aInfo.y * uWidth; vC = color; vI = aInfo; vSide = aInfo.x; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uTime, uDrawn, uGlow, uDash; varying vec3 vC; varying vec4 vI; varying float vSide;
    void main(){ float along = vI.z; if (along > uDrawn) discard; float d = abs(vSide), core = smoothstep(.36, .12, d), halo = pow(1. - d, 3.) * .45;
      float head = exp(-pow((uDrawn - along) * 26., 2.)) * step(uDrawn, .999); float dash = mix(1., .18 + 1.5 * pow(.5 + .5 * sin(vI.w * 9. - uTime * 7.), 5.), uDash);
      vec3 c = vC * (core * 1.25 + halo) * dash + vec3(1., .93, .8) * head * (core * 6. + halo * 4.); gl_FragColor = vec4(c * uGlow, 1.); }`,
});
// lines: [{pts: [{p:[x,y,z], up:[x,y,z], color, w, wave:[amp,phase]}]}]; `along` runs 0..1 over all of them in order
function ribbonGeometry(lines, along = "all") {
  let n = 0, total = 0; for (const l of lines) { n += l.length; for (let i = 1; i < l.length; i++) total += hyp(l[i].p[0] - l[i - 1].p[0], l[i].p[1] - l[i - 1].p[1], l[i].p[2] - l[i - 1].p[2]); }
  const pos = new Float32Array(n * 6), up = new Float32Array(n * 6), ta = new Float32Array(n * 6), tb = new Float32Array(n * 6), info = new Float32Array(n * 8), wave = new Float32Array(n * 6), col = new Float32Array(n * 6), idx = []; let v = 0, acc = 0;
  for (const l of lines) {
    let here = 0;
    for (let i = 0; i < l.length; i++) {
      const q = l[i], a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], u = q.up || q.p; if (i) { const d = hyp(q.p[0] - a.p[0], q.p[1] - a.p[1], q.p[2] - a.p[2]); acc += d; here += d; }
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) { pos[v * 3 + k] = q.p[k]; up[v * 3 + k] = u[k]; ta[v * 3 + k] = b.p[k] - a.p[k]; tb[v * 3 + k] = (b.up || b.p)[k] - (a.up || a.p)[k]; }
        info.set([side, q.w ?? 0.06, along === "each" ? i / (l.length - 1) : total ? acc / total : 0, here], v * 4); wave.set([q.wave?.[0] || 0, q.wave?.[1] || 0, 0], v * 3); col.set([q.color.r, q.color.g, q.color.b], v * 3); v++;
      }
      if (i) idx.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aUp", new THREE.BufferAttribute(up, 3)); g.setAttribute("aTanA", new THREE.BufferAttribute(ta, 3)); g.setAttribute("aTanB", new THREE.BufferAttribute(tb, 3)); g.setAttribute("aInfo", new THREE.BufferAttribute(info, 4)); g.setAttribute("aWave", new THREE.BufferAttribute(wave, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o; };

// What each bit of ink is doing decides its colour and how it lifts.
function inkLines(r, k = S) {
  const out = [];
  for (const s of r.strokes) {
    if (s.dot) { const c = C.dot, l = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2, q = 0.035; l.push({ p: [(s.x + q * Math.cos(a)) * k, 0.03, -(s.y + q * Math.sin(a)) * k], up: [(s.x + q * Math.cos(a)) * k, 0.28 * k, -(s.y + q * Math.sin(a)) * k], color: c, w: 0.09 }); } out.push(l); continue; }
    const curls = r.curls.filter((c) => c.stroke === s.index && Math.abs(c.turns) > 1.25), wv = r.waves.find((w) => w.stroke === s.index), n = s.pts.length, l = [];
    const whirl = curls.reduce((a, b) => (Math.abs(b.turns) > Math.abs(a?.turns || 0) ? b : a), null), tall = whirl ? Math.min(1.15, 0.34 * Math.abs(whirl.turns)) : 0;
    s.pts.forEach((q, i) => {
      const u = i / (n - 1), base = wv ? C.wave : whirl ? C.turn : s.closed || (r.doors.length && !s.corners.length && r.curls.some((c) => c.stroke === s.index)) ? C.close : C.line, col = base.clone(); let lift = 0.07;
      if (whirl) lift += tall * (whirl.turns > 0 ? u : 1 - u);
      for (const t of r.tips) if (!t.lone) { const d = hyp(q.x - t.x, q.y - t.y); if (d < 0.26) { col.lerp(C.point, (1 - d / 0.26) * Math.min(1, 0.35 + 2 * t.s)); lift += 0.1 * t.s * (1 - d / 0.26); } }
      for (const o of r.knots) { const d = hyp(q.x - o.x, q.y - o.y); if (d < 0.13) { col.lerp(C.cross, 1 - d / 0.13); lift += 0.13 * (1 - d / 0.13) ** 2; } }
      let w = 0.075 * (0.6 + 0.8 * (q.p ?? 0.5)); if (!s.closed) w *= 0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.12 + (s.flip ? u : 1 - u) * 0.62)) ** 0.8; // a brush thins as it leaves the page
      l.push({ p: [q.x * k, 0.03, -q.y * k], up: [q.x * k, lift * k, -q.y * k], color: col, w, wave: wv ? [Math.min(0.75, 0.3 + wv.amp) * 0.8, wv.k * ((q.x - wv.x) * wv.ux + (q.y - wv.y) * wv.uy)] : null });
    });
    out.push(l);
  }
  return out;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.mode = "draw"; this.matter = "stones"; this.t = 0; this.cam = { az: 0, el: 0.27, dist: 13.2, user: 0 }; this.view = 0; this.focus = new THREE.Vector3(); this.shake = 0; this.onend = null;
    const R = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" })); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    const sc = (this.scene = new THREE.Scene()); sc.fog = new THREE.FogExp2(0x2a2344, 0.012); this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
    this.sky(); this.pool(); this.stones();
    sc.add((this.sun = new THREE.DirectionalLight(0xffb9a0, 2.1))); this.sun.position.set(-14, 5, -30); sc.add(new THREE.HemisphereLight(0x8a8fd0, 0x2a2140, 0.9)); this.glow = new THREE.PointLight(0xffffff, 0, 16, 1.6); this.glow.position.set(0, 2, 0); sc.add(this.glow);
    this.spell = new THREE.Group(); sc.add(this.spell); this.inkGroup = new THREE.Group(); sc.add(this.inkGroup); this.inkMat = ribbonMaterial(); this.wetMat = ribbonMaterial(); this.wet = null;
    this.makeBodies(); this.makeDust(); this.makeRings();
    this.composer = new EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.composer.addPass(new RenderPass(sc, this.camera)); this.composer.addPass((this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.72))); this.composer.addPass(new OutputPass());
    this.resetWorld(); this.resize();
  }
  // ------------------------------------------------------------------------- the place
  sky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: { value: 0 }, uAct: { value: 0 }, uTint: { value: new THREE.Color() } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec3 vD; uniform float uTime, uAct; uniform vec3 uTint; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), west = pow(max(dot(normalize(vec3(d.x, .0, d.z) + 1e-5), normalize(vec3(-.42, 0., -.9))), 0.), 3.);
          vec3 c = mix(vec3(.115,.095,.235), vec3(.018,.026,.085), smoothstep(0., .55, y)); c += vec3(.62,.17,.22) * exp(-y * 9.) * (.07 + .42 * west); c += vec3(1.,.46,.26) * exp(-y * 26.) * west * .34;
          float cl = n(vec2(d.x / (y + .18) * 1.6, d.z / (y + .18) * 2.6) + uTime * .008) * .6 + n(vec2(d.x, d.z) / (y + .18) * 5.) * .4; c += vec3(.30,.13,.22) * smoothstep(.52, .9, cl) * exp(-y * 4.5) * (.18 + .5 * west);
          vec2 g = vec2(atan(d.z, d.x) * 58., d.y * 62.); vec2 id = floor(g); float s = h(id); vec2 o = fract(g) - vec2(h(id + 3.), h(id + 7.)); c += step(.955, s) * smoothstep(.11, .0, length(o)) * smoothstep(.12, .5, y) * (.5 + .5 * sin(uTime * (1. + 3. * h(id + 1.)) + s * 40.)) * vec3(.9,.92,1.) * 1.1;
          c += uTint * uAct * .03 * exp(-y * 5.); gl_FragColor = vec4(c, 1.); }` });
    this.skyMat = m; const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), m); this.scene.add(dome);
    const p = new THREE.PMREMGenerator(this.renderer), s = new THREE.Scene(); s.add(new THREE.Mesh(dome.geometry, m)); this.scene.environment = p.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 2.3; p.dispose();
  }
  pool() {
    const shader = { name: "Pool", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uRings: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uTint: { value: new THREE.Color(0, 0, 0) }, uAct: { value: 0 }, uAt: { value: new THREE.Vector2() } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uAct; uniform vec4 uRings[6]; uniform vec3 uTint; uniform vec2 uAt; varying vec4 vUv; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
        void main(){ vec2 p = vW.xz; float dist = length(cameraPosition - vW), e = .22; vec2 q = p * 1.1 + uTime * .12, g = vec2(n(q + vec2(e,0)) - n(q - vec2(e,0)), n(q + vec2(0,e)) - n(q - vec2(0,e))) * .10; q = p * 3.7 - uTime * .2; g += vec2(n(q + vec2(e,0)) - n(q - vec2(e,0)), n(q + vec2(0,e)) - n(q - vec2(0,e))) * .035;
          float crest = 0.; for (int i = 0; i < 6; i++) { vec4 r = uRings[i]; float a = uTime - r.z; if (a < 0. || a > 6.) continue; vec2 d = p - r.xy; float l = length(d) + 1e-3, w = l - a * 4.6; float k = r.w * exp(-w * w * 1.6) * exp(-a * .75); g += d / l * sin(w * 5.) * k * .32; crest += k * exp(-w * w * 9.); }
          vec3 V = normalize(cameraPosition - vW); float f = .10 + .90 * pow(1. - max(V.y, 0.), 3.2); vec4 u = vUv; u.xy += g * u.w * (1.2 / (1. + dist * .03)); vec3 refl = texture2DProj(tDiffuse, u).rgb;
          float under = exp(-dot(p - uAt, p - uAt) * .06); vec3 deep = mix(vec3(.012,.018,.045), vec3(.028,.026,.07), n(p * .4)) + uTint * uAct * under * .055; vec3 c = deep + refl * f + uTint * crest * .35;
          float fog = 1. - exp(-pow(dist * .013, 2.)); c = mix(c, vec3(.085,.045,.085), fog * .8); gl_FragColor = vec4(c, 1.); }` };
    const w = new Reflector(new THREE.CircleGeometry(115, 64), { textureWidth: 768, textureHeight: 768, clipBias: 0.002, shader, multisample: 0 }); w.rotation.x = -Math.PI / 2; this.scene.add(w); this.water = w; this.ring = 0;
  }
  ripple(x, z, a = 1) { this.water.material.uniforms.uRings.value[this.ring++ % 6].set(x, z, this.t, a); }
  stones() { // a ring of old standing stones, for scale; a seam in each answers the spell
    let a = 11; const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647), geo = [], seams = [];
    for (let i = 0; i < 15; i++) {
      const th = (i / 15) * Math.PI * 2 + (rnd() - 0.5) * 0.24, d = 24 + rnd() * 16, h = 5 + rnd() * 9, w = 1 + rnd() * 1.1, g = new THREE.CylinderGeometry(w * 0.42, w, h, 5, 5); const p = g.attributes.position, lean = (rnd() - 0.5) * 0.16;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k), j = Math.sin(y * 1.7 + i * 3 + p.getX(k) * 2) * 0.13; p.setX(k, p.getX(k) * (1 + j) + y * lean); p.setZ(k, p.getZ(k) * (0.62 + j * 0.5)); }
      const M = new THREE.Matrix4().makeRotationY(-th + Math.PI / 2 + (rnd() - 0.5) * 0.5).setPosition(Math.cos(th) * d, h / 2 - 0.4, Math.sin(th) * d); g.applyMatrix4(M); geo.push(g.toNonIndexed());
      const x = Math.cos(th), z = Math.sin(th), l = []; for (let k = 0; k <= 12; k++) { const u = k / 12, y = h * (0.12 + 0.62 * u); l.push({ p: [x * (d - w * (1 - 0.5 * u) - 0.1) + Math.sin(u * 7 + i) * 0.13, y, z * (d - w * (1 - 0.5 * u) - 0.1) + Math.cos(u * 6 + i) * 0.13], color: new THREE.Color(1, 1, 1), w: 0.13 * Math.sin(Math.PI * (0.08 + 0.84 * u)) }); } seams.push(l);
    }
    const g = mergeGeometries(geo); g.computeVertexNormals(); this.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1d1a2c, roughness: 0.82, flatShading: true, envMapIntensity: 0.6 })));
    this.seamMat = ribbonMaterial({ uGlow: { value: 0 } }); this.scene.add(mesh(ribbonGeometry(seams, "each"), this.seamMat));
  }
  makeRings() { const m = (this.ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uAge: { value: 9 }, uColor: { value: new THREE.Color() } }, vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: `uniform float uAge; uniform vec3 uColor; varying vec2 vP; void main(){ float l = length(vP), r = uAge * 7.5; float k = exp(-pow((l - r) * (3.2 - uAge), 2.)) * exp(-uAge * 2.6); gl_FragColor = vec4(uColor * k * 1.1, 1.); }` })); const o = new THREE.Mesh(new THREE.CircleGeometry(16, 64), m); o.rotation.x = -Math.PI / 2; o.position.y = 0.05; this.scene.add((this.shock = o)); }
  // ------------------------------------------------------------------------- what lies there
  makeBodies() {
    const std = (o) => new THREE.MeshStandardMaterial(o); const rock = new THREE.IcosahedronGeometry(1, 1), p = rock.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 4.1 + y * 2.3) + 0.13 * Math.sin(z * 5 + x); p.setXYZ(i, x * k, y * k * 0.76, z * k); } rock.computeVertexNormals();
    const tri = (v) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; };
    const paper = tri([0, 0, 1.3, 0.9, 0.55, 0, 0, 0, -1.3, 0, 0, 1.3, 0, 0, -1.3, -0.9, 0.55, 0]), moth = tri([0, 0, 0.55, 1.5, 0.25, 0.7, 0.9, 0.1, -0.8, 0, 0, 0.55, 0.9, 0.1, -0.8, 0, 0, -0.45, 0, 0, 0.55, -0.9, 0.1, -0.8, -1.5, 0.25, 0.7, 0, 0, 0.55, 0, 0, -0.45, -0.9, 0.1, -0.8]);
    const kinds = { stones: [rock, std({ roughness: 0.55, metalness: 0.1, flatShading: true }), 0x8c86a6], paper: [paper, std({ side: THREE.DoubleSide, roughness: 0.9, emissive: 0x332a38, flatShading: true }), 0xf3e6dc], water: [new THREE.SphereGeometry(1, 14, 10), std({ roughness: 0.03, metalness: 0.75, emissive: 0x0a1c3a }), 0x9cc4ff], moths: [moth, std({ side: THREE.DoubleSide, roughness: 0.8, emissive: 0x4a3f50, flatShading: true }), 0xffe9cf] };
    this.bodies = {}; for (const [k, [g, m, c]] of Object.entries(kinds)) { const o = new THREE.InstancedMesh(g, m, BODIES + SPARE); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.visible = false; o.userData.base = new THREE.Color(c); for (let i = 0; i < BODIES + SPARE; i++) o.setColorAt(i, o.userData.base); this.scene.add(o); this.bodies[k] = o; }
    this.threadGeo = new THREE.BufferGeometry(); this.threadPos = new Float32Array(400 * 6); this.threadGeo.setAttribute("position", new THREE.BufferAttribute(this.threadPos, 3).setUsage(THREE.DynamicDrawUsage)); this.threads = new THREE.LineSegments(this.threadGeo, new THREE.LineBasicMaterial({ color: C.cross.clone().multiplyScalar(1.3), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })); this.threads.frustumCulled = false; this.scene.add(this.threads);
  }
  resetWorld(keep = false) {
    const old = keep ? this.world : null; this.world = createWorld(this.reading && this.mode === "cast" ? this.reading : null, { matter: this.matter, n: old ? old.count : BODIES, spare: old ? BODIES + SPARE - old.count : SPARE, radius: 1.75, bodies: old ? (w) => { for (const k of ["x", "y", "z", "s", "size", "cut", "age"]) w[k].set(old[k]); } : null });
    for (const [k, o] of Object.entries(this.bodies)) o.visible = k === this.matter;
  }
  setMatter(m) { this.matter = m; if (this.mode === "cast") this.endCast(true); this.resetWorld(); }
  drawBodies(E) {
    const w = this.world, o = this.bodies[this.matter], q = (this._q ||= new THREE.Quaternion()), e = (this._e ||= new THREE.Euler()), p = (this._p ||= new THREE.Vector3()), s = (this._s ||= new THREE.Vector3()), M = (this._m ||= new THREE.Matrix4()), c = (this._c ||= new THREE.Color()), r = this.reading; let th = 0;
    for (let i = 0; i < w.count; i++) {
      const sz = w.size[i] * w.s[i] * S, a = w.age[i], air = Math.min(1, w.z[i] * 5), sp = hyp(w.vx[i], w.vy[i]), spin = (w.roll ||= new Float32Array(w.cap)); spin[i] += Math.min(0.2, sp * 0.05);
      s.setScalar(sz); let y = w.z[i] * S + sz * (this.matter === "stones" ? 0.55 : this.matter === "water" ? 0.5 : 0.1);
      if (this.matter === "moths") { const f = Math.sin(a * 21 + i); e.set(0.2, Math.atan2(w.vx[i], -w.vy[i]) + Math.PI, 0); s.x *= 0.35 + 0.65 * Math.abs(f); } else if (this.matter === "paper") e.set(air * Math.sin(a * 2.4 + i), i * 1.9 + spin[i] * 2, air * Math.sin(a * 1.9 + i * 2)); else if (this.matter === "water") { e.set(0, 0, 0); const k = 1 - air; s.y *= 1 - 0.55 * k; s.x *= 1 + 0.25 * k; s.z *= 1 + 0.25 * k; } else e.set(spin[i] * 3 + i, i * 2.1, spin[i] * 2);
      q.setFromEuler(e); p.set(w.x[i] * S, y, -w.y[i] * S); M.compose(p, q, s); o.setMatrixAt(i, M); c.copy(o.userData.base); if (this.mode === "draw") c.multiplyScalar(0.55);
      if (E > 0.02 && w.field) { const law = w.fly[i] ? "again" : w.knot[i] >= 0 ? "cross" : this.lawAt(w.x[i] - w.ox, w.y[i] - w.oy), moved = w.fly[i] ? 1 : w.knot[i] >= 0 ? 0.7 : Math.min(1, sp * 1.1 + w.z[i] * 1.5); if (law) c.lerp(C[law], 0.7 * moved * E).multiplyScalar(this.matter === "stones" || this.matter === "water" ? 1 + (w.fly[i] ? 1.6 : 0.4) * moved * E : 1 - 0.35 * moved * E); }
      o.setColorAt(i, c);
      if (E > 0.1 && w.knot[i] >= 0 && th < 400) { const k = r.knots[w.knot[i]]; this.threadPos.set([(k.x + w.ox) * S, (0.2 + w.oz) * S * this.rise, -(k.y + w.oy) * S, p.x, p.y, p.z], th++ * 6); }
    }
    o.count = w.count; o.instanceMatrix.needsUpdate = true; o.instanceColor.needsUpdate = true; this.threadGeo.setDrawRange(0, th * 2); this.threadGeo.attributes.position.needsUpdate = true;
  }
  lawAt(x, y) { const f = this.world.field; if (!f) return null; const u = Math.round(((x / 2.2 + 1) / 2) * (f.G - 1)), v = Math.round(((y / 2.2 + 1) / 2) * (f.G - 1)); return u < 0 || v < 0 || u >= f.G || v >= f.G ? null : LAWS[f.law[v * f.G + u]]; }
  // ------------------------------------------------------------------------- light in the air
  makeDust() {
    this.d = { x: new Float32Array(DUST), y: new Float32Array(DUST), z: new Float32Array(DUST), vx: new Float32Array(DUST), vy: new Float32Array(DUST), vz: new Float32Array(DUST), life: new Float32Array(DUST), max: new Float32Array(DUST).fill(1), c: new Uint8Array(DUST), home: new Int16Array(DUST) }; this.dn = 0;
    const g = (this.dustGeo = new THREE.BufferGeometry()); this.dp = new Float32Array(DUST * 6); this.dc = new Float32Array(DUST * 6); g.setAttribute("position", new THREE.BufferAttribute(this.dp, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("color", new THREE.BufferAttribute(this.dc, 3).setUsage(THREE.DynamicDrawUsage));
    this.dust = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.dust.frustumCulled = false; this.scene.add(this.dust);
  }
  spawnDust(n, E) {
    const r = this.reading, d = this.d, w = this.world, L = r.laws, R = Math.random, tot = [L.line * 0.8 + 0.12, L.point * 1.3, L.turn * 1.2, L.close * 0.16 + (r.doors.length ? 0.3 : 0), L.cross * 0.35, L.dot * 0.9, L.wave * 1.2, 0], sum = tot.reduce((a, b) => a + b, 0), g = () => (R() + R() + R() - 1.5) * 0.7, fly = [];
    if (r.rhymes.length) for (let i = 0; i < w.count; i++) if (w.fly[i]) fly.push(i);
    for (let k = 0; k < n; k++) {
      const i = this.dn++ % DUST; let q = R() * sum, law = 0; while (law < 7 && (q -= tot[law]) > 0) law++; let x = 0, y = 0, z = 0.03 + R() * 0.12, life = 0.9 + R() * 1.1, vx = 0, vy = 0, vz = 0, home = 0;
      if (fly.length && k % 3 === 0) { const b = fly[(R() * fly.length) | 0]; x = w.x[b] - w.ox + g() * 0.04; y = w.y[b] - w.oy + g() * 0.04; z = w.z[b] + g() * 0.04; law = 7; life = 0.7; }
      else if (law === 1 && r.tips.length) { let u = R() * r.burst, t = r.tips[0]; for (const o of r.tips) { t = o; if ((u -= o.s) <= 0) break; } x = t.x + g() * 0.06; y = t.y + g() * 0.06; z = 0.05 + R() * 0.1; vx = t.dx * 2.4 * Math.sqrt(t.s); vy = t.dy * 2.4 * Math.sqrt(t.s); vz = 0.5 * R(); life = 0.5 + R() * 0.9; }
      else if (law === 2 && r.curls.length) { const c = r.curls[(R() * r.curls.length) | 0], a = R() * 6.283, q = c.r * Math.sqrt(R()) * 1.25; x = c.x + q * Math.cos(a); y = c.y + q * Math.sin(a); z = c.spin > 0 ? R() * 0.3 : 0.3 + R() * 1.0; life = 1.4 + R() * 1.5; }
      else if (law === 3 && r.loops.length) { const l = r.loops[(R() * r.loops.length) | 0]; for (let t = 0; t < 14; t++) { const j = (R() * N * N) | 0; if (r.reg[j] === l.id) { x = posOf(j % N); y = posOf((j / N) | 0); z = r.H[j] * R(); break; } } if (!x && !y) { x = l.x; y = l.y; } home = l.id; life = 1.6 + R() * 1.6; }
      else if (law === 4 && r.knots.length) { const o = r.knots[(R() * r.knots.length) | 0]; x = o.x + g() * 0.12; y = o.y + g() * 0.12; z = 0.2 + g() * 0.12; life = 0.8; }
      else if (law === 5 && r.dots.length) { const o = r.dots[(R() * r.dots.length) | 0], a = R() * 6.283, q = 0.3 + 0.6 * R(); x = o.x + q * Math.cos(a); y = o.y + q * Math.sin(a); z = R() * 0.6; life = 1.5; }
      else { const f = r.flows[(R() * r.flows.length) | 0]; if (!f) continue; x = f.x + g() * 0.09; y = f.y + g() * 0.09; if (law !== 6) law = 0; else life = 1.4; }
      d.x[i] = x; d.y[i] = y; d.z[i] = Math.max(0.01, z); d.vx[i] = vx; d.vy[i] = vy; d.vz[i] = vz; d.c[i] = law; d.home[i] = home; d.life[i] = d.max[i] = life * (0.75 + 0.5 * E);
    }
  }
  stepDust(dt, E) {
    const d = this.d, w = this.world, r = this.reading, f = w.field, V = (this._v ||= [0, 0, 0]), gx = w.ox * S, gz = -w.oy * S, gy = w.oz * S, live = !!f && this.mode === "cast"; let m = 0;
    for (let i = 0; i < DUST; i++) {
      if (d.life[i] <= 0) continue; d.life[i] -= dt; if (d.life[i] <= 0) continue;
      if (live) {
        sample(f, d.x[i], d.y[i], d.z[i], V); let fz = V[2]; const c = d.c[i];
        if (c === 6) for (const o of r.waves) { const s = (d.x[i] - o.x) * o.ux + (d.y[i] - o.y) * o.uy; fz += 1.7 * Math.sin(o.k * s - 5.2 * w.t); }
        const k = Math.min(1, dt * (c === 1 ? 1.4 : 5)), e = Math.max(E, 0.15), n = 0.35 + r.shake * 40; d.vx[i] += (V[0] * e - d.vx[i]) * k + (Math.random() - 0.5) * n * dt * 6; d.vy[i] += (V[1] * e - d.vy[i]) * k + (Math.random() - 0.5) * n * dt * 6; d.vz[i] += (fz * e + (c === 1 ? 0 : 0.05) - d.vz[i]) * k + (Math.random() - 0.5) * n * dt * 4;
        if (c === 4) { d.vx[i] *= 0.9; d.vy[i] *= 0.9; d.vz[i] *= 0.9; }
      }
      let nx = d.x[i] + d.vx[i] * dt, ny = d.y[i] + d.vy[i] * dt; if (live && d.home[i] > 0 && regionAt(r, nx, ny) === 0) { if (r.doors.some((o) => hyp(nx - o.x, ny - o.y) < o.gap * 0.6)) d.home[i] = 0; else { d.vx[i] *= -0.4; d.vy[i] *= -0.4; nx = d.x[i]; ny = d.y[i]; } }
      d.x[i] = nx; d.y[i] = ny; d.z[i] += d.vz[i] * dt; if (d.z[i] < 0.008) { d.z[i] = 0.008; d.vz[i] = Math.abs(d.vz[i]) * 0.3; }
      const u = d.life[i] / d.max[i], b = Math.min(1, (1 - u) * 8) * Math.min(1, u * 2.2) * (0.5 + 0.7 * Math.min(1, E + 0.15)) * 0.9, c = C[LAWS[d.c[i]]], o = m * 6, L = 0.035, px = d.x[i] * S + gx, py = d.z[i] * S + gy, pz = -d.y[i] * S + gz;
      this.dp[o] = px; this.dp[o + 1] = py; this.dp[o + 2] = pz; this.dp[o + 3] = px - (d.vx[i] * L + 0.004) * S; this.dp[o + 4] = py - d.vz[i] * L * S; this.dp[o + 5] = pz + (d.vy[i] * L + 0.004) * S;
      this.dc[o] = c.r * b; this.dc[o + 1] = c.g * b; this.dc[o + 2] = c.b * b; this.dc[o + 3] = c.r * b * 0.1; this.dc[o + 4] = c.g * b * 0.1; this.dc[o + 5] = c.b * b * 0.1; m++;
    }
    this.dustGeo.setDrawRange(0, m * 2); this.dustGeo.attributes.position.needsUpdate = true; this.dustGeo.attributes.color.needsUpdate = true;
  }
  // ------------------------------------------------------------------------- ink on the pool
  setInk(reading) { // finished strokes, coloured by what they do
    this.reading = reading; for (const o of [...this.inkGroup.children]) { this.inkGroup.remove(o); o.geometry.dispose(); }
    this.echo = null; if (!reading) return;
    this.inkGroup.add(mesh(ribbonGeometry(inkLines(reading)), this.inkMat));
    if (reading.rhymes.length) { this.echo = mesh(ribbonGeometry(this.arcs(reading, 5, 0.035), "each"), (this.echoMat ||= ribbonMaterial({ uDash: { value: 1 }, uGlow: { value: 0.55 } }))); this.inkGroup.add(this.echo); }
    this.placeInk(0);
  }
  placeInk(u) { this.inkMat.depthTest = u > 0.5; const r = this.reading; if (!r) return; const e = u * u * (3 - 2 * u), k = lerp((r.R * PAD) / S, 1, e); this.inkGroup.scale.setScalar(k); this.inkGroup.position.set(r.cx * PAD * (1 - e), 0, -r.cy * PAD * (1 - e)); }
  setWet(pts) { // the stroke under the pen, before it is read
    if (this.wet) { this.scene.remove(this.wet); this.wet.geometry.dispose(); this.wet = null; } if (!pts || pts.length < 2) return; const c = new THREE.Color(0xe9e4ff);
    this.wet = mesh(ribbonGeometry([pts.map((q) => ({ p: [q.x * PAD, 0.035, -q.y * PAD], color: c, w: 0.075 * (0.6 + 0.8 * q.p) }))]), this.wetMat); this.scene.add(this.wet);
  }
  arcs(r, n, w) { const out = []; for (const q of r.rhymes) for (let i = 0; i < n; i++) { const u = q.a.unit[Math.floor(((i + 0.5) / n) * q.a.unit.length)], ax = q.a.x + u[0] * q.a.size, ay = q.a.y + u[1] * q.a.size, [bx, by] = applyRhyme(q, ax, ay), l = [], h = 0.22 + 0.4 * hyp(bx - ax, by - ay); for (let k = 0; k <= 22; k++) { const t = k / 22, y = 4 * h * t * (1 - t) * (0.8 + 0.2 * Math.sin(i * 2.4)); l.push({ p: [lerp(ax, bx, t) * S, 0.05 + y * S * 0.35, -lerp(ay, by, t) * S], up: [lerp(ax, bx, t) * S, (0.08 + y) * S, -lerp(ay, by, t) * S], color: C.again, w }); } out.push(l); } return out; }
  // ------------------------------------------------------------------------- the spell's body
  build() {
    const r = this.reading, G = this.spell; for (const o of [...G.children]) { G.remove(o); o.geometry.dispose(); }
    this.parts = {}; this.fxMat = ribbonMaterial({ uDash: { value: 1 }, uGlow: { value: 0 } }); this.beamMat = this.fxMat;
    if (r.loops.length) { // a closed line swells into a body with its own outline
      const pos = [], info = [], idx = [], id = new Int32Array(N * N * 2).fill(-1), at = (i, f) => { const k = i * 2 + f; if (id[k] < 0) { id[k] = pos.length / 3; const g = r.reg[i], l = g > 0 ? r.loops[g - 1] : null; pos.push(posOf(i % N) * S, (f ? -0.28 : 1) * r.H[i] * S, -posOf((i / N) | 0) * S); info.push(r.H[i], l ? l.hold : 0.9, l ? l.depth : 1); } return id[k]; };
      for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const i = y * N + x; if (Math.max(r.H[i], r.H[i + 1], r.H[i + N], r.H[i + N + 1]) <= 0) continue; for (const f of [0, 1]) idx.push(at(i, f), at(i + 1, f), at(i + N, f), at(i + 1, f), at(i + N + 1, f), at(i + N, f)); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 3)); g.setIndex(idx); g.computeVertexNormals();
      this.skinMat ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uRise: { value: 0 }, uGlow: { value: 0 }, uA: { value: C.close }, uB: { value: C.turn }, uE: { value: 0 } },
        vertexShader: `attribute vec3 aInfo; varying vec3 vI, vN, vW, vP; uniform float uRise, uTime, uE; void main(){ vec3 p = position; float b = 1. + .035 * uE * sin(uTime * 2.3 + p.x * .9 + p.z * .7); p.y *= uRise * b; vI = aInfo; vP = p; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(vec3(normal.x * max(uRise, .1), normal.y, normal.z * max(uRise, .1))); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform float uTime, uGlow; uniform vec3 uA, uB; varying vec3 vI, vN, vW, vP; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1. - abs(dot(normalize(vN), V)), 2.4), l = vI.x * 11. - uTime * .55, d = fwidth(l) + 1e-4, line = smoothstep(d * 1.6, 0., abs(fract(l) - .5) ) ; float film = .5 + .5 * sin(vI.x * 9. + dot(normalize(vN), V) * 7. + uTime * .5); vec3 c = mix(uA, mix(uB, vec3(1., .6, .8), film), .38 * f); float edge = smoothstep(.0, .05, vI.x); gl_FragColor = vec4(c * (f * .30 + line * .20 + .008) * edge * (.35 + .65 * vI.y) * uGlow, 1.); }` });
      G.add((this.parts.skin = mesh(g, this.skinMat)));
    }
    const lines = [], push = (n, fn) => { const l = []; for (let i = 0; i <= n; i++) l.push(fn(i / n)); lines.push(l); };
    for (const c of r.curls) if (Math.abs(c.spin) > 0.3) { // the air a whirl moves: rising or driven down
      const dir = Math.sign(c.spin), H = Math.min(2.1, 0.8 + 0.5 * Math.abs(c.spin)), arms = 3 + Math.round(Math.abs(c.spin)); for (let k = 0; k < arms; k++) push(80, (u) => { const v = dir > 0 ? u : 1 - u, a = dir * (u * (3 + 2.4 * Math.abs(c.spin)) + (k / arms) * 6.283), q = c.r * (dir > 0 ? 0.16 + 0.85 * v ** 1.7 : 0.12 + 0.95 * v ** 1.3); return { p: [(c.x + q * Math.cos(a)) * S, (0.05 + v * H) * S, -(c.y + q * Math.sin(a)) * S], color: C.turn, w: 0.1 * Math.sin(Math.PI * (0.05 + 0.9 * u)) }; });
    }
    for (const t of r.tips) if (t.s > 0.04) { const n = t.lone ? 1 : 3, L = (t.lone ? 0.4 : 0.75) + 0.9 * t.s; for (let k = 0; k < n; k++) { const a = (k - (n - 1) / 2) * 0.17, dx = t.dx * Math.cos(a) - t.dy * Math.sin(a), dy = t.dx * Math.sin(a) + t.dy * Math.cos(a); push(24, (u) => ({ p: [(t.x + dx * L * u) * S, (0.1 + 0.3 * L * u - 0.12 * u * u) * S, -(t.y + dy * L * u) * S], color: t.lone ? C.line : C.point, w: (t.lone ? 0.05 : 0.17 * Math.sqrt(t.s) + 0.04) * (1 - u) ** 0.8 + 0.005 })); } }
    for (const o of r.doors) for (let k = -3; k <= 3; k++) push(26, (u) => ({ p: [(o.x + -o.dy * k * o.gap * 0.13 * (1 + u) + o.dx * (u * 1.1 - 0.15)) * S, (0.1 + 0.16 * Math.sin(u * 2.6)) * S, -(o.y + o.dx * k * o.gap * 0.13 * (1 + u) + o.dy * (u * 1.1 - 0.15)) * S], color: C.close, w: 0.055 * (1 - u) }));
    for (const k of r.knots.slice(0, 40)) for (let q = 0; q < 2; q++) push(26, (u) => { const a = u * 6.283, w = 0.055 + 0.035 * q, tilt = q ? 0.9 : -0.6; return { p: [(k.x + w * Math.cos(a)) * S, (0.2 + w * Math.sin(a) * Math.sin(tilt)) * S, -(k.y + w * Math.sin(a) * Math.cos(tilt)) * S], color: C.cross, w: 0.035 }; });
    if (r.rhymes.length) lines.push(...this.arcs(r, 14, 0.05).map((l) => l.map((q) => ({ ...q, p: q.up }))));
    if (r.waves.length) for (const w of r.waves) for (const off of [-0.34, -0.17, 0.17, 0.34]) lines.push(Array.from({ length: 61 }, (_, i) => { const s = (i / 60) * w.len, x = w.x + w.ux * s - w.uy * off, y = w.y + w.uy * s + w.ux * off; return { p: [x * S, 0.16 * S, -y * S], color: C.wave, w: 0.06 * (1 - Math.abs(off) * 1.4) * Math.sin(Math.PI * (0.06 + 0.88 * (i / 60))), wave: [Math.min(0.75, 0.3 + w.amp) * (1 - Math.abs(off)), w.k * s] }; }));
    this.crowd = 1 / (1 + 0.035 * lines.length + 0.05 * r.knots.length); if (lines.length) G.add(mesh(ribbonGeometry(lines, "each"), this.fxMat));
    const spikes = r.tips.filter((t) => !t.lone && t.s > 0.05); if (spikes.length) { // points grow into crystal
      const list = []; let a = 5; const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647); for (const t of spikes) { const n = 4 + Math.round(t.s * 7); for (let k = 0; k < n; k++) list.push({ t, a: k ? (rnd() - 0.5) * 1.7 : 0, e: k ? 0.15 + rnd() * 1.0 : 0.32, L: (k ? 0.3 + 0.5 * rnd() : 1) * (0.14 + 0.5 * Math.sqrt(t.s)), d: rnd() * 0.3 }); }
      const g = new THREE.ConeGeometry(0.11, 1, 5, 1); g.translate(0, 0.5, 0); const b = new THREE.ConeGeometry(0.11, 0.18, 5, 1); b.rotateX(Math.PI); b.translate(0, -0.09, 0); const geo = mergeGeometries([g, b]).toNonIndexed(); geo.computeVertexNormals();
      this.gemMat ||= new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, uniforms: { uGlow: { value: 0 }, uC: { value: C.point } }, vertexShader: `varying vec3 vN, vW; varying float vY; void main(){ vY = position.y; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `uniform float uGlow; uniform vec3 uC; varying vec3 vN, vW; varying float vY; void main(){ vec3 V = normalize(cameraPosition - vW); float f = pow(1. - abs(dot(normalize(vN), V)), 1.6), k = .5 + .5 * dot(normalize(vN), normalize(vec3(-.4, .5, -.8))); vec3 c = mix(vec3(.24, .06, .05), uC, .25 + .55 * k) * (.35 + .5 * vY) + mix(uC, vec3(1., .9, .75), f) * f * 1.5; gl_FragColor = vec4(c * (.35 + uGlow * .85), clamp(uGlow * 1.4, 0., .93)); }` });
      const m = new THREE.InstancedMesh(geo, this.gemMat, list.length); m.frustumCulled = false; m.userData.list = list; this.parts.gems = m; G.add(m);
    }
    if (r.dots.length) { const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075 * S, 3), (this.orbMat ||= new THREE.MeshBasicMaterial({ color: C.dot.clone().multiplyScalar(1.5) })), r.dots.length); m.frustumCulled = false; this.parts.orbs = m; G.add(m); }
    const mix = new THREE.Color(0, 0, 0); let W = 0; for (const l of LAWS) { const w = r.laws[l] ** 1.5; W += w; mix.add(C[l].clone().multiplyScalar(w)); } this.tint = mix.multiplyScalar(1 / (W || 1));
  }
  growParts(rise, glow) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const g = this.parts?.gems; if (g) { g.userData.list.forEach((o, i) => { const u = clamp((rise - o.d) / 0.6, 0, 1), k = 1 - (1 - u) ** 3, a = Math.atan2(o.t.dy, o.t.dx) + o.a, L = o.L * S * k * (0.75 + 0.25 * glow) + 1e-4; d.set(Math.cos(a) * Math.cos(o.e), Math.sin(o.e), -Math.sin(a) * Math.cos(o.e)); q.setFromUnitVectors(up, d); p.set((o.t.x + 0.02 * o.t.dx) * S, 0.06 * S * rise, -(o.t.y + 0.02 * o.t.dy) * S); s.set(L * 0.75, L, L * 0.75); M.compose(p, q, s); g.setMatrixAt(i, M); }); g.instanceMatrix.needsUpdate = true; }
    const o = this.parts?.orbs; if (o) { this.reading.dots.forEach((t, i) => { const k = (0.55 + 0.45 * t.w) * rise * (0.9 + 0.1 * Math.sin(this.t * 4 + i)) * Math.min(1, glow * 1.5) + 1e-4; M.makeScale(k, k, k).setPosition(t.x * S, 0.28 * S * rise, -t.y * S); o.setMatrixAt(i, M); }); o.instanceMatrix.needsUpdate = true; }
  }
  // ------------------------------------------------------------------------- casting
  cast() { if (!this.reading) return; this.endCast(true); this.mode = "cast"; this.ct = 0; this.released = false; this.pulsed = 0; this.resetWorld(true); this.build(); this.cam.az = 0.0; this.cam.user = 0; }
  endCast(quiet) { if (this.mode !== "cast") return; this.mode = "after"; for (const o of [...this.spell.children]) { this.spell.remove(o); o.geometry.dispose(); } this.parts = null; this.rise = 0; this.world.r = null; this.threadGeo.setDrawRange(0, 0); if (!quiet && this.onend) this.onend(); }
  toDraw() { this.endCast(true); this.mode = "draw"; this.placeInk(0); }
  get seconds() { return this.reading ? KINDLE + RISE + this.reading.duration + FADE : 0; }
  // ------------------------------------------------------------------------- every frame
  advance(dt) {
    this.t += dt; const r = this.reading, w = this.world; let drawn = 1, rise = 0, glow = 1, E = 0;
    if (this.mode === "cast") {
      const T = (this.ct += dt); drawn = clamp(T / KINDLE, 0, 1); this.placeInk(clamp(T / KINDLE, 0, 1)); const a = clamp((T - KINDLE) / RISE, 0, 1), out = clamp((T - KINDLE - RISE - r.duration) / FADE, 0, 1); rise = (1 - (1 - a) ** 3) * (1 - out * out); glow = (T < KINDLE ? 1 : 1.1 + 0.35 * a) * (1 - out);
      if (T > KINDLE + RISE * 0.55) { if (!this.released) { this.released = true; this.ripple(0, 0, 1.3); this.shock.position.x = this.shock.position.z = 0; this.ringMat.uniforms.uAge.value = 0; this.ringMat.uniforms.uColor.value.copy(this.tint); this.shake = calm ? 0 : 0.16 * Math.min(1.5, r.force * (0.5 + r.burst)); this.spawnDust(Math.round(1700 * Math.min(1, 0.25 + 0.5 * (r.laws.point + r.laws.turn + r.laws.wave))), 1); }
        const n = dt > 1 / 45 ? 2 : 1; for (let k = 0; k < n; k++) step(w, dt / n); }
      E = envelope(r, w.t); if (w.pulses > this.pulsed) { if (this.pulsed++) { this.ripple(w.ox * S, -w.oy * S, 1); this.shock.position.x = w.ox * S; this.shock.position.z = -w.oy * S; this.ringMat.uniforms.uAge.value = 0; this.shake = calm ? 0 : 0.1; this.spawnDust(900, 1); } }
      if (this.released && E > 0.05) this.spawnDust(Math.round(DUST * 0.42 * dt * E * Math.min(1, 0.3 + 0.5 * (r.laws.point + r.laws.turn + r.laws.wave + r.laws.line + r.laws.dot))), E);
      this.inkGroup.position.set(this.inkGroup.position.x + w.ox * S, w.oz * S, this.inkGroup.position.z - w.oy * S); this.spell.position.set(w.ox * S, w.oz * S, -w.oy * S); this.growParts(rise, glow * (0.35 + 0.65 * Math.max(E, 0.25)));
      if (out >= 1) this.endCast();
    } else { step(w, Math.min(dt, 1 / 40)); if (this.mode === "after") { glow = 0.0; } }
    this.rise = rise; const set = (m, o) => { if (m) for (const k in o) m.uniforms[k].value = o[k]; }, lit = this.mode === "cast" ? glow * (0.5 + 0.5 * E) * rise : 0;
    set(this.inkMat, { uTime: this.t, uDrawn: drawn * 1.001, uRise: rise, uGlow: glow * (this.mode === "cast" ? 1.15 * (r ? 1 / (1 + 0.035 * r.knots.length) : 1) : 1), uAct: E * rise }); set(this.wetMat, { uTime: this.t }); set(this.echoMat, { uTime: this.t, uGlow: this.mode === "draw" ? 0.5 : 0 }); set(this.fxMat, { uTime: this.t, uRise: 0, uGlow: lit * 0.85 * (this.crowd || 1), uAct: E * rise, uDrawn: 1 }); set(this.skinMat, { uTime: this.t, uRise: rise, uGlow: this.mode === "cast" ? glow * rise * 1.05 : 0, uE: E }); set(this.gemMat, { uGlow: this.mode === "cast" ? Math.min(1.1, glow * rise * (0.5 + 0.6 * E)) : 0 });
    this.skyMat.uniforms.uTime.value = this.t; this.skyMat.uniforms.uAct.value = lit; if (this.tint) { this.skyMat.uniforms.uTint.value.copy(this.tint); this.water.material.uniforms.uTint.value.copy(this.tint); this.glow.color.copy(this.tint); set(this.seamMat, { uTime: this.t, uGlow: lit * 0.9 + 0 }); }
    this.water.material.uniforms.uTime.value = this.t; this.water.material.uniforms.uAct.value = lit; this.water.material.uniforms.uAt.value.set(w.ox * S, -w.oy * S); this.glow.intensity = lit * (this.matter === "stones" ? 26 : 12); this.glow.position.set(w.ox * S, 2.2, -w.oy * S); this.ringMat.uniforms.uAge.value += dt;
    this.stepDust(dt, E); this.drawBodies(E); this.moveCamera(dt);
  }
  moveCamera(dt) {
    const c = this.cam, goal = this.mode === "draw" ? 0 : 1; this.view += (goal - this.view) * (1 - Math.exp(-dt * (goal ? 1.9 : 3))); const v = this.view * this.view * (3 - 2 * this.view), w = this.world, tall = this.camera.aspect < 0.85 ? 1.9 : 1; // eased between the drawing seat and the open air
    if (this.mode !== "draw" && !c.held && !calm) c.az += dt * 0.11; this.focus.lerp(this._f ||= new THREE.Vector3(), 0); const f = this.mode === "cast" ? [w.ox * S * 0.75, 1.9, -w.oy * S * 0.75] : [this.focus.x, this.mode === "draw" ? 0 : 1.5, this.focus.z]; if (this.mode === "draw") f[0] = f[2] = 0; for (const [i, k] of ["x", "y", "z"].entries()) this.focus[k] += (f[i] - this.focus[k]) * (1 - Math.exp(-dt * 2.2));
    const sit = this.sit || (this.sit = new THREE.Vector3()), D = 13.4 * Math.max(1, 0.92 / Math.min(1, this.camera.aspect)); sit.set(0, D * 0.985, D * 0.17); const o = (this._o ||= new THREE.Vector3()), dist = c.dist * tall; o.set(Math.sin(c.az) * Math.cos(c.el) * dist, Math.sin(c.el) * dist, Math.cos(c.az) * Math.cos(c.el) * dist).add(this.focus);
    this.camera.position.lerpVectors(sit, o, v); this.shake *= Math.exp(-dt * 5); if (this.shake > 0.002) this.camera.position.add(o.set(Math.sin(this.t * 71), Math.sin(this.t * 83), Math.sin(this.t * 97)).multiplyScalar(this.shake)); this.camera.up.set(0, 1, 0); const look = this._l ||= new THREE.Vector3(); look.copy(this.focus).multiplyScalar(v); this.camera.lookAt(look);
  }
  render() { this.composer.render(); }
  resize() { const w = this.canvas.clientWidth || 2, h = this.canvas.clientHeight || 2; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.shiftView(); }
  shiftView() { const w = this.canvas.clientWidth, h = this.canvas.clientHeight, x = this.offX || 0, y = this.offY || 0; if (x || y) this.camera.setViewOffset(w, h, x, y, w, h); else this.camera.clearViewOffset(); }
  toPad(clientX, clientY) { const b = this.canvas.getBoundingClientRect(), n = new THREE.Vector2(((clientX - b.left) / b.width) * 2 - 1, -((clientY - b.top) / b.height) * 2 + 1), k = (this._ray ||= new THREE.Raycaster()); k.setFromCamera(n, this.camera); const o = k.ray.origin, d = k.ray.direction, t = -o.y / d.y; return { x: (o.x + d.x * t) / PAD, y: -(o.z + d.z * t) / PAD }; }
  orbit(dx, dy) { this.cam.az -= dx * 0.005; this.cam.el = clamp(this.cam.el + dy * 0.004, 0.12, 1.35); } zoom(k) { this.cam.dist = clamp(this.cam.dist * k, 6, 26); }
}
