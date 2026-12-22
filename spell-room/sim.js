// sim.js — the room and everything in it, as physics. No graphics here: the page draws whatever
// this says is true, and the tests check it without a screen. Units are metres, kilograms, seconds.
//
// Rigid bodies are Rapier (https://rapier.rs). Water is water.js. Heat is a number on each wooden
// thing. A spell never moves an object by name. It does one of four physical things:
//     fireball      pushes outward from a point, and heats what it touches
//     rock          has mass and speed, and nothing else
//     wave          is water, let go, moving
//     gravity well  accelerates everything near it toward a point, light and heavy alike
import { Water } from "./water.js";
const { min, max, sqrt, abs, PI, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const ROOM = { x: 7, back: -7, front: 7.6, wall: 3.6 };
export const DT = 1 / 60, G = 9.81;
// half sizes · kg · how many N·s it takes to break · litres of water it pushes aside
export const KIND = {
  crate: { half: [0.4, 0.4, 0.4], mass: 34, tough: 340, vol: 180, wood: true, fuel: 15 },
  box: { half: [0.24, 0.24, 0.24], mass: 9, tough: 120, vol: 40, wood: true, fuel: 9 },
  barrel: { half: [0.33, 0.46, 0.33], mass: 42, tough: 430, vol: 200, wood: true, fuel: 18, round: true },
  stone: { half: [0.45, 0.35, 0.35], mass: 1050, tough: Infinity, vol: 440 },
  plank: { half: [0.4, 0.022, 0.09], mass: 2.4, tough: Infinity, vol: 5, wood: true, fuel: 7, bit: true },
  stave: { half: [0.055, 0.44, 0.02], mass: 1.9, tough: Infinity, vol: 4, wood: true, fuel: 7, bit: true },
  hoop: { half: [0.32, 0.03, 0.32], mass: 1.6, tough: Infinity, vol: 0.4, bit: true, round: true },
  rock: { mass: 0, tough: Infinity }, fireball: { mass: 5, tough: Infinity }, orb: { mass: 1, tough: Infinity },
};
const qmul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z });
export const turn = (q, v) => { const x = q.y * v[2] - q.z * v[1], y = q.z * v[0] - q.x * v[2], z = q.x * v[1] - q.y * v[0]; return [v[0] + 2 * (q.w * x + q.y * z - q.z * y), v[1] + 2 * (q.w * y + q.z * x - q.x * z), v[2] + 2 * (q.w * z + q.x * y - q.y * x)]; };
const axis = (x, y, z, a) => ({ x: x * Math.sin(a / 2), y: y * Math.sin(a / 2), z: z * Math.sin(a / 2), w: Math.cos(a / 2) });
// The throw that lands on the target: speed is kept, the angle is worked out. Too far, and it's thrown harder.
export function lob(from, to, speed, g) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], d = max(0.01, hypot(dx, dz)); if (g < 0.01) { const l = hypot(d, dy); return [dx / l * speed, dy / l * speed, dz / l * speed]; }
  const need = sqrt(g * (dy + hypot(d, dy))) * 1.02; speed = max(speed, need); const s2 = speed * speed, root = sqrt(max(0, s2 * s2 - g * (g * d * d + 2 * dy * s2))), t = Math.atan2(s2 - root, g * d); return [dx / d * Math.cos(t) * speed, Math.sin(t) * speed, dz / d * Math.cos(t) * speed];
}

