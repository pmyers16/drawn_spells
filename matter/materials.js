// materials.js: what things are made of. A material is a row of numbers and nothing else.
// The engine never asks what a material is called. A new one is a new row here.
//
//   heavy    kilograms in a cubic metre
//   pull     how hard it can be pulled apart, in pascals (newtons on a square metre)
//   slide    how hard it can be sheared before it slides apart
//   squeeze  how hard it can be crushed
//   stiff    how fast a blow spreads through it, in pascals. Low, and only what's near feels it. Far softer than
//            the real thing, on purpose: walls that are punched through are more fun than walls that all go at once
//   tough    energy spent opening a square metre of crack, in joules
//   split    how much a sudden squeeze splits it sideways. High is brittle: ice bursts, iron doesn't
//   grip     friction; bounce: how much of a hit it gives back
//   pours    it's a liquid, so none of the numbers about holding together mean anything. syrup: how thick it is
//   clear    you can see through it. Only the drawing reads this
//   look     colour outside, colour where it has broken, roughness. Only the drawing reads this
export const MATERIALS = {
  stone:  { heavy: 2500, pull: 4.0e5, slide: 7.0e5, squeeze: 9.0e6, stiff: 7.0e6, tough: 4000, split: 0.05,  grip: 0.70, bounce: 0.05, look: { skin: [0.40, 0.375, 0.35], core: [0.62, 0.585, 0.54], rough: 0.92 } },
  mortar: { heavy: 1900, pull: 1.6e5, slide: 1.3e5, squeeze: 3.0e6, stiff: 4.0e6, tough: 800, split: 0.05,   grip: 0.75, bounce: 0.02, look: { skin: [0.52, 0.48, 0.42], core: [0.60, 0.56, 0.50], rough: 0.98 } },
  brick:  { heavy: 1900, pull: 3.0e5, slide: 5.0e5, squeeze: 7.0e6, stiff: 5.0e6, tough: 3000, split: 0.06,  grip: 0.72, bounce: 0.05, look: { skin: [0.45, 0.235, 0.17], core: [0.60, 0.33, 0.24], rough: 0.95 } },
  clay:   { heavy: 1800, pull: 1.8e5, slide: 2.8e5, squeeze: 2.0e6, stiff: 3.0e6, tough: 1200, split: 0.03,  grip: 0.80, bounce: 0.01, look: { skin: [0.50, 0.30, 0.17], core: [0.62, 0.38, 0.22], rough: 1.0 } },
  ice:    { heavy: 920,  pull: 1.5e5, slide: 2.4e5, squeeze: 4.0e6, stiff: 8.0e6, tough: 300, split: 0.9,   grip: 0.10, bounce: 0.05, look: { skin: [0.55, 0.72, 0.80], core: [0.80, 0.90, 0.94], rough: 0.18 } },
  wood:   { heavy: 620,  pull: 1.6e6, slide: 1.2e6, squeeze: 9.0e6, stiff: 5.0e6, tough: 20000, split: 0.02, grip: 0.55, bounce: 0.15, look: { skin: [0.30, 0.19, 0.11], core: [0.62, 0.45, 0.27], rough: 0.85 } },
  iron:   { heavy: 7800, pull: 3.0e7, slide: 2.4e7, squeeze: 9.0e7, stiff: 40.0e6, tough: 200000, split: 0, grip: 0.50, bounce: 0.12, look: { skin: [0.21, 0.215, 0.23], core: [0.42, 0.43, 0.45], rough: 0.42 } },
  glass:  { heavy: 2500, pull: 9.0e5, slide: 1.2e6, squeeze: 2.0e7, stiff: 9.0e6, tough: 60, split: 0.8, grip: 0.35, bounce: 0.08, clear: true, look: { skin: [0.50, 0.66, 0.64], core: [0.78, 0.92, 0.90], rough: 0.06 } },
  water:  { heavy: 1000, pours: true, syrup: 0.04, look: { skin: [0.16, 0.36, 0.40], core: [0.75, 0.88, 0.90], rough: 0.05 } },
};
