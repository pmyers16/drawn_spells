// water.js — shallow water on the floor: a height and a velocity for every cell.
// Velocities are carried along with the flow, water moves between cells by its velocity, and
// slopes push it downhill. It fills from whatever falls into it.
export class Water {
  constructor(size = 16, n = 96) { this.n = n; this.L = size; this.dx = size / n; this.h = new Float32Array(n * n); this.u = new Float32Array((n + 1) * n); this.w = new Float32Array(n * (n + 1)); this.u2 = new Float32Array(this.u); this.w2 = new Float32Array(this.w); this.solid = new Uint8Array(n * n); this.foam = new Float32Array(n * n); this.foam2 = new Float32Array(n * n); this.open = new Float32Array(n * n); this.volume = 0; this.pull = null; }
  cell(v) { return Math.floor((v + this.L / 2) / this.dx); }
  // height and velocity at a point, blended between cells
  at(x, z, out) {
    const n = this.n, a = (x + this.L / 2) / this.dx - 0.5, b = (z + this.L / 2) / this.dx - 0.5, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) { out.h = out.u = out.w = 0; return out; }
    const f = a - i, g = b - j, k = j * n + i, H = this.h; out.h = (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + n] * (1 - f) + H[k + n + 1] * f) * g;
    const c = Math.round(a), d = Math.round(b); out.u = 0.5 * (this.u[d * (n + 1) + c] + this.u[d * (n + 1) + c + 1]); out.w = 0.5 * (this.w[d * n + c] + this.w[(d + 1) * n + c]); return out;
  }
  // a drop landing: its volume and its motion join the water already there
  drop(x, z, vol, vx, vz) { const n = this.n, i = this.cell(x), j = this.cell(z); if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1) return; let k = j * n + i; if (this.solid[k]) return; const d = vol / (this.dx * this.dx), h = this.h[k], f = d / (h + d + 1e-6); this.h[k] = h + d; for (const o of [0, 1]) { const a = j * (n + 1) + i + o, b = (j + o) * n + i; this.u[a] += (vx - this.u[a]) * f; this.w[b] += (vz - this.w[b]) * f; } this.foam[k] = Math.min(1, this.foam[k] + 0.25); }
  add(x, z, r, vol, vx, vz) { const n = this.n, k = Math.ceil(r / this.dx), ci = this.cell(x), cj = this.cell(z); let W = 0; const c = []; for (let j = cj - k; j <= cj + k; j++) for (let i = ci - k; i <= ci + k; i++) if (i > 0 && j > 0 && i < n - 1 && j < n - 1 && !this.solid[j * n + i]) { const d = Math.hypot(i - ci, j - cj) * this.dx; if (d <= r) { c.push(j * n + i); W++; } } for (const q of c) { this.h[q] = Math.max(0, this.h[q] + vol / W / (this.dx * this.dx)); const i = q % n, j = (q / n) | 0; if (vx || vz) { this.u[j * (n + 1) + i] = this.u[j * (n + 1) + i + 1] = vx; this.w[j * n + i] = this.w[(j + 1) * n + i] = vz; } } }
  // something moving through the water drags it along
  drag(x, z, vx, vz, k) { const i = this.cell(x), j = this.cell(z), n = this.n; if (i < 1 || j < 1 || i >= n - 1 || j >= n - 1 || this.h[j * n + i] < 0.02) return; for (const o of [0, 1]) { const a = j * (n + 1) + i + o, b = (j + o) * n + i; this.u[a] += (vx - this.u[a]) * k; this.w[b] += (vz - this.w[b]) * k; } this.foam[j * n + i] = Math.min(1, this.foam[j * n + i] + k * 0.6); }
  sampleU(x, y) { const m = this.n + 1, n = this.n; x = Math.max(0, Math.min(m - 1.001, x)); y = Math.max(0, Math.min(n - 1.001, y)); const i = x | 0, j = y | 0, f = x - i, g = y - j, k = j * m + i, U = this.u; return (U[k] * (1 - f) + U[k + 1] * f) * (1 - g) + (U[k + m] * (1 - f) + U[k + m + 1] * f) * g; }
  sampleW(x, y) { const n = this.n; x = Math.max(0, Math.min(n - 1.001, x)); y = Math.max(0, Math.min(n - 0.001, y)); const i = x | 0, j = y | 0, f = x - i, g = y - j, k = j * n + i, U = this.w; return (U[k] * (1 - f) + U[k + 1] * f) * (1 - g) + (U[k + n] * (1 - f) + U[k + n + 1] * f) * g; }
  step(dt) {
    const { n, dx, h, u, w, solid } = this, m = n + 1, c = dt / dx, g = 9.81;
    let sum = 0; for (let i = 0; i < h.length; i++) sum += h[i]; this.volume = sum * dx * dx; if (sum < 1e-3) { if (sum) { h.fill(0); u.fill(0); w.fill(0); } this.calm = true; return; } this.calm = false;
    // carry the velocity along with the flow
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const k = j * m + i, U = u[k]; const l = i ? h[j * n + i - 1] : 0, r = i < n ? h[j * n + i] : 0; if (l + r < 1e-4) { this.u2[k] = 0; continue; } const W = this.sampleW(i - 0.5, j + 0.5); this.u2[k] = this.sampleU(i - U * c, j - W * c); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i, W = w[k]; const l = j ? h[k - n] : 0, r = j < n ? h[k] : 0; if (l + r < 1e-4) { this.w2[k] = 0; continue; } const U = this.sampleU(i + 0.5, j - 0.5); this.w2[k] = this.sampleW(i - U * c, j - W * c); } u.set(this.u2); w.set(this.w2);
    // slopes push, the floor rubs, a gravity well draws
    const lim = 0.45 / c, P = this.pull;
    for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const k = j * m + i; if (i === 0 || i === n || solid[j * n + i - 1] || solid[j * n + i]) { u[k] = 0; continue; } const l = h[j * n + i - 1], r = h[j * n + i], d = 0.5 * (l + r); if (d < 1e-4) { u[k] = 0; continue; } let v = u[k] + (g * dt / dx) * (l - r); if (P) { const x = i * dx - this.L / 2 - P.x, z = (j + 0.5) * dx - this.L / 2 - P.z, q = x * x + z * z + P.y * P.y; if (q < P.R * P.R) v -= dt * Math.min(P.max, P.K / (q + 0.35)) * x / Math.sqrt(q); } v /= 1 + 0.012 * dt * Math.abs(v) / (d + 0.01) + 0.25 * dt; u[k] = Math.max(-lim, Math.min(lim, v)); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = j * n + i; if (j === 0 || j === n || solid[k - n] || solid[k]) { w[k] = 0; continue; } const l = h[k - n], r = h[k], d = 0.5 * (l + r); if (d < 1e-4) { w[k] = 0; continue; } let v = w[k] + (g * dt / dx) * (l - r); if (P) { const x = (i + 0.5) * dx - this.L / 2 - P.x, z = j * dx - this.L / 2 - P.z, q = x * x + z * z + P.y * P.y; if (q < P.R * P.R) v -= dt * Math.min(P.max, P.K / (q + 0.35)) * z / Math.sqrt(q); } v /= 1 + 0.012 * dt * Math.abs(v) / (d + 0.01) + 0.25 * dt; w[k] = Math.max(-lim, Math.min(lim, v)); }
    // water leaves a cell only if it's there to leave
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = j * m + i; const o = c * (Math.max(0, -u[a]) + Math.max(0, u[a + 1]) + Math.max(0, -w[k]) + Math.max(0, w[k + n])); this.open[k] = o > 1 ? 1 / o : 1; }
    const H = this.foam2; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = j * m + i, L = i ? k - 1 : k, R = i < n - 1 ? k + 1 : k, T = j ? k - n : k, B = j < n - 1 ? k + n : k, up = (v, p, q) => (v > 0 ? v * h[p] * this.open[p] : v * h[q] * this.open[q]); H[k] = Math.max(0, h[k] + c * (up(u[a], L, k) - up(u[a + 1], k, R) + up(w[k], T, k) - up(w[k + n], k, B))); }
    this.foam2 = this.h; this.h = H; const nh = this.h, f = this.foam; // foam lives where the water is steep or tearing
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const k = j * n + i, a = j * m + i, s = Math.abs(nh[k + 1] - nh[k - 1]) + Math.abs(nh[k + n] - nh[k - n]), con = Math.max(0, -(u[a + 1] - u[a] + w[k + n] - w[k])), sp = Math.hypot(u[a], w[k]); f[k] = Math.max(f[k] * (1 - 1.5 * dt), Math.min(1, nh[k] > 0.01 ? Math.max(0, s - 0.22) * 1.3 + con * 0.07 + Math.max(0, sp - 5) * 0.03 : 0)); }
    // the gutter round the walls and the cracks between the flags take it away
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, e = Math.min(i, j, n - 1 - i, n - 1 - j) * dx; nh[k] = Math.max(0, nh[k] * (1 - dt * (e < 0.7 ? 2.2 : 0.05)) - dt * 0.006); }
  }
}