export class Sim {
  constructor(R, { empty = false } = {}) {
    this.R = R; this.world = new R.World({ x: 0, y: -G, z: 0 }); this.world.timestep = DT; this.world.integrationParameters.numSolverIterations = 6; this.queue = new R.EventQueue(true); this.water = new Water(16, 96); this.things = new Map(); this.by = new Map(); this.t = 0; this.id = 1; this.events = []; this.wells = []; this.casts = []; this.rnd = (() => { let a = 9; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();
    const wall = (x, y, z, hx, hy, hz) => this.world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.8).setRestitution(0.1)); this.floor = wall(0, -0.5, 0, 20, 0.5, 20); wall(-ROOM.x - 0.5, 2, 0, 0.5, 4, 9); wall(ROOM.x + 0.5, 2, 0, 0.5, 4, 9); wall(0, 2, ROOM.back - 0.5, 9, 4, 0.5);
    const W = this.water; for (let j = 0; j < W.n; j++) for (let i = 0; i < W.n; i++) { const x = (i + 0.5) * W.dx - 8, z = (j + 0.5) * W.dx - 8; if (abs(x) > ROOM.x || z < ROOM.back) W.solid[j * W.n + i] = 2; }
    if (!empty) this.furnish(); }
  furnish() {
    const c = 0.402, y = (k) => c + k * 0.804; for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) this.add("crate", [-4.4 + i * 0.86 + r * 0.43, y(r), -2.6], 0); // a pyramid
    for (let r = 0; r < 3; r++) this.add("crate", [0.2 + 0.03 * r, y(r), -4.3], 0.1 * r); this.add("box", [0.1, y(2) + 0.65, -4.3], 0.4); this.add("crate", [1.1, y(0), -4.45], 0.15); this.add("box", [1.15, y(0) + 0.645, -4.4], 0.7); // a tower
    for (const [x, z] of [[3.6, -2.7], [4.32, -2.65], [3.62, -1.96], [4.34, -1.92]]) this.add("barrel", [x, 0.462, z]); this.add("barrel", [3.96, 1.385, -2.3]); this.add("barrel", [5.7, 0.462, -4.6]); this.add("barrel", [5.1, 0.462, -5.4]); // barrels
    this.add("stone", [-1.2, 0.352, -0.9], 0.25); this.add("crate", [-1.35, y(0), -2.0], 0.2); this.add("box", [2.0, 0.242, 0.4], 0.5); this.add("barrel", [1.75, 0.462, -1.0]); this.add("stone", [2.4, 0.352, -5.6], 1.2);
  }
  add(kind, pos, yaw = 0, o = {}) {
    const R = this.R, K = KIND[kind], d = (o.fixedBody ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic()).setTranslation(...pos).setRotation(o.rot || axis(0, 1, 0, yaw)).setCanSleep(true); if (o.vel) d.setLinvel(...o.vel); if (o.spin) d.setAngvel({ x: o.spin[0], y: o.spin[1], z: o.spin[2] }); if (o.ccd) d.setCcdEnabled(true);
    const body = this.world.createRigidBody(d), h = o.half || K.half; let s; if (o.radius) s = R.ColliderDesc.ball(o.radius); else if (kind === "hoop") s = R.ColliderDesc.cylinder(h[1], h[0]); else if (K.round) s = R.ColliderDesc.roundCylinder(h[1] - 0.03, h[0] - 0.03, 0.03); else s = R.ColliderDesc.cuboid(...h); if (o.hull) s = R.ColliderDesc.convexHull(o.hull) || s;
    const mass = o.mass || K.mass; s.setMass(mass).setFriction(kind === "rock" ? 0.6 : 0.55).setRestitution(kind === "rock" ? 0.12 : 0.18); s.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS | R.ActiveEvents.COLLISION_EVENTS).setContactForceEventThreshold(60 / DT); const col = this.world.createCollider(s, body);
    const T = { id: this.id++, kind, body, col, half: h, radius: o.radius || hypot(...h) * 0.62, mass, vol: o.vol ?? K.vol, wood: !!K.wood, bit: !!K.bit, heat: o.heat || 0, wet: o.wet || 0, char: o.char || 0, burning: !!o.burning, fuel: K.fuel || 0, tough: K.tough, born: this.t, start: [...pos], ...o.extra }; this.things.set(T.id, T); this.by.set(col.handle, T); return T;
  }
  remove(T) { if (!this.things.has(T.id)) return; this.things.delete(T.id); this.by.delete(T.col.handle); this.world.removeRigidBody(T.body); }
  say(type, o) { this.events.push({ type, t: this.t, ...o }); }
  pos(T) { if (!this.things.has(T.id)) return T.p || T.start; const p = T.body.translation(); return [p.x, p.y, p.z]; }
  // ------------------------------------------------------------------ casting
  // size: 1 is ordinary. pace: how briskly it was drawn. from: where it leaves the sigil. to: the point aimed at.
  cast(spell, from, to, size = 1, pace = 1) {
    const c = { spell, size, pace, t: this.t, moved: new Set(), broke: 0, lit: 0, doused: 0, top: 0, from: new Map() }; for (const T of this.things.values()) c.from.set(T.id, this.pos(T)); this.casts.push(c); if (this.casts.length > 6) this.casts.shift();
    if (spell === "rock") { const r = 0.31 * size, mass = 2600 * (4 / 3) * PI * r ** 3, v = lob(from, to, 16 * pace, G); c.mass = mass; c.speed = hypot(...v); const hull = new Float32Array(66); for (let i = 0; i < 22; i++) { const y = 1 - (2 * (i + 0.5)) / 22, q = sqrt(1 - y * y), a = i * 2.39996 + this.rnd() * 0.5, k = r * (0.86 + 0.24 * this.rnd()); hull.set([Math.cos(a) * q * k, y * k, Math.sin(a) * q * k], i * 3); } this.add("rock", from, 0, { radius: r, hull, mass, vel: v, spin: [-6 + 3 * this.rnd(), 2, 3], ccd: true, vol: mass / 2.6, extra: { cast: c, hull } }); this.say("launch", { spell, at: from, r }); }
    else if (spell === "fireball") { const v = lob(from, to, 18 * pace, G * 0.3), T = this.add("fireball", from, 0, { radius: 0.2 * size, vel: v, ccd: true, extra: { cast: c, power: size, fire: true } }); T.body.setGravityScale(0.3, true); c.speed = hypot(...v); c.mass = 5; this.say("launch", { spell, at: from }); }
    else if (spell === "well") { const v = lob(from, [to[0], to[1] + 1.1, to[2]], 12 * pace, 0), T = this.add("orb", from, 0, { radius: 0.16, vel: v, extra: { cast: c, power: size, aim: [to[0], to[1] + 1.1, to[2]], left: hypot(to[0] - from[0], to[1] + 1.1 - from[1], to[2] - from[2]) / hypot(...v) } }); T.body.setGravityScale(0, true); T.col.setSensor(true); c.speed = hypot(...v); this.say("launch", { spell, at: from }); }
    else if (spell === "wave") { const sx = clamp(from[0], -ROOM.x + 1, ROOM.x - 1), sz = 6.3, dx = to[0] - sx, dz = min(-0.5, to[2] - sz), l = hypot(dx, dz), v = 9 * pace, depth = 0.95 * size ** 0.7, width = 3.3 * size; this.water.pour(sx, sz, dx / l, dz / l, width, 0.9, depth, v, 0.7); c.speed = v; c.mass = depth * width * v * 0.7 * 1000 * 0.8; this.say("launch", { spell, at: [sx, depth, sz], dir: [dx / l, 0, dz / l], width }); }
    return c;
  }
  explode(T) {
    const at = this.pos(T), s = T.power, c = T.cast; this.remove(T); this.water.at(at[0], at[2], W); const drowned = at[1] < W.h + 0.1 && W.h > 0.12; if (drowned) { this.say("steam", { at, r: 1.2 * s }); this.water.add(at[0], at[2], 0.8, -0.12 * s, 0, 0); } const R = (2.2 + 1.5 * s) * (drowned ? 0.6 : 1), P = 760 * s * (drowned ? 0.35 : 1); this.say("blast", { at, r: R, drowned });
    for (const o of [...this.things.values()]) {
      if (o.kind === "orb") continue; const p = this.pos(o), d = [p[0] - at[0], p[1] - at[1], p[2] - at[2]], D = max(0.05, hypot(...d)), gap = max(0, D - o.radius); if (gap > R) continue; let cover = 1; // something solid in the way takes the blow instead
      const hit = this.world.castRay(new this.R.Ray({ x: at[0], y: max(at[1], 0.12), z: at[2] }, { x: d[0] / D, y: d[1] / D, z: d[2] / D }), D, true, undefined, undefined, o.col, undefined, (k) => { const q = this.by.get(k.handle); return !!q && q.mass > 25; }); if (hit && hit.timeOfImpact > 0.02) cover = 0.22;
      const f = (1 - gap / R) ** 2 * cover, face = o.kind === "rock" ? PI * o.radius ** 2 : max(o.half[0] * o.half[1], o.half[1] * o.half[2], o.half[0] * o.half[2]) * 4 * 0.9, J = P * f * face; if (o.wood) { this.warm(o, (drowned ? 60 : 620) * f, c); if (J > o.tough * 0.9) { this.smash(o, c, [d[0] / D * J / o.mass * 0.55, (d[1] / D + 0.4) * J / o.mass * 0.5, d[2] / D * J / o.mass * 0.55]); continue; } }
      const cap = min(J, o.mass * 16), u = [d[0] / D, d[1] / D + 0.35, d[2] / D], l = hypot(...u); o.body.applyImpulseAtPoint({ x: u[0] / l * cap, y: u[1] / l * cap, z: u[2] / l * cap }, { x: p[0], y: p[1] - o.half?.[1] * 0.3 || p[1], z: p[2] }, true);
    }
  }
  warm(o, q, c) { if (!o.wood || q <= 0) return; const dry = min(o.wet, q / 500); o.wet -= dry; q -= dry * 500; if (dry > 0.15) this.say("steam", { at: this.pos(o), r: 0.4 }); if (q <= 0) return; o.heat += q * (o.bit ? 1.5 : 1); if (!o.burning && o.heat > 230 && o.fuel > 0 && o.wet < 0.1) { o.burning = true; o.lit = c; if (c && !o.bit) c.lit++; this.say("ignite", { id: o.id }); } }
  // A broken thing becomes the boards it was made of, still moving as it was moving.
  smash(o, c, kick = [0, 0, 0]) {
    if (!this.things.has(o.id)) return; const p = o.body.translation(), q = o.body.rotation(), v = o.body.linvel(), w = o.body.angvel(), out = [], [a, b, e] = o.half || [0.4, 0.4, 0.4], carry = { heat: o.heat, wet: o.wet, char: o.char, burning: o.burning }; if (c) c.broke++; this.say("break", { at: [p.x, p.y, p.z], kind: o.kind, char: o.char }); this.remove(o);
    if (o.kind === "barrel") { for (let i = 0; i < 9; i++) { const t = (i / 9) * 2 * PI; out.push(["stave", [Math.cos(t) * 0.29, 0, Math.sin(t) * 0.29], axis(0, 1, 0, -t + PI / 2)]); } out.push(["hoop", [0, 0.26, 0], axis(0, 1, 0, 0)], ["hoop", [0, -0.26, 0], axis(0, 1, 0, 0)]); }
    else { const n = o.kind === "box" ? 1 : 2; for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const off = n === 1 ? 0 : (k - 0.5) * a; out.push(["plank", [0, s * (b - 0.03), off], axis(0, 1, 0, 0)], ["plank", [off, 0, s * (e - 0.03)], qmul(axis(0, 0, 1, PI / 2), axis(1, 0, 0, PI / 2))]); if (n > 1) out.push(["plank", [s * (a - 0.03), off, 0], qmul(axis(0, 1, 0, PI / 2), axis(1, 0, 0, PI / 2))]); } }
    const bits = []; for (const [kind, l, r] of out) { const at = turn(q, l), rv = [w.y * at[2] - w.z * at[1], w.z * at[0] - w.x * at[2], w.x * at[1] - w.y * at[0]], j = () => (this.rnd() - 0.5) * 1.6, half = kind === "plank" ? [a * 0.96, 0.022, 0.09] : KIND[kind].half; bits.push(this.add(kind, [p.x + at[0], max(0.05, p.y + at[1]), p.z + at[2]], 0, { rot: qmul(q, r), half, vel: [v.x + rv[0] + kick[0] + at[0] * 2 + j(), v.y + rv[1] + kick[1] + at[1] * 1.5 + abs(j()), v.z + rv[2] + kick[2] + at[2] * 2 + j()], spin: [w.x + j() * 4, w.y + j() * 4, w.z + j() * 4], ...(kind === "hoop" ? { heat: 0 } : carry), extra: { fuel: (KIND[kind].fuel || 0) * (1 - 0.6 * o.char) } })); }
    const loose = [...this.things.values()].filter((t) => t.bit); if (loose.length > 170) loose.slice(0, loose.length - 170).forEach((t) => this.remove(t)); return bits;
  }
  // ------------------------------------------------------------------ one sixtieth of a second
  step() {
    this.t += DT; const live = [...this.things.values()], N = live.length;
    for (const o of live) { o.p = this.pos(o); o.q = o.body.rotation(); o.body.resetForces(false); o.body.resetTorques(false); }
    // gravity wells: the same acceleration for a splinter and a boulder
    this.water.pull = null; for (const w of this.wells) { w.age += DT; const f = min(1, w.age / 0.35) * min(1, (w.life - w.age) / 0.25); this.water.pull = { x: w.at[0], y: w.at[1], z: w.at[2], K: w.K * f, max: 40, R: w.R }; for (const o of live) { if (o.kind === "orb") continue; const d = [w.at[0] - o.p[0], w.at[1] - o.p[1], w.at[2] - o.p[2]], D = hypot(...d); if (D > w.R) continue; const a = f * min(40, w.K / (D * D + 0.35)) * (1 - (D / w.R) ** 4), k = o.mass * a / max(D, 0.12); o.body.addForce({ x: d[0] * k, y: d[1] * k, z: d[2] * k }, true); if (D < 1.3) { const v = o.body.linvel(), b = o.mass * 2.2 * f; o.body.addForce({ x: -v.x * b, y: -v.y * b, z: -v.z * b }, true); } if (o.wood && D < 3) w.cast.moved.add(o.id); } if (w.age >= w.life) this.say("collapse", { at: w.at }); } this.wells = this.wells.filter((w) => w.age < w.life);
    this.soak(live); this.burn(live);
    for (const o of live) if (o.kind === "orb") { o.left -= DT; const p = o.p, near = hypot(o.aim[0] - p[0], o.aim[1] - p[1], o.aim[2] - p[2]); if (o.left <= 0 || near < 0.25 || abs(p[0]) > ROOM.x - 0.5 || p[2] < ROOM.back + 0.5) { this.wells.push({ at: [clamp(p[0], -6, 6), max(1, p[1]), max(-6, p[2])], K: 78 * o.power, R: 3.6 + 2.2 * o.power, age: 0, life: 3.6 + 0.9 * o.power, cast: o.cast, id: o.id, power: o.power }); this.say("well", { at: p }); this.remove(o); } }
    this.world.step(this.queue); const burst = new Set(), blow = [];
    this.queue.drainCollisionEvents((a, b, on) => { if (!on) return; for (const h of [a, b]) { const T = this.by.get(h); if (T?.fire) burst.add(T); } });
    this.queue.drainContactForceEvents((e) => { const A = this.by.get(e.collider1()), B = this.by.get(e.collider2()), J = e.totalForceMagnitude() * DT; blow.push([A, B, J]); });
    for (const [A, B, J] of blow) { if (A?.fire || B?.fire) continue; const c = this.casts[this.casts.length - 1], T = A && B && A.mass < B.mass ? A : B || A; if (T && this.things.has(T.id) && J > 90) this.say("knock", { at: this.pos(T), J, stone: !(A?.wood || B?.wood) }); for (const o of [A, B]) if (o && this.things.has(o.id) && J > o.tough * (1 - 0.75 * o.char)) this.smash(o, c); }
    for (const T of burst) if (this.things.has(T.id)) this.explode(T); const c = this.casts[this.casts.length - 1];
    for (const o of this.things.values()) { const p = this.pos(o); if (p[1] < -3 || p[2] > 13 || abs(p[0]) > 12 || (o.fire && this.t - o.born > 6)) { this.remove(o); continue; } if (c && !o.bit && c.from.has(o.id)) { const f = c.from.get(o.id), d = hypot(p[0] - f[0], p[1] - f[1], p[2] - f[2]); if (d > 0.25) c.moved.add(o.id); if (d > c.top) c.top = d; } }
    void N;
  }
  // ------------------------------------------------------------------ things in water
  soak(live) {
    const w = this.water; w.n && this.block(live); w.step(DT / 2); w.step(DT / 2); if (w.calm) return;
    for (const o of live) { if (o.kind === "orb" || o.p[1] > 3) continue; w.at(o.p[0], o.p[2], W); const low = o.p[1] - o.radius; if (o.fire) { if (W.h > 0.12 && low < W.h) this.explode(o); continue; } if (W.h < 0.02 || low > W.h) continue; const q = o.body.rotation(), v = o.body.linvel(), a = o.body.angvel(), h = o.half || [o.radius, o.radius, o.radius], corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]], up = turn(q, [0, 1, 0])[1], tall = max(0.03, abs(up) * h[1] + sqrt(max(0, 1 - up * up)) * min(h[0], h[2])); let wet = 0;
      for (const [i, j] of corners) { const l = turn(q, [i * h[0] * 0.7, 0, j * h[2] * 0.7]), x = o.p[0] + l[0], y = o.p[1] + l[1], z = o.p[2] + l[2]; w.at(x, z, W); const s = clamp((W.h - (y - tall)) / (2 * tall), 0, 1); if (s <= 0) continue; wet += s / 4; const V = [v.x + a.y * l[2] - a.z * l[1], v.y + a.z * l[0] - a.x * l[2], v.z + a.x * l[1] - a.y * l[0]], rel = [W.u - V[0], -V[1], W.w - V[2]], sp = hypot(rel[0], rel[2]), A = max(h[0], h[2]) * 2 * tall * 2 * s / 4, F = min(0.5 * 1000 * 1.05 * A * sp, o.mass / 4 / DT * 0.45); o.body.addForceAtPoint({ x: rel[0] * F, y: G * (o.vol || 0) / 4 * s + rel[1] * min(o.mass / 4 / DT * 0.2, 260 * s * h[0] * h[2] * 4), z: rel[2] * F }, { x, y, z }, true); }
      if (wet > 0.02) { o.wet = min(1, o.wet + DT * 4 * wet + (wet > 0.1 ? 0.03 : 0)); const sp = hypot(v.x, v.z); if (sp > 2) w.drag(o.p[0], o.p[2], v.x, v.z, min(0.5, o.mass / 700)); if (o.burning && wet > 0.12) this.douse(o); o.heat *= 1 - min(1, wet * DT * 8); } }
  }
  block(live) { const w = this.water, n = w.n; for (let i = 0; i < n * n; i++) if (w.solid[i] === 1) w.solid[i] = 0; for (const o of live) { if (o.mass < 300 || !o.half || o.p[1] > 0.7) continue; const y = turn(o.body.rotation(), [1, 0, 0]), a = Math.atan2(-y[2], y[0]), c = Math.cos(a), s = Math.sin(a), r = 0.7, i0 = w.cell(o.p[0] - r), i1 = w.cell(o.p[0] + r), j0 = w.cell(o.p[2] - r), j1 = w.cell(o.p[2] + r); for (let j = max(0, j0); j <= min(n - 1, j1); j++) for (let i = max(0, i0); i <= min(n - 1, i1); i++) { const x = (i + 0.5) * w.dx - 8 - o.p[0], z = (j + 0.5) * w.dx - 8 - o.p[2]; if (abs(x * c - z * s) < o.half[0] && abs(x * s + z * c) < o.half[2] && !w.solid[j * n + i] && w.h[j * n + i] < o.p[1] + o.half[1]) w.solid[j * n + i] = 1; } } }
  douse(o) { o.burning = false; o.heat = 40; const c = this.casts[this.casts.length - 1]; if (c && !o.bit) c.doused++; this.say("steam", { at: this.pos(o), r: 0.7 }); this.say("douse", { id: o.id }); }
  // ------------------------------------------------------------------ fire: heat, passed to whatever is close
  burn(live) {
    const hot = live.filter((o) => o.burning); for (const o of live) if (!o.burning && o.heat > 0) o.heat *= 1 - 0.12 * DT;
    for (const o of hot) { o.fuel -= DT; o.char = min(1, o.char + DT / (KIND[o.kind].fuel || 8)); o.heat = min(600, o.heat + 60 * DT); if (o.fuel <= 0) { this.say("ash", { at: o.p, bit: o.bit }); if (o.bit) this.remove(o); else this.smash(o, null).forEach((b) => (b.fuel = min(b.fuel, 2.5 + 2 * this.rnd()))); continue; }
      for (const q of live) { if (!q.wood || q === o || q.burning || !this.things.has(q.id)) continue; const d = [q.p[0] - o.p[0], q.p[1] - o.p[1], q.p[2] - o.p[2]], gap = hypot(...d) - (o.radius + q.radius) * 0.95; if (gap > 0.45) continue; this.warm(q, DT * (o.bit ? 26 : 95) * (1 - max(0, gap) / 0.45) * (d[1] > 0.2 ? 1.7 : 1), o.lit); } }
  }
}
const W = { h: 0, u: 0, w: 0 };
export function report(c) { // what a cast actually did, in numbers
  const n = (k, one, many) => `${k} ${k === 1 ? one : many}`, did = []; if (c.broke) did.push(`broke ${c.broke}`); if (c.lit) did.push(`set ${c.lit} alight`); if (c.doused) did.push(`put out ${n(c.doused, "fire", "fires")}`); if (c.moved.size) did.push(`moved ${c.moved.size}${c.top > 0.4 ? `, the furthest ${c.top.toFixed(1)} m` : ""}`); return did.length ? did.join(", ") : "nothing yet";
}
