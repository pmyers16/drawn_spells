// ink.js — a drawn line as a ribbon with a little of the hand in it: it swells where the pen slowed.
import * as THREE from "three"; const { hypot, max, min } = Math;
export function inkGeometry(strokes, w = 0.013, lift = () => 0) {
  const P = [], I = [], X = []; let n = 0, L = 0, a = 0; for (const s of strokes) for (let i = 1; i < s.length; i++) L += hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y);
  for (const s of strokes) s.forEach((q, i) => { const p = s[max(0, i - 1)], r = s[min(s.length - 1, i + 1)], dx = r.x - p.x, dy = r.y - p.y, l = hypot(dx, dy) || 1, dt = (r.t || 0) - (p.t || 0), slow = dt > 0 ? min(1.5, max(0.72, 0.62 + 0.34 / (0.3 + (l / dt) * 420))) : 1, tip = min(1, 0.45 + i * 0.12, 0.45 + (s.length - 1 - i) * 0.12), W = w * slow * tip * (0.7 + 0.6 * (q.p || 0.5)); if (i) a += hypot(q.x - p.x, q.y - p.y); for (const k of [-1, 1]) { const x = q.x - (dy / l) * k * W, y = q.y + (dx / l) * k * W; P.push(x, y, lift(x) + 0.002); I.push(k, 0, a / (L || 1)); n++; } if (i) X.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("aI", new THREE.Float32BufferAttribute(I, 3)); g.setIndex(X); return g;
}
