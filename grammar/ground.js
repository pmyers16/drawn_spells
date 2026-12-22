// ground.js — the floor, and the holes in it. A pit is a real hole: the floor's solid shape is cut
// along the line you drew, and each outline inside the first is a step that sinks further. Whatever
// stands on it goes down with it. The ink lies under the stones, so a deep pit finds some.
const { hypot, max, min, abs, sqrt } = Math, clamp = (v, a, b) => max(a, min(b, v));
export const AREA = (p) => { let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return a / 2; };
export const within = (p, x, y) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; };
export function triangles(p) { // cut an outline into triangles, ear by ear
  const v = p.map((_, i) => i), out = [], X = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), same = (a, b) => abs(a[0] - b[0]) + abs(a[1] - b[1]) < 1e-9; let guard = 0;
  while (v.length > 3 && guard++ < 400) { let cut = false; for (let i = 0; i < v.length; i++) { const a = v[(i + v.length - 1) % v.length], b = v[i], c = v[(i + 1) % v.length]; if (X(p[a], p[b], p[c]) <= 1e-9) continue; if (v.some((k) => k !== a && k !== b && k !== c && !same(p[k], p[a]) && !same(p[k], p[b]) && !same(p[k], p[c]) && X(p[a], p[b], p[k]) >= 0 && X(p[b], p[c], p[k]) >= 0 && X(p[c], p[a], p[k]) >= 0)) continue; out.push([a, b, c]); v.splice(i, 1); cut = true; break; } if (!cut) { const i = v.findIndex((_, k) => abs(X(p[v[(k + v.length - 1) % v.length]], p[v[k]], p[v[(k + 1) % v.length]])) <= 1e-9); if (i < 0) break; v.splice(i, 1); } }
  if (v.length === 3) out.push([...v]); return out;
}
const crosses = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < -1e-12 && o(c, d, a) * o(c, d, b) < -1e-12; };
export function band(outer, inner) { // the area between two outlines, as triangles of points
  outer = AREA(outer) < 0 ? [...outer].reverse() : outer; if (!inner) return triangles(outer).map((t) => t.map((i) => outer[i])); const hole = AREA(inner) > 0 ? [...inner].reverse() : inner, all = []; outer.forEach((a, i) => hole.forEach((b, j) => all.push([hypot(a[0] - b[0], a[1] - b[1]), i, j]))); all.sort((a, b) => a[0] - b[0]);
  const free = (i, j) => { for (const P of [outer, hole]) for (let k = 0; k < P.length; k++) if (crosses(outer[i], hole[j], P[k], P[(k + 1) % P.length])) return false; return true; }, [, i, j] = all.find(([, a, b]) => free(a, b)) || all[0], p = [...outer.slice(0, i + 1), ...hole.slice(j), ...hole.slice(0, j + 1), ...outer.slice(i)]; return triangles(p).map((t) => t.map((k) => p[k]));
}
const prism = (R, t, a, b) => { const o = []; for (const y of [a, b]) for (const q of t) o.push(q[0], y, q[1]); return R.ColliderDesc.convexHull(new Float32Array(o)); };

