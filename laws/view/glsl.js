// glsl.js — what every surface in the valley shares: the light, the haze, the law, and the drawn sigil.
import * as THREE from "three"; import { N, HALF } from "../land.js"; import { EDGE, CROWN } from "../law.js"; import { LAW } from "../lexicon.js";
export const PATCHES = 8, SIGILS = 3;
const v3 = (n = 1) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0));
// One set of uniforms, shared by reference by every material.
export const U = {
  uT: { value: 0 }, uMix: { value: 1 }, uPass: { value: 0 }, uEye: { value: new THREE.Vector3() },
  uSun: { value: new THREE.Vector3(0.36, 0.25, -0.9).normalize() }, uSunC: { value: new THREE.Color(5.0, 2.95, 1.5) }, uAmb: { value: new THREE.Color(0.26, 0.38, 0.64) }, uLow: { value: new THREE.Color(0.20, 0.15, 0.13) },
  uNoise: { value: null }, uSky: { value: null }, uShade: { value: null }, uShadeM: { value: new THREE.Matrix4() }, uShadeOn: { value: 1 },
  uA0: { value: null }, uA1: { value: null }, uB: { value: null }, uC: { value: null },
  uP: { value: v3(PATCHES) }, uPm: { value: v3(PATCHES) }, uPs: { value: v3(PATCHES) }, uPl: { value: v3(PATCHES) }, uPk: { value: v3(PATCHES) }, uPn: { value: 0 }, uEra: { value: 0 }, uWave: { value: new THREE.Vector4(0, 0, 0, 0) }, // place; shape; strip and height; laws
  uBend: { value: v3(3) }, uSig: { value: Array.from({ length: SIGILS }, () => null) }, uSigP: { value: v3(SIGILS) }, uSigC: { value: v3(SIGILS) }, uSigK: { value: v3(SIGILS) },
  uGlow: { value: v3(4) }, uGlowC: { value: v3(4) },
};
export const HUE = { gravity: [0.42, 0.40, 1.0], force: [1.0, 0.60, 0.24], bloom: [0.42, 1.0, 0.42], rime: [1.0, 0.22, 0.12], lumen: [0.92, 0.34, 0.95], span: [0.30, 0.88, 1.0], silk: [1.0, 0.94, 0.36], volt: [0.72, 0.76, 1.0] };
for (const [core, law] of Object.entries(LAW)) HUE[law] = HUE[core]; // by law as well as by core
export const LIB = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2D;
uniform float uT, uMix, uShadeOn, uEra; uniform vec4 uWave; uniform int uPass, uPn; uniform vec3 uEye, uSun, uSunC, uAmb, uLow; uniform sampler2D uNoise, uSky, uShade, uA0, uA1, uB, uC; uniform mat4 uShadeM;
uniform vec4 uP[${PATCHES}], uPm[${PATCHES}], uPs[${PATCHES}], uPl[${PATCHES}], uPk[${PATCHES}], uBend[3], uSigP[${SIGILS}], uSigC[${SIGILS}], uSigK[${SIGILS}], uGlow[4], uGlowC[4]; uniform sampler2D uSig[${SIGILS}];
const float N = ${N}., HALF = ${HALF}.;
float sat(float x){ return clamp(x, 0., 1.); }
float hash1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 land(sampler2D t, vec2 p){ vec2 u = clamp(p + HALF - .5, 0., N - 1.001); ivec2 i = ivec2(floor(u)); vec2 f = fract(u); return mix(mix(texelFetch(t, i, 0), texelFetch(t, i + ivec2(1, 0), 0), f.x), mix(texelFetch(t, i + ivec2(0, 1), 0), texelFetch(t, i + ivec2(1, 1), 0), f.x), f.y); }
vec4 ground(vec2 p){ return mix(land(uA0, p), land(uA1, p), uMix); } // height, water, life, soil
// how far across a patch: 0 the middle, 1 the edge
float reach(int i, vec2 p){ vec2 d = p - uP[i].xy, s = uPs[i].xy; float l = dot(s, s); if (l > 0.) d -= s * clamp(dot(d, s) / l, 0., 1.); vec2 e = vec2(dot(uPm[i].xy, d), dot(uPm[i].zw, d)); float q = length(e), k = uPs[i].w; if (k > 0.) { float t = atan(e.y, e.x), z = uPl[i].w; q *= 1. + k * (.5 * sin(3. * t + z) + .3 * sin(7. * t + z * 2.3) + .2 * sin(13. * t + z * 4.1)); } return q; }
float topOf(int i, float q){ return uP[i].z + uPs[i].z * (1. - ${CROWN} * q * q); }
vec3 hue(int i){ return uPl[i].rgb; }
// Space drags the picture of the land with it: spread outward where it's raised, drawn in under a hole
vec3 bend(vec3 p){ for (int i = 0; i < 3; i++) { vec4 b = uBend[i]; if (b.w == 0.) continue; vec2 d = p.xz - b.xy; float r = length(d), q = r / b.z; if (q >= 1. || r < 1e-4) continue; p.xz = b.xy + d * (1. + (1. - q) * b.w); } return p; }
vec2 round2(vec3 d){ return vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }
vec3 sky(vec3 d){ return textureLod(uSky, round2(d), 0.).rgb; }
float shade(vec3 p, vec3 n){ if (uShadeOn < .5) return 1.; vec4 s = uShadeM * vec4(p + n * .35, 1.); vec3 q = s.xyz * .5 + .5; if (any(lessThan(q.xy, vec2(.002))) || any(greaterThan(q.xy, vec2(.998)))) return 1.; vec2 z = vec2(textureSize(uShade, 0)), f = q.xy * z - .5; ivec2 i = ivec2(floor(f)); f = fract(f); float t = 0.; float b = .0011; mat4 w = mat4(0.); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) w[y][x] = texelFetch(uShade, i + ivec2(x - 1, y - 1), 0).r < q.z - b ? 0. : 1.; for (int y = 0; y < 4; y++) { float wy = y == 0 ? 1. - f.y : y == 3 ? f.y : 1.; t += wy * (w[y][0] * (1. - f.x) + w[y][1] + w[y][2] + w[y][3] * f.x); } return t / 9.; }
vec3 hazeC(vec3 d){ if (uEra > .5) return vec3(.030, .012, .016) + vec3(.55, .07, .03) * pow(max(0., dot(d, uSun)), 5.); if (uEra < -.5) { float g = max(0., dot(d, uSun)); return mix(vec3(.20, .36, .42), vec3(.80, .66, .42), .22 + .5 * g) + vec3(1.6, 1.1, .5) * pow(g, 8.) * .5; } float s = max(0., dot(d, uSun)); return mix(vec3(.15, .19, .30), vec3(.46, .30, .24), .28 + .42 * s) + vec3(1.5, .72, .28) * pow(s, 10.) * .42 + vec3(1., .6, .3) * pow(s, 90.) * .6; }
vec3 air(vec3 c, vec3 p){ vec3 d = p - uEye; float l = length(d); d /= l; float h = exp(-max(0., min(p.y, uEye.y)) * .006), a = uEra > .5 ? 1. - exp(-l * .00012) : 1. - exp(-l * .00125 * h - max(0., l - 150.) * .0005); return mix(c, hazeC(d), a); }
vec3 glows(vec3 p, vec3 n){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { if (uGlow[i].w <= 0.) continue; vec3 d = uGlow[i].xyz - p; float l = length(d); s += uGlowC[i].rgb * uGlow[i].w * (.35 + .65 * max(0., dot(n, d / l))) / (1. + l * l * uGlowC[i].w); } return s; }
vec3 light(vec3 p, vec3 n, float sh, float ao){ float up = n.y * .5 + .5; return uSunC * max(0., dot(n, uSun)) * sh + mix(uLow, uAmb, up) * ao + hazeC(normalize(vec3(n.x, .1, n.z))) * .16 * ao + glows(p, n); }
// what you drew, written on the land at the size it reaches. Red: in what order. Alpha: the line.
vec4 sigil(vec2 p){ vec4 o = vec4(0.);
  ${Array.from({ length: SIGILS }, (_, i) => `{ vec4 k = uSigK[${i}]; if (k.x > 0.) { vec2 d = (p - uSigP[${i}].xy) / uSigP[${i}].z; float c = cos(uSigP[${i}].w), s = sin(uSigP[${i}].w); vec2 u = vec2(d.x * c + d.y * s, d.x * s - d.y * c) * .26 + .5; if (all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) { vec4 t = textureLod(uSig[${i}], u, 0.); float wr = smoothstep(k.y + .02, k.y - .02, t.r), tip = smoothstep(.09, .0, k.y - t.r) * wr; float a = t.a * wr * k.x; o.rgb += uSigC[${i}].rgb * a * (1. + 5. * tip * step(k.y, 1.05)); o.a = max(o.a, a); } } }`).join("\n  ")}
  return o; }
