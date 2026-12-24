// things.js: some recipes to play with. This is data. The engine never reads this file, and nothing in the engine
// knows any of these names.
const S = (of, box, from) => ({ of, box, from }), no = (box, from) => ({ of: null, box, from });
const mirror = (list) => list.flatMap((p) => [p, { ...p, from: [-p.from[0], p.from[1], p.from[2]] }]);
export const wall = (at = [0, 0, 0], of = "brick", size = [9, 4, 1]) => ({ name: "wall", at, rooted: true, block: 0.5, made: [S(of, size, [0, 0, 0])], seams: [{ of: "mortar", brick: [2, 1, 2] }] });
export const pillar = (at = [0, 0, 0], of = "stone", tall = 6) => ({ name: "pillar", at, rooted: true, block: 0.5, made: [S(of, [1.5, 0.5, 1.5], [0, 0, 0]), S(of, [1, tall, 1], [0, 0, 0]), S(of, [1.5, 0.5, 1.5], [0, tall - 0.5, 0])] });
export const arch = (at = [0, 0, 0], of = "stone") => ({ name: "arch", at, rooted: true, block: 0.5, made: [S(of, [7, 5, 1], [0, 0, 0]), no([3, 3, 1], [0, 0, 0]), no([2, 0.5, 1], [0, 3, 0])] });
export const tower = (at = [0, 0, 0], of = "brick") => ({ name: "tower", at, rooted: true, block: 0.5, made: [S(of, [3, 7, 3], [0, 0, 0]), no([2, 6.5, 2], [0, 0, 0]), no([1, 2, 1], [0, 0, 1])], seams: [{ of: "mortar", brick: [2, 1, 2] }] });
export const slab = (at = [0, 0, 0], of = "ice") => ({ name: "table", at, rooted: true, block: 0.5, made: [S("stone", [0.5, 2, 1.5], [-2.25, 0, 0]), S("stone", [0.5, 2, 1.5], [2.25, 0, 0]), S(of, [5, 0.5, 2], [0, 2, 0])] });
export const boulder = (at, moving, of = "stone", size = 1.2) => ({ name: "boulder", at, moving, rough: 1, block: Math.max(0.3, size / 3), made: [{ of, ball: size / 2, from: [0, -size / 2, 0] }] });
/** a figure of stone. Its joints are packed with clay, so they're where it comes apart. Nobody wrote that down as a rule */
export const golem = (at = [0, 0, 0], of = "stone", turn = 0) => ({ name: "golem", at, turn, block: 0.4, made: [
  ...mirror([S(of, [0.8, 0.4, 1.2], [0.8, 0, 0]), S(of, [0.8, 1.2, 0.8], [0.8, 0.4, 0]), S(of, [0.8, 1.6, 0.8], [1.6, 1.6, 0]), S(of, [0.8, 0.8, 0.8], [1.6, 1.2, 0])]),
  S(of, [2.4, 0.4, 0.8], [0, 1.6, 0]), S(of, [2.4, 1.2, 1.2], [0, 2, 0]), S(of, [0.8, 0.8, 0.8], [0, 3.2, 0])],
  seams: [{ of: "clay", within: [[-2, 1.6, -1], [2, 1.6, 1]] }, { of: "clay", within: [[1.2, 1.2, -1], [1.2, 3.4, 1]] }, { of: "clay", within: [[-1.2, 1.2, -1], [-1.2, 3.4, 1]] }, { of: "clay", within: [[-1, 3.2, -1], [1, 3.2, 1]] }] });
