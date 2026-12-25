// glue.js: how load finds its way through a solid thing, and where it lets go.
//
// A thing is blocks joined face to face. Each joint can be pulled, slid, bent and twisted. Given the push on
// every block, this finds how far each one shifts and tilts so that everything balances, and from that what every
// joint is carrying. It's worked out in the thing's own frame, so every joint lies along x, y or z.
//
// Checked against sums done by hand in tests/run.js. Nothing here knows what the thing is.
const { abs, sqrt, max } = Math;
export const SLIDE = 0.42; // how stiff a joint is against sliding, next to being pulled

/**
 * n       number of blocks                 s      block size, metres
 * joints  [a, b, axis] with b on the + side; b = -1 is the ground. A ground joint can be on either side: [a, -1, axis, side]
 * F, M    push and twist on each block, three numbers each, in the thing's own frame
 * W       if it's a sudden blow: how much each block's own weight resists being moved in this moment
 * X       six numbers a block: where the last answer left off. Overwritten with the new one
 */
export function settle({ n, s, joints, F, M, W, X, most = 400, close = 2e-3 }) {
  const N = n * 6, R = new Float64Array(N), D = new Float64Array(N), Q = new Float64Array(N), Z = new Float64Array(N), P = new Float64Array(N), J = joints.length, h = s / 2, kn = s, kt = SLIDE * s, bend = (kn * s * s) / 12, twist = (kt * s * s) / 6;
  // the stiffness of each block on its own, to steer the search
  for (let j = 0; j < J; j++) { const [a, b, k] = joints[j]; for (const i of b < 0 ? [a] : [a, b]) for (let c = 0; c < 3; c++) { P[i * 6 + c] += c === k ? kn : kt; P[i * 6 + 3 + c] += c === k ? twist : bend + kt * h * h; } }
  if (W) for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { P[i * 6 + c] += W[i]; P[i * 6 + 3 + c] += (W[i] * s * s) / 6; }
  for (let i = 0; i < N; i++) P[i] = P[i] > 0 ? 1 / P[i] : 0;
  const ja = new Int32Array(J), jb = new Int32Array(J), jk = new Int32Array(J), je = new Float64Array(J); for (let j = 0; j < J; j++) { const g = joints[j]; ja[j] = g[0] * 6; jb[j] = g[1] * 6; jk[j] = g[2]; je[j] = g[1] < 0 && g[3] < 0 ? -h : h; }
  const press = (V, O) => {
    if (W) for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { O[i * 6 + c] = W[i] * V[i * 6 + c]; O[i * 6 + 3 + c] = ((W[i] * s * s) / 6) * V[i * 6 + 3 + c]; } else O.fill(0); for (let j = 0; j < J; j++) {
      const a = ja[j], b = jb[j], k = jk[j], u = k === 2 ? 0 : k + 1, v = k === 0 ? 2 : k - 1, e = je[j];
      // n x theta, for a lever along axis k: the face moves sideways when a block tilts
      let dk = -V[a + k], du = -(V[a + u] + e * V[a + 3 + v]), dv = -(V[a + v] - e * V[a + 3 + u]), tk = -V[a + 3 + k], tu = -V[a + 3 + u], tv = -V[a + 3 + v];
      if (b >= 0) { dk += V[b + k]; du += V[b + u] - e * V[b + 3 + v]; dv += V[b + v] + e * V[b + 3 + u]; tk += V[b + 3 + k]; tu += V[b + 3 + u]; tv += V[b + 3 + v]; }
      const fk = kn * dk, fu = kt * du, fv = kt * dv, mk = twist * tk, mu = bend * tu, mv = bend * tv;
      O[a + k] -= fk; O[a + u] -= fu; O[a + v] -= fv; O[a + 3 + k] -= mk; O[a + 3 + u] -= mu - e * fv; O[a + 3 + v] -= mv + e * fu;
      if (b >= 0) { O[b + k] += fk; O[b + u] += fu; O[b + v] += fv; O[b + 3 + k] += mk; O[b + 3 + u] += mu + e * fv; O[b + 3 + v] += mv - e * fu; }
    }
  };
  let size = 0; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const f = F[i * 3 + c], m = M ? M[i * 3 + c] : 0; R[i * 6 + c] = f; R[i * 6 + 3 + c] = m; size += f * f + (m * m) / (h * h); }
  if (size < 1e-6) { X.fill(0); return { tries: 0, left: 0 }; }
  press(X, Q); let rz = 0, rr = 0; for (let i = 0; i < N; i++) { R[i] -= Q[i]; Z[i] = P[i] * R[i]; D[i] = Z[i]; rz += R[i] * Z[i]; rr += R[i] * R[i]; }
  const goal = size * close * close; let tries = 0; while (rr > goal && tries < most) { press(D, Q); let dq = 0; for (let i = 0; i < N; i++) dq += D[i] * Q[i]; if (!(dq > 0)) break; const al = rz / dq; let r2 = 0, z2 = 0; for (let i = 0; i < N; i++) { X[i] += al * D[i]; R[i] -= al * Q[i]; Z[i] = P[i] * R[i]; r2 += R[i] * R[i]; z2 += R[i] * Z[i]; } const be = z2 / rz; rz = z2; rr = r2; for (let i = 0; i < N; i++) D[i] = Z[i] + be * D[i]; tries++; }
  return { tries, left: sqrt(rr / size) };
}
/** What one joint carries, as stresses in pascals: the worst pull on it, the worst squeeze, and the slide. */
export function carried(g, X, s, out) {
  const h = s / 2, A = s * s, kn = s, kt = SLIDE * s, a = g[0] * 6, b = g[1] * 6, k = g[2], u = (k + 1) % 3, v = (k + 2) % 3, e = g[1] < 0 && g[3] < 0 ? -h : h, side = e < 0 ? -1 : 1;
  let dk = -X[a + k], du = -(X[a + u] + e * X[a + 3 + v]), dv = -(X[a + v] - e * X[a + 3 + u]), tk = -X[a + 3 + k], tu = -X[a + 3 + u], tv = -X[a + 3 + v];
  if (g[1] >= 0) { dk += X[b + k]; du += X[b + u] - e * X[b + 3 + v]; dv += X[b + v] + e * X[b + 3 + u]; tk += X[b + 3 + k]; tu += X[b + 3 + u]; tv += X[b + 3 + v]; }
  const push = (side * kn * dk) / A, edge = ((abs(tu) + abs(tv)) * ((kn * s * s) / 12)) / ((s * s * s) / 6), turn = (abs(tk) * ((kt * s * s) / 6)) / (0.208 * s * s * s);
  out.pull = push + edge; out.squeeze = edge - push; out.slide = (kt * sqrt(du * du + dv * dv)) / A + turn; out.press = max(0, -push); return out;
}
/** How close a joint is to letting go. 1 or more, and it does. Pressing a joint together helps it resist sliding. */
export const near = (c, m, hold) => max(c.pull / (m.pull * hold), c.squeeze / (m.squeeze * hold), c.slide / (m.slide * hold + 0.6 * c.press));