// The six-sided lattice, as law.js has it: the nearest place in it, and how far from the join.
vec3 hexCell(vec2 p, float a){ float h = a * .8660254, j = floor(p.y / h + .5), best = 1e9; vec2 n = vec2(0.); for (float e = -1.; e <= 1.; e++) { float J = j + e, off = mod(J, 2.) * .5, i = floor(p.x / a - off + .5); vec2 c = vec2((i + off) * a, J * h); float d = dot(p - c, p - c); if (d < best) { best = d; n = c; } } vec2 d = abs(p - n); return vec3(n, a * .5 - max(d.x, d.x * .5 + d.y * .8660254)); }
// Chaos on a surface: crooked pieces with light in the cracks, each with its own idea of colour. Lowered, straight joins.
vec3 chaos(vec3 p, vec3 c, float ny){ for (int i = 0; i < ${PATCHES}; i++) { if (i >= uPn) break; vec4 k = uPk[i]; if (k.z == 0.) continue; float w = uP[i].w, q = reach(i, p.xz); if (q > 1. || p.y > topOf(i, q) + 1.) continue; float wild = (k.z > 0. ? 1. : smoothstep(.76, .84, q)) * w * smoothstep(1., .96, q); vec3 h = vec3(1., .94, .36);
  if (wild > .01) { vec2 g = vec2(p.x / k.x + .42 * sin(p.z / k.x * 1.7 + k.y), p.z / k.x + .42 * sin(p.x / k.x * 1.9 + k.y * 1.3)), f = fract(g), id = floor(g); float e = min(min(f.x, 1. - f.x), min(f.y, 1. - f.y)) * k.x, z = hash1(id + floor(uT * .37 + hash1(id)) * 7.), z2 = hash1(id + 3.7); vec3 o = z < .25 ? c.gbr : z < .5 ? c.brg : z < .7 ? c.rgb * vec3(1.5, .7, .6) : c.rgb * vec3(.6, .8, 1.5); c = mix(c, o * (.6 + .9 * z2), .72 * wild); c += mix(h, vec3(.4, .7, 1.4), z2) * (exp(-e * 7.) * 2.4 * (.35 + .65 * ny) + exp(-e * 1.1) * .10) * wild * (.55 + .45 * sin(uT * (2. + 5. * z) + z2 * 40.)); }
  if (k.z < 0.) { float o = (1. - smoothstep(.72, .78, q)) * w; vec3 x = hexCell(p.xz, k.w); float t = hash1(x.xy); c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * vec3(1.02, 1.0, .94) * (.82 + .36 * t), .55 * o); c *= 1. - .55 * o * smoothstep(.32, .0, x.z); c += h * o * (exp(-abs(x.z - .06) * 16.) * .34 * smoothstep(.55, .95, ny) + .05 * smoothstep(.94, 1., sin(uT * 1.1 - length(x.xy - uP[i].xy) * .35))); } } return c; }
