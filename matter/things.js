// things.js: some recipes to play with. This is data. The engine never reads this file, and nothing in the engine
// knows any of these names.
const S = (of, box, from) => ({ of, box, from }), no = (box, from) => ({ of: null, box, from });
const mirror = (list) => list.flatMap((p) => [p, { ...p, from: [-p.from[0], p.from[1], p.from[2]] }]);
export const wall = (at = [0, 0, 0], of = "brick", size = [9, 4, 1]) => ({ name: "wall", at, rooted: true, block: 0.5, made: [S(of, size, [0, 0, 0])], seams: [{ of: "mortar", brick: [2, 1, 2] }] });
export const pillar = (at = [0, 0, 0], of = "stone", tall = 6) => ({ name: "pillar", at, rooted: true, block: 0.5, made: [S(of, [1.5, 0.5, 1.5], [0, 0, 0]), S(of, [1, tall, 1], [0, 0, 0]), S(of, [1.5, 0.5, 1.5], [0, tall - 0.5, 0])] });
export const arch = (at = [0, 0, 0], of = "stone") => ({ name: "arch", at, rooted: true, block: 0.5, made: [S(of, [7, 5, 1], [0, 0, 0]), no([3, 3, 1], [0, 0, 0]), no([2, 0.5, 1], [0, 3, 0])] });
export const tower = (at = [0, 0, 0], of = "brick") => ({ name: "tower", at, rooted: true, block: 0.5, made: [S(of, [3, 7, 3], [0, 0, 0]), no([2, 6.5, 2], [0, 0, 0]), no([1, 1.5, 1], [0, 0, 1])], seams: [{ of: "mortar", brick: [2, 1, 2] }] });
export const slab = (at = [0, 0, 0], of = "ice") => ({ name: "table", at, rooted: true, block: 0.5, made: [S("stone", [1, 2, 1.5], [-2, 0, 0]), S("stone", [1, 2, 1.5], [2, 0, 0]), S(of, [5, 1, 2], [0, 2, 0])] });
/** rock comes apart in lumps, ice and glass in splinters, so those are built from smaller pieces */
export const boulder = (at, moving, of = "stone", size = 1.2) => ({ name: "boulder", at, moving, rough: 1, block: ["ice", "glass"].includes(of) ? Math.max(0.15, size / 5) : Math.max(0.3, size / 3), made: [{ of, ball: size / 2, from: [0, -size / 2, 0] }] });
/** a figure of stone. Its joints are packed with clay, so they're where it comes apart. Nobody wrote that down as a rule */
export const golem = (at = [0, 0, 0], of = "stone", turn = 0) => ({ name: "golem", at, turn, block: 0.4, rough: 0.3, heart: [0, 2.8, 0.2], made: [
  ...mirror([S(of, [0.8, 0.8, 1.2], [0.8, 0, 0.2]), S(of, [0.8, 0.8, 1.2], [0.8, 0.8, 0.2]), S(of, [0.8, 1.2, 0.8], [2, 0.8, 0]), S(of, [0.8, 1.6, 1.2], [2, 2, 0])]),
  S(of, [2.4, 0.4, 1.2], [0, 1.6, 0.2]), S(of, [3.2, 1.6, 1.2], [0, 2, 0.2]), S(of, [0.8, 0.8, 0.8], [0, 3.6, 0.2])].map((p) => ({ ...p, alive: true })),
  seams: [{ of: "clay", within: [[-2, 1.6, -1], [2, 1.6, 1]] }, { of: "clay", within: [[1.6, 0, -1], [1.6, 4, 1]] }, { of: "clay", within: [[-1.6, 0, -1], [-1.6, 4, 1]] }, { of: "clay", within: [[-1, 3.6, -1], [1, 3.6, 1]] }, { of: "clay", within: [[1.6, 2, -1], [3, 2, 1]] }, { of: "clay", within: [[-3, 2, -1], [-1.6, 2, 1]] }] });
const liquid = (box, from, of = "water") => ({ of, box, from });
/** a tank, open at the top, with a liquid in it */
export const tank = (at = [0, 0, 0], of = "glass", [w, h, d] = [7, 3, 4], deep = 2.2, of2 = "water") => ({ name: "tank", at, rooted: true, block: 0.5, made: [S(of, [w + 1, h, d + 1], [0, 0, 0]), no([w, h, d], [0, 0, 0]), liquid([w, deep, d], [0, 0, 0], of2)] });
/** three iron sides. Stand a dam in front of it, and it holds back a lot of water */
export const basin = (at = [0, 0, 0], [w, h, d] = [7, 3, 5], deep = 2.5, of = "water", warm) => ({ name: "basin", at, rooted: true, block: 0.5, made: [{ ...S("iron", [w + 1, h, d + 0.5], [0, 0, -0.25]), warm }, no([w, h, d], [0, 0, 0]), liquid([w, deep, d], [0, 0, 0], of)] });
export const dam = (at = [0, 0, 0], of = "wood", size = [8, 3, 0.5]) => ({ name: "dam", at, rooted: true, block: 0.5, made: [S(of, size, [0, 0, 0])] });
export const crate = (at, of = "wood", size = [1, 1, 1], turn = 0) => ({ name: "crate", at, turn, block: 0.5, made: [S(of, size, [0, 0, 0])] });
/** a small timber house: posts, walls, a flat roof. wet: 1 soaks it */
export const house = (at = [0, 0, 0], wet = 0, of = "wood") => ({ name: "house", at, rooted: true, block: 0.5, made: [S(of, [5, 3, 4], [0, 0, 0]), no([4, 3, 3], [0, 0, 0]), S(of, [6, 0.5, 5], [0, 3, 0]), no([1, 2, 1], [0, 0, 2]), no([1, 1, 5], [-1.5, 1, 0]), no([1, 1, 5], [1.5, 1, 0])].map((p) => (p.of ? { ...p, wet } : p)) });
export const stack = (at = [0, 0, 0], wet = 0, size = [1.5, 2, 1.5]) => ({ name: "timber", at, rooted: true, block: 0.5, made: [{ of: "wood", box: size, from: [0, 0, 0], wet }] });
/** a shallow pool with a low stone rim */
export const pool = (at = [0, 0, 0], [w, d] = [8, 5], deep = 0.65) => ({ name: "pool", at, rooted: true, block: 0.5, made: [S("stone", [w + 1, 1, d + 1], [0, 0, 0]), no([w, 1, d], [0, 0, 0]), liquid([w, deep, d], [0, 0, 0])] });
export const rod = (at = [0, 0, 0], tall = 6, of = "iron") => ({ name: "rod", at, rooted: true, block: 0.5, made: [S(of, [0.5, tall, 0.5], [0, 0, 0])] });
