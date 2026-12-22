// gates.js — a portal is two or more mouths. Go in through one and you come out of the next, with the
// speed you went in with, turned the way the new mouth faces. Things, water, silk, heat, blasts and
// the pull of a gravity well all go through.
import { within } from "./ground.js";
const { hypot, max, min, abs, sqrt } = Math; const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export function mouth(at, n, poly, r, eye) { // u right, v up, n out of the wall
  let v = abs(n[1]) > 0.7 ? [-eye.right[2] * -1, 0, 0] : [0, 1, 0]; if (abs(n[1]) > 0.7) { const l = hypot(eye.right[0], eye.right[2]) || 1, R = [eye.right[0] / l, 0, eye.right[2] / l]; v = cross(n[1] > 0 ? [0, 1, 0] : [0, -1, 0], R); } const u = cross(v, n); return { c: at.map((q, i) => q + n[i] * 0.012), n, u, v, poly, r, age: 0 };
}
const see = (m, p) => { const d = [p[0] - m.c[0], p[1] - m.c[1], p[2] - m.c[2]]; return [dot(d, m.u), dot(d, m.v), dot(d, m.n)]; };
export const carry = (a, b, l) => { const x = -l[0], y = l[1], z = -l[2]; return [0, 1, 2].map((i) => b.u[i] * x + b.v[i] * y + b.n[i] * z); }; // a direction, taken from mouth a's view to mouth b's
export class Gates {
  constructor(sim) { this.sim = sim; this.sets = []; }
  open(mouths, cast) { const G = { mouths, age: 0, cast, id: this.sim.id++ }; mouths.forEach((m, i) => { m.to = mouths[(i + 1) % mouths.length]; m.k = min(1, m.to.r / m.r); m.lit = 0; m.set = G; }); this.sets.push(G); for (const T of this.sim.things.values()) T.body.wakeUp(); return G; }
  get all() { return this.sets.flatMap((g) => g.mouths); }
  shut(G) { this.sets = this.sets.filter((g) => g !== G); }
  hole(m, a, b, k = 1) { return within(m.poly, a / k, b / k); }
  // where does a point end up that goes through m? null if it doesn't
  pass(m, p, v, dt) { const l = see(m, p), w = [dot(v, m.u), dot(v, m.v), dot(v, m.n)]; if (l[2] < 0 || l[2] + w[2] * dt > 0) return null; const t = l[2] / max(1e-6, -w[2]); if (!this.hole(m, l[0] + w[0] * t, l[1] + w[1] * t)) return null; const e = m.to, q = carry(m, e, [l[0], l[1], 0]); return { p: e.c.map((c, i) => c + q[i] + e.n[i] * 0.03), v: carry(m, e, w) }; }
  things(live, dt) {
    const M = this.all, sim = this.sim; for (const m of M) m.age += dt; if (!M.length && !this.had) return; this.had = M.length > 0;
    for (const o of live) {
      if (o.kind === "orb" || !sim.things.has(o.id)) continue; let free = false; const v = o.body.linvel(), V = [v.x, v.y, v.z], h = o.half ? [...o.half].sort((a, b) => a - b) : [o.radius, o.radius, o.radius];
      for (const m of M) {
        if (m.age < 0.25) continue; const l = see(m, o.p), vn = dot(V, m.n), size = o.radius + abs(vn) * dt * 2 + 0.05; if (l[2] > size || l[2] < -o.radius - 0.3 || hypot(l[0], l[1]) > m.r * 2 + 0.3) continue; if (h[1] > m.r * 1.12 || h[1] > m.to.r * 1.12) { m.lit = max(m.lit, 0); continue; }
        if (!this.hole(m, l[0], l[1], 1.05)) continue; free = true; const last = o.gate === m && sim.t - o.gateT < 0.1; if (l[2] > size * 0.5 && vn > -0.2 && !last) { /* resting at the lip */ }
        if (l[2] + vn * dt <= 0.0 && !(o.out === m && sim.t - o.outT < 0.12)) {
          const e = m.to, k = 1, s = [l[0], l[1], 0].map((q) => q * min(1, e.r / m.r) * k), c = carry(m, e, s), w = carry(m, e, [dot(V, m.u), dot(V, m.v), dot(V, m.n)]), out = max(0.02, 0.02 - l[2] * 0); const n = e.n, sp = dot(w, n), kick = max(0, 1.1 - sp); for (let i = 0; i < 3; i++) w[i] += n[i] * kick; const a = o.body.angvel(), A = carry(m, e, [dot([a.x, a.y, a.z], m.u), dot([a.x, a.y, a.z], m.v), dot([a.x, a.y, a.z], m.n)]);
          const X = turnVia(m, e, o.body.rotation()); o.body.setTranslation({ x: e.c[0] + c[0] + n[0] * out, y: e.c[1] + c[1] + n[1] * out, z: e.c[2] + c[2] + n[2] * out }, true); o.body.setLinvel({ x: w[0], y: w[1], z: w[2] }, true); o.body.setAngvel({ x: A[0], y: A[1], z: A[2] }, true); o.body.setRotation(X, true); o.p = [e.c[0] + c[0], e.c[1] + c[1], e.c[2] + c[2]]; o.q = X; o.out = e; o.outT = sim.t; o.lat = null; o.jump = sim.t; m.lit = e.lit = 1; m.set.passed = (m.set.passed || 0) + 1; if (m.set.cast) (m.set.cast.through ||= new Set()).add(o.id); sim.say("pass", { at: [...o.p], to: e, r: o.radius }); break;
        }
        if (o.out === m && l[2] < o.radius) { const want = 1.1 - vn; if (want > 0) o.body.applyImpulse({ x: m.n[0] * want * o.mass * 0.25, y: m.n[1] * want * o.mass * 0.25, z: m.n[2] * want * o.mass * 0.25 }, true); } // half way out: helped clear of the wall
      }
      if (!!o.free !== free) { o.free = free; for (const c of o.cols) c.setCollisionGroups(free ? 0x0002fffe : 0x0002ffff); if (free) o.body.wakeUp(); }
    }
    for (const m of M) m.lit = max(0, m.lit - dt * 1.6);
  }
  wells(list) { const out = []; for (const w of list) for (const m of this.all) { const l = see(m, w.at), D = hypot(...l); if (l[2] < 0 || D > w.R * 0.7 || m.age < 0.3) continue; const e = m.to, q = carry(m, e, [l[0], l[1], l[2]]); out.push({ ...w, at: e.c.map((c, i) => c + q[i]), now: w.now * 0.8, R: w.R * 0.8, image: e }); } return out; } // a pull is felt through the door, from behind it
  heat(list) { const out = []; for (const h of list) for (const m of this.all) { const l = see(m, h.p); if (l[2] < -0.05 || l[2] > h.r + 0.35 || !this.hole(m, l[0], l[1], 1.2)) continue; const e = m.to, q = carry(m, e, [l[0], l[1], 0]); out.push({ ...h, p: e.c.map((c, i) => c + q[i] + e.n[i] * 0.15), of: null, seen: true }); } return out; }
}
function turnVia(a, b, q) { // the turn that takes mouth a's frame to mouth b's, applied to q
  const A = [a.u.map((k) => -k), a.v, a.n.map((k) => -k)], B = [b.u, b.v, b.n], m = [0, 1, 2].map((r) => [0, 1, 2].map((c) => B[0][r] * A[0][c] + B[1][r] * A[1][c] + B[2][r] * A[2][c])), t = m[0][0] + m[1][1] + m[2][2]; let x, y, z, w;
  if (t > 0) { const s = sqrt(t + 1) * 2; w = s / 4; x = (m[2][1] - m[1][2]) / s; y = (m[0][2] - m[2][0]) / s; z = (m[1][0] - m[0][1]) / s; } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; w = (m[2][1] - m[1][2]) / s; x = s / 4; y = (m[0][1] + m[1][0]) / s; z = (m[0][2] + m[2][0]) / s; } else if (m[1][1] > m[2][2]) { const s = sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; w = (m[0][2] - m[2][0]) / s; x = (m[0][1] + m[1][0]) / s; y = s / 4; z = (m[1][2] + m[2][1]) / s; } else { const s = sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; w = (m[1][0] - m[0][1]) / s; x = (m[0][2] + m[2][0]) / s; y = (m[1][2] + m[2][1]) / s; z = s / 4; }
  return { w: w * q.w - x * q.x - y * q.y - z * q.z, x: w * q.x + x * q.w + y * q.z - z * q.y, y: w * q.y - x * q.z + y * q.w + z * q.x, z: w * q.z + x * q.y - y * q.x + z * q.w };
}