// the front of something that has always been here, arriving
vec3 wave(vec3 p){ if (uWave.w <= 0.) return vec3(0.); float d = abs(length(p.xz - uWave.xy) - uWave.z); return vec3(.55, 1.3, 1.6) * (exp(-d * 1.6) * 2.6 + exp(-d * .3) * .35) * uWave.w; }
// the edge of a law, where it meets a surface
vec3 border(vec3 p){ vec3 s = vec3(0.); for (int i = 0; i < ${PATCHES}; i++) { if (i >= uPn) break; float w = uPm[i].x == 0. ? 0. : uP[i].w; if (w <= 0.) continue; float q = reach(i, p.xz); if (q > 1.06 || p.y > topOf(i, q) + 1.) continue; float R = 1. / max(length(uPm[i].xy), 1e-4), e = abs(q - .985) * R; s += hue(i) * w * (exp(-e * 2.2) * 1.5 + exp(-e * .45) * .16 + .02); } return s; }
`;
export const NOISE = `vec4 nz(vec2 p){ return textureLod(uNoise, p, 0.); } vec4 nzl(vec2 p){ return texture(uNoise, p); }
vec4 tri(vec3 p, vec3 n, float s){ vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; return nzl(p.zy * s) * w.x + nzl(p.xz * s) * w.y + nzl(p.xy * s) * w.z; }`;
// The land's own colour, from what it's made of and what's alive on it. Shared by the ground and the pieces torn out of it.
export const EARTH = NOISE + /* glsl */ `
struct Ground { vec3 c; vec3 n; float rough; float glow; };
Ground earth(vec3 p, vec3 n, float life, float soil, float wet, float loose){
  float d = length(p - uEye), near = exp(-d * .035); vec4 a = nzl(p.xz * .0137 + nz(p.xz * .0021).rg * .3), b = tri(p, n, .061) * .55 + tri(p.zyx + 31., n.zyx, .0217).gbar * .45, e = tri(p, n, .43) * .6 + tri(p.zyx, n.zyx, .117).brga * .4; b = (b - .5) * 1.35 + .5; e = (e - .5) * 1.3 + .5; float steep = 1. - smoothstep(.62, .86, n.y + (b.r - .5) * .22), bare = max(steep, 1. - smoothstep(.12, .5, soil + (b.g - .5) * .3));
  float str = nzl(vec2(p.y * .055 + a.r * .35, .37)).g, str2 = nzl(vec2(p.y * .21 + b.r * .25, .71)).r; vec3 rock = mix(vec3(.105, .092, .092), vec3(.27, .215, .18), smoothstep(.3, .72, str * .65 + str2 * .35)); rock *= .62 + .75 * b.b; rock = mix(rock, vec3(.36, .29, .23), smoothstep(.62, .8, e.r) * .35);
  vec3 dirt = mix(vec3(.205, .140, .100), vec3(.31, .225, .155), a.g); dirt *= .7 + .6 * b.r; float crack = smoothstep(.03, .0, abs(nzl(p.xz * .31 + a.rg * .1).b - .5)) * near; dirt *= 1. - .28 * crack * (1. - life); dirt = mix(dirt, vec3(.40, .32, .24), smoothstep(.6, .85, e.g) * .45);
  vec3 c = mix(dirt, rock, bare); float g = smoothstep(.12, .6, life + (b.b - .5) * .28) * (1. - steep * .75); vec3 moss = mix(vec3(.060, .105, .034), vec3(.145, .195, .060), a.b * .6 + b.g * .5); moss *= .65 + .7 * e.b; c = mix(c, moss, g); c = mix(c, c * vec3(.42, .43, .46), wet);
  float l = loose; if (l > .01) { vec2 q = p.xz * .06 + vec2(uT * .012, -uT * .009); float f = nzl(q + nz(q * .6).rg * .4).r; c = mix(c, mix(vec3(.10, .065, .045), vec3(.36, .22, .13), smoothstep(.35, .7, f)), l * .8); }
  vec3 g3 = vec3(e.r - .5, 0., e.g - .5) * .9 * (.35 + bare) + vec3(b.g - .5, b.r - .5, b.b - .5) * .8 * bare; Ground o; o.c = c; o.n = normalize(n + g3 * (.35 + .65 * near) * (1. - .7 * l)); o.rough = mix(1., .35, max(wet, l * .7)); o.glow = 0.; return o; }
`;
export const mat = (o) => { const m = new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: LIB + o.vertexShader, fragmentShader: LIB + o.fragmentShader }); return m; };
export function noiseTexture() { // four tiling noises in one picture
  const n = 256, d = new Uint8Array(n * n * 4), G = {}; let a = 12345; const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647); const grid = (f) => (G[f] ||= Array.from({ length: 4 }, () => Float32Array.from({ length: f * f }, rnd)));
  const at = (f, ch, x, y) => { const g = grid(f)[ch], i = Math.floor(x * f), j = Math.floor(y * f), u = x * f - i, v = y * f - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (i, j) => g[(i % f) + (j % f) * f]; return (q(i, j) * (1 - s) + q(i + 1, j) * s) * (1 - t) + (q(i, j + 1) * (1 - s) + q(i + 1, j + 1) * s) * t; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { let v = 0, w = 0.5, t = 0; for (const f of [4, 8, 16, 32, 64, 128]) { v += w * at(f, c, i / n, j / n); t += w; w *= 0.56; } d[(i + j * n) * 4 + c] = Math.max(0, Math.min(255, ((v / t - 0.5) * 2.1 + 0.5) * 255)); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
void EDGE;
