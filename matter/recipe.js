// recipe.js: everything in the world starts as one of these. A recipe is plain data: it can be saved, sent, or
// written by a hand, a builder, a sigil or, one day, words. There's no other way to make a thing.
//
//   { name: "arch", at: [0, 0, 0], turn: 0, block: 0.5, rooted: true,
//     made: [ { of: "stone", box: [1, 3, 1], from: [-2, 0, 0] },     size and place in metres; `from` is the middle of its base
//             { of: "stone", ball: 0.8, from: [0, 2, 0] },
//             { of: null,    box: [1, 1, 1], from: [0, 0, 0] } ],     nothing: cuts a hole
//     seams: [ { of: "mortar", brick: [2, 1, 1] },                   weaker joints: between bricks, counted in blocks
//              { of: "clay",   within: [[-1, 2, -1], [1, 2.5, 1]] } ],  or anywhere inside a box
//     rough: 0,                                                       0 is cut stone, 1 is a natural rock
//     a part can also start warm: 400 (degrees), wet: 1 (soaked) or alive: true, and heart: [x, y, z] says where its life sits
//     moving: [0, 0, 0], spinning: [0, 0, 0], laws: { hold: 0.5 } }
//
// This file turns one into blocks, joints and corners. It knows no thing by name.
const { round, floor, sqrt, min, max } = Math, key = (i, j, k) => `${i},${j},${k}`;
export const dice = (i, j, k, s = 0) => { let h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 461845907); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }; // the same numbers always give the same answer

export function build(recipe) {
  const s = recipe.block || 0.5, cells = new Map(), rough = recipe.rough || 0;
  for (const p of recipe.made) {
    const [x, y, z] = p.from || [0, 0, 0], put = (i, j, k) => (p.of ? cells.set(key(i, j, k), { g: [i, j, k], of: p.of, from: p }) : cells.delete(key(i, j, k)));
    if (p.box) { const [w, h, d] = p.box.map((v) => max(1, round(v / s))), i0 = round(x / s - w / 2), j0 = round(y / s), k0 = round(z / s - d / 2); for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) put(i0 + i, j0 + j, k0 + k); }
    if (p.ball) { const r = p.ball / s, n = Math.ceil(r); for (let j = -n; j < n; j++) for (let k = -n; k < n; k++) for (let i = -n; i < n; i++) if (sqrt((i + 0.5) ** 2 + (j + 0.5) ** 2 + (k + 0.5) ** 2) < r + 0.12) put(i + round(x / s), j + round((y + p.ball) / s), k + round(z / s)); }
  }
  const list = [...cells.values()].sort((a, b) => a.g[1] - b.g[1] || a.g[2] - b.g[2] || a.g[0] - b.g[0]), at = new Map(list.map((c, i) => [key(...c.g), i])), has = (i, j, k) => at.has(key(i, j, k));
  const base = list[0].g[1]; // corners are shared by the blocks that meet there and pushed about a little, so a whole thing has no gaps and a broken one has no cubes
  const corners = new Map(), corner = (i, j, k) => {
    const id = key(i, j, k); let c = corners.get(id); if (c) return c; c = [i * s, j * s, k * s]; const g = [i, j, k];
    for (let a = 0; a < 3; a++) { let lo = 0, hi = 0; for (let q = 0; q < 8; q++) { const d = [q & 1, (q >> 1) & 1, q >> 2]; if (has(i - 1 + d[0], j - 1 + d[1], k - 1 + d[2])) d[a] ? hi++ : lo++; } const edge = lo === 0 || hi === 0 || lo !== hi; c[a] += (dice(...g, a + 11) - 0.5) * s * 0.46 * (edge ? 0.10 + 0.55 * rough : 1); }
    const ball = recipe.made.find((p) => p.ball && p.of); if (ball && rough) { const m = [ball.from?.[0] || 0, (ball.from?.[1] || 0) + ball.ball, ball.from?.[2] || 0], d = [0, 1, 2].map((a) => c[a] - m[a]), l = Math.hypot(...d), r = ball.ball * (0.94 + 0.12 * dice(...g, 31)); if (l > r * 0.93 && l < ball.ball + s * 1.8 && recipe.made.length === 1) for (let a = 0; a < 3; a++) c[a] = m[a] + (d[a] * r) / l; }
    if (j === base && rough < 1) c[1] = j * s; // the foot is cut flat, so it stands
    corners.set(id, c); return c;
  };
  const blocks = list.map(({ g: [i, j, k], of, from }) => { const c = []; for (let q = 0; q < 8; q++) c.push(corner(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))); return { g: [i, j, k], of, from, l: [(i + 0.5) * s, (j + 0.5) * s, (k + 0.5) * s], corners: c }; });
  const seam = (a, b, axis) => {
    for (const m of recipe.seams || []) {
      if (m.brick) { const [bw, bh, bd] = m.brick, row = floor(a.g[1] / bh), of = (q) => { const r = floor(q.g[1] / bh), shift = r % 2 ? floor(bw / 2) : 0; return `${floor((q.g[0] + shift) / bw)},${r},${floor(q.g[2] / bd)}`; }; void row; if (of(a) !== of(b)) return m.of; }
      if (m.within) { const p = a.l.map((v, i) => v + (i === axis ? s / 2 : 0)); if (p.every((v, i) => v >= m.within[0][i] - 1e-6 && v <= m.within[1][i] + 1e-6)) return m.of; }
    } return null;
  };
  const joints = []; blocks.forEach((b, i) => { for (let a = 0; a < 3; a++) { const n = at.get(key(b.g[0] + (a === 0), b.g[1] + (a === 1), b.g[2] + (a === 2))); if (n !== undefined) joints.push({ a: i, b: n, k: a, of: seam(b, blocks[n], a) }); } if (recipe.rooted && b.g[1] === 0) joints.push({ a: i, b: -1, k: 1, e: -1, of: null }); });
  return { s, blocks, joints };
}
void min;