export class Ground {
  constructor(sim, room) { this.sim = sim; this.room = room; this.pits = []; this.cols = []; this.rev = 0; this.ledges = []; this.lay(); }
  ledge(x0, z0, x1, z1, y) { const R = this.sim.R, L = { x0, z0, x1, z1, y }; this.ledges.push(L); L.col = this.fix(R.ColliderDesc.cuboid((x1 - x0) / 2, y / 2, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, y / 2, (z0 + z1) / 2)); }
  fix(d, body) { return this.sim.world.createCollider(d.setFriction(0.8).setRestitution(0.08).setCollisionGroups(0x0001ffff), body); }
  // the flat floor, cut into slabs round every patch that has a hole in it
  lay() {
    const { sim } = this, R = sim.R; for (const c of this.cols) sim.world.removeCollider(c, true); this.cols = []; const X = [-20, 20], Z = [-20, 20]; for (const p of this.pits) { X.push(p.rect[0], p.rect[2]); Z.push(p.rect[1], p.rect[3]); } X.sort((a, b) => a - b); Z.sort((a, b) => a - b);
    for (let i = 1; i < X.length; i++) { let run = null; for (let j = 1; j <= Z.length; j++) { const dead = j === Z.length || X[i] - X[i - 1] < 1e-6 || this.pits.some((p) => { const x = (X[i] + X[i - 1]) / 2, z = (Z[j] + Z[j - 1]) / 2; return x > p.rect[0] && x < p.rect[2] && z > p.rect[1] && z < p.rect[3]; }); if (!dead) { run = run || [Z[j - 1], 0]; run[1] = Z[j]; } if (dead && run) { if (run[1] - run[0] > 1e-6) this.cols.push(this.fix(R.ColliderDesc.cuboid((X[i] - X[i - 1]) / 2, 0.5, (run[1] - run[0]) / 2).setTranslation((X[i] + X[i - 1]) / 2, -0.5, (run[0] + run[1]) / 2))); run = null; } } }
    for (const p of this.pits) { const [a, b, c, d] = p.rect; for (const t of band([[a, b], [c, b], [c, d], [a, d]], p.levels[0])) { const s = prism(R, t, -5, 0); if (s) this.cols.push(this.fix(s)); } } this.rev++;
  }
  // levels: outlines on the page. at: where. right, fwd: which way the page faces on the floor.
  dig(levels, deep, at, right, fwd, cast = null) {
    const { sim } = this, flat = (v) => { const l = hypot(v[0], v[2]) || 1; return [v[0] / l, v[2] / l]; }, r = flat(right), f = [r[1], -r[0]]; void fwd; let P = levels.map((p) => p.map((q) => [at[0] + r[0] * q[0] + f[0] * q[1], at[2] + r[1] * q[0] + f[1] * q[1]]));
    const all = P[0], x0 = min(...all.map((q) => q[0])), x1 = max(...all.map((q) => q[0])), z0 = min(...all.map((q) => q[1])), z1 = max(...all.map((q) => q[1])), X = this.room.x - 0.5, k = min(1, (2 * X - 0.2) / (x1 - x0), 8 / (z1 - z0)); let dx = max(0, -X - x0) + min(0, X - x1), dz = max(0, this.room.back + 0.5 - z0) + min(0, 6 - z1);
    for (const L of this.ledges) if (!L.moving && x1 + dx > L.x0 - 0.35 && x0 + dx < L.x1 + 0.35 && z1 + dz > L.z0 - 0.35 && z0 + dz < L.z1 + 0.35) dz += L.z1 + 0.4 - (z0 + dz); P = P.map((p) => p.map((q) => [at[0] + (q[0] - at[0]) * k + dx, at[2] + (q[1] - at[2]) * k + dz]));
    const rect = [min(...P[0].map((q) => q[0])) - 0.32, min(...P[0].map((q) => q[1])) - 0.32, max(...P[0].map((q) => q[0])) + 0.32, max(...P[0].map((q) => q[1])) + 0.32]; for (const o of this.pits) if (o.rect[0] < rect[2] && o.rect[2] > rect[0] && o.rect[1] < rect[3] && o.rect[3] > rect[1]) this.fill(o, true); this.pits = this.pits.filter((o) => !o.gone); // new ground over old: the old pit is closed first
    const c = AREAC(P[P.length - 1]), pit = { levels: P, deep, rect, at: [c[0], 0, c[1]], depth: P.map(() => 0), goal: P.map((_, i) => (deep * (i + 1)) / P.length), age: 0, cast, id: sim.id++, floors: [], v: 0 }; this.pits.push(pit);
    P.forEach((p, i) => { const body = sim.world.createRigidBody(sim.R.RigidBodyDesc.kinematicPositionBased()); for (const t of band(p, P[i + 1])) { const s = prism(sim.R, t, -3, 0); if (s) this.fix(s, body); } pit.floors.push(body); }); this.lay(); for (const T of sim.things.values()) T.body.wakeUp(); sim.say("dig", { at: pit.at, pit }); return pit;
  }
  fill(p, now) { if (now) { p.gone = true; for (const b of p.floors) this.sim.world.removeRigidBody(b); p.floors = []; for (const T of this.sim.things.values()) { const q = T.body.translation(); if (q.y < 0.3 && within(p.levels[0], q.x, q.z)) T.body.setTranslation({ x: q.x, y: 0.5 + T.radius * 0.5, z: q.z }, true); } p.depth = p.depth.map(() => 0); this.sim.water.sink(this); } else p.closing = true; }
  step(dt) {
    let dirty = false; for (const p of this.pits) { p.age += dt; p.v = min(1.7, p.v + 3.5 * dt); let moving = false; p.depth.forEach((d, i) => { const to = p.closing ? 0 : p.goal[i], n = d < to ? min(to, d + p.v * dt) : max(to, d - 1.2 * dt); if (n !== d) { moving = true; p.depth[i] = n; p.floors[i].setNextKinematicTranslation({ x: 0, y: -n, z: 0 }); } });
      if (moving) { dirty = true; p.moving = true; } else if (p.moving) { p.moving = false; if (p.closing) { this.fill(p, true); dirty = true; } else { const at = [p.at[0], -p.depth[p.depth.length - 1], p.at[2]]; if (p.deep > 1.05) this.sim.seep(at, 1, p); if (p.cast) this.sim.arrive(p.cast, at, [0, 1, 0], null, p); } } }
    if (this.pits.some((p) => p.gone)) { this.pits = this.pits.filter((p) => !p.gone); this.lay(); } if (dirty) this.sim.water.sink(this);
  }
  depth(x, z) { for (const p of this.pits) if (x > p.rect[0] && x < p.rect[2] && z > p.rect[1] && z < p.rect[3] && within(p.levels[0], x, z)) { let i = 0; while (i < p.levels.length - 1 && within(p.levels[i + 1], x, z)) i++; return p.depth[i]; } return 0; }
  top(x, z, y = 9) { for (const L of this.ledges) if (x > L.x0 && x < L.x1 && z > L.z0 && z < L.z1 && y > L.y - 0.35) return L.y; return -this.depth(x, z); }
  // has a small thing at (x, y, z), that was at (a, b, c), run into the room?
  touch(x, y, z, a, b, c, pad) {
    const R = this.room; if (abs(x) > R.x - pad && y < R.wall + 0.2) return { p: [Math.sign(x) * (R.x - pad), y, z], n: [-Math.sign(x), 0, 0] }; if (z < R.back + pad && y < R.wall + 0.2) return { p: [x, y, R.back + pad], n: [0, 0, 1] };
    for (const L of this.ledges) if (x > L.x0 - pad && x < L.x1 + pad && z > L.z0 - pad && z < L.z1 + pad && y < L.y + pad) { if (b >= L.y) return { p: [x, L.y + pad, z], n: [0, 1, 0] }; const dx = min(x - L.x0, L.x1 - x), dz = L.z1 - z; return dz < dx ? { p: [x, y, L.z1 + pad], n: [0, 0, 1] } : x - L.x0 < L.x1 - x ? { p: [L.x0 - pad, y, z], n: [-1, 0, 0] } : { p: [L.x1 + pad, y, z], n: [1, 0, 0] }; }
    if (y > pad) return null; const t = -this.depth(x, z); if (y > t + pad) return null; const was = -this.depth(a, c); if (t > was + 0.05 && b < t - 0.02) return { p: [a, max(y, was + pad), c], n: [Math.sign(a - x) || 0, 0, Math.sign(c - z) || 0] }; return { p: [x, t + pad, z], n: [0, 1, 0] };
  }
}
const AREAC = (p) => { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }; void clamp; void sqrt;
