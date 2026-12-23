// flight.js — matter that has left the ground: water, and clods of loosened land.
//
// Each parcel carries a fixed volume, so what goes up is exactly what comes down. Parcels feel each
// other through a grid of two-metre boxes: crowded boxes push, half-empty ones pull together, and
// neighbours drag each other along. That's what makes a rising lake come up in ropes and gather in the
// sky, and not as a cloud of dots.
import { lawAt, ordinary, clamp } from "./law.js"; import { N, HALF } from "./land.js";
const { floor, min, max, abs, sqrt, exp } = Math, hypot = (a, b, c = 0) => sqrt(a * a + b * b + c * c); // Math.hypot is far slower
export const WATER = 0, EARTH = 1, VOL = 0.8, MOST = 24000;
const S = 2, NX = N / S, NY = 60, NZ = N / S, Y0 = -14, FULL = (S * S * S) / VOL; // parcels to a full box
export class Flight {
  constructor(world) {
    this.world = world; this.n = 0; for (const k of ["x", "y", "z", "ox", "oy", "oz", "vx", "vy", "vz"]) this[k] = new Float32Array(MOST); this.kind = new Uint8Array(MOST); this.held = new Uint8Array(MOST); this.by = new Uint16Array(MOST); this.age = new Float32Array(MOST);
    const g = NX * NY * NZ; this.m = new Float32Array(g); this.mx = new Float32Array(g); this.my = new Float32Array(g); this.mz = new Float32Array(g); this.P = new Float32Array(g); this.ax = new Float32Array(g); this.ay = new Float32Array(g); this.az = new Float32Array(g); this.used = new Int32Array(g); this.nu = 0; this.o = ordinary(); this.up = 0;
  }
  add(kind, x, y, z, vx, vy, vz, by = 0) { if (this.n >= MOST) return false; const i = this.n++; this.x[i] = this.ox[i] = x; this.y[i] = this.oy[i] = y; this.z[i] = this.oz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.kind[i] = kind; this.held[i] = 0; this.by[i] = by; this.age[i] = 0; return true; }
  drop(i) { const j = --this.n; if (i === j) return; for (const k of ["x", "y", "z", "ox", "oy", "oz", "vx", "vy", "vz", "kind", "held", "by", "age"]) this[k][i] = this[k][j]; }
  volume(kind) { let v = 0; for (let i = 0; i < this.n; i++) if (this.kind[i] === kind) v += VOL; return v; }
  swallowed(i, holes) { for (const p of holes) { const h = p.hole, dx = this.x[i] - h.x, dy = this.y[i] - h.y, dz = this.z[i] - h.z; if (dx * dx + dy * dy + dz * dz < h.R * h.R * 1.1) { h.store[this.kind[i]]++; return true; } } return false; }
  step(dt) {
    const { x, y, z, vx, vy, vz, m, mx, my, mz, P, ax, ay, az, used, kind, held, world } = this, { land, patches } = world, o = this.o; for (let i = 0; i < this.nu; i++) { const c = used[i]; m[c] = mx[c] = my[c] = mz[c] = P[c] = ax[c] = ay[c] = az[c] = 0; } this.nu = 0; if (!this.n) return; const on = patches.filter((p) => p.w > 0.002), n0 = this.n;
    // onto the grid, which is set down somewhere slightly different each step so its squares never show
    const q = (this.turn = (this.turn || 0) + 1), JX = ((q * 0.754877) % 1) * S, JY = ((q * 0.569840) % 1) * S, JZ = ((q * 0.819173) % 1) * S;
    for (let i = 0; i < n0; i++) {
      const u = clamp((x[i] + HALF + JX) / S - 0.5, 0, NX - 1.01), v = clamp((y[i] - Y0 + JY) / S - 0.5, 0, NY - 1.01), w = clamp((z[i] + HALF + JZ) / S - 0.5, 0, NZ - 1.01), a = floor(u), b = floor(v), c = floor(w), fu = u - a, fv = v - b, fw = w - c;
      for (let q = 0; q < 8; q++) { const g = a + (q & 1) + NX * (b + ((q >> 1) & 1) + NY * (c + (q >> 2))), k = (q & 1 ? fu : 1 - fu) * ((q >> 1) & 1 ? fv : 1 - fv) * (q >> 2 ? fw : 1 - fw); if (m[g] === 0) { used[this.nu++] = g; m[g] = 1e-7; } m[g] += k; mx[g] += k * vx[i]; my[g] += k * vy[i]; mz[g] += k * vz[i]; }
    }
    // crowded boxes push outward, half-empty ones pull together. Worked out as pressure, box against box, so whatever one gains another loses and no clump can hold itself up.
    const nu = this.nu, DX = 1, DY = NX, DZ = NX * NY, G = NX * NY * NZ; for (let i = 0; i < nu; i++) { const g = used[i], r = m[g] / FULL; P[g] = r > 1 ? 35 * (r * r - 1) - 5.5 : -5.5 * r * r; } for (let i = 0; i < nu; i++) { const g = used[i]; if (g < DZ || g >= G - DZ) continue; const k = -1 / (2 * S * max(0.12, m[g] / FULL)); ax[g] = clamp((P[g + DX] - P[g - DX]) * k, -60, 60); ay[g] = clamp((P[g + DY] - P[g - DY]) * k, -60, 60); az[g] = clamp((P[g + DZ] - P[g - DZ]) * k, -60, 60); }
    const holes = patches.filter((p) => p.hole && !p.hole.gives && !p.ending && p.hole.R > 0.3); let up = 0;
    for (let i = this.n - 1; i >= 0; i--) {
      this.ox[i] = x[i]; this.oy[i] = y[i]; this.oz[i] = z[i]; this.age[i] += dt; lawAt(on, x[i], y[i], z[i], o); const wet = kind[i] === WATER; up++;
      // loosened land sets where it is when the law that loosened it ends
      if (!wet) { if (this.by[i] && !world.loosens(this.by[i])) { held[i] = 1; this.by[i] = 0; } if (held[i] && 1 + o.firm < 0.3) { held[i] = 0; this.by[i] = world.looseBy(x[i], y[i], z[i]); } }
      if (held[i]) { vx[i] = vy[i] = vz[i] = 0; continue; }
      const u = clamp((x[i] + HALF + JX) / S - 0.5, 0, NX - 1.01), v = clamp((y[i] - Y0 + JY) / S - 0.5, 0, NY - 1.01), w = clamp((z[i] + HALF + JZ) / S - 0.5, 0, NZ - 1.01), a = floor(u), b = floor(v), c = floor(w), fu = u - a, fv = v - b, fw = w - c; let gx = 0, gy = 0, gz = 0, ux = 0, uy = 0, uz = 0, M = 0;
      for (let q = 0; q < 8; q++) { const g = a + (q & 1) + NX * (b + ((q >> 1) & 1) + NY * (c + (q >> 2))), k = (q & 1 ? fu : 1 - fu) * ((q >> 1) & 1 ? fv : 1 - fv) * (q >> 2 ? fw : 1 - fw); gx += k * ax[g]; gy += k * ay[g]; gz += k * az[g]; M += k * m[g]; ux += k * mx[g]; uy += k * my[g]; uz += k * mz[g]; }
      const mix = wet ? 0.14 : 0.05; vx[i] += (9.81 * o.x + gx) * dt; vy[i] += (9.81 * o.y + gy) * dt; vz[i] += (9.81 * o.z + gz) * dt; if (M > 1e-4) { vx[i] += (ux / M - vx[i]) * mix; vy[i] += (uy / M - vy[i]) * mix; vz[i] += (uz / M - vz[i]) * mix; }
      const sp = hypot(vx[i], vy[i], vz[i]), pull = hypot(o.x, o.y, o.z), drag = max(0, 1 - dt * (0.018 * sp + (o.any && pull < 0.6 ? 2.2 * (1 - pull / 0.6) : 0) + 0.3 * o.ds)); vx[i] *= drag; vy[i] *= drag; vz[i] *= drag;
      x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
      if (abs(x[i]) > HALF - 2) { x[i] = clamp(x[i], -HALF + 2, HALF - 2); vx[i] *= -0.3; } if (abs(z[i]) > HALF - 2) { z[i] = clamp(z[i], -HALF + 2, HALF - 2); vz[i] *= -0.3; } if (y[i] > Y0 + NY * S - 3) { y[i] = Y0 + NY * S - 3; vy[i] = 0; }
      if (holes.length && this.swallowed(i, holes)) { this.drop(i); continue; }
      // back to the ground: its volume joins the land or the water there
      const c2 = land.cell(x[i], z[i]), ground = land.rock[c2] + land.soil[c2] + land.water[c2]; if (y[i] < ground) {
        if (land.k[c2] < 0) { y[i] = ground; vy[i] = max(0, vy[i]); if (!wet && land.loose[c2] < 0.5) vy[i] = 0; continue; }
        const e = [c2, c2 - 1, c2 + 1, c2 - N, c2 + N]; for (let q = 0; q < 5; q++) { const j = clamp(e[q], 0, N * N - 1), k = q ? 0.15 : 0.4; if (wet) land.water[j] += VOL * k; else land.rock[j] += VOL * k; } if (wet) { land.rough = 3; land.fx[c2] += vx[i] * VOL * 0.25; land.fz[c2] += vz[i] * VOL * 0.25; } world.landed(kind[i], x[i], ground, z[i], sp); this.drop(i);
      }
    }
    this.up = up;
  }
}
void abs; void sqrt; void min;
