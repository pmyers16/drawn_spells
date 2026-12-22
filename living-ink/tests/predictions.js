// predictions.js — what a person should expect from drawings the engine has never seen.
//
// WRITTEN AND COMMITTED BEFORE reader.js, field.js AND sim.js EXISTED (see the git log).
// Each entry gives the expectation in words and the measurement that would show it. The
// measurements come from things moving in the simulated world, not from the reader's own labels,
// so a drawing can't pass just because the reader said the right word.
//
// Set A may be used to fix and tune the engine. Set B is held out: it is run once, at the end.
//
// Metrics m (lengths in sigil radii; the bodies start at rest, scattered evenly on the ground):
//   travel   [x, y]  how far the spell itself moved        thrown [x, y]  mean displacement of the bodies
//   spread           mean outward movement of bodies       held   share of the bodies that began inside a
//   spin             mean turn about the centre, radians          closed line and are still inside it at the end
//                    (+ is counter-clockwise)               lift   mean peak height of the bodies near the ink
//   path             mean distance each body moved          lobes  separate directions with a peak of thrown bodies
//   grown / shrunk   largest and smallest size change      pulses times the spell pushed
//   out(deg)         share of the thrown bodies that left within 45° of that direction
import * as D from "../drawings.js";

const dir = (v, deg) => { const a = (deg * Math.PI) / 180, n = Math.hypot(...v) || 1; return (v[0] * Math.cos(a) + v[1] * Math.sin(a)) / n; };
const far = (v) => Math.hypot(...v);

export const SET_A = [
  { name: "arrow to the upper right", draw: () => D.arrow([-0.6, -0.6], [0.6, 0.6]), expect: "goes to the upper right",
    pass: (m) => far(m.travel) > 0.5 && dir(m.travel, 45) > 0.95 && dir(m.thrown, 45) > 0.8 },
  { name: "circle", draw: () => [D.arc(0, 0, 0.6)], expect: "keeps what is inside, goes nowhere",
    pass: (m) => m.held > 0.85 && far(m.travel) < 0.15 },
  { name: "teardrop, point to the right", draw: () => D.teardrop(-90), expect: "a vessel that flies point first and takes its contents along",
    pass: (m) => far(m.travel) > 0.5 && dir(m.travel, 0) > 0.95 && m.held > 0.6 },
  { name: "five-pointed star", draw: () => D.star(5), expect: "bursts out at every point, balanced, so it stays put",
    pass: (m) => m.lobes >= 4 && far(m.travel) < 0.2 && m.spread > 0.15 },
  { name: "spiral drawn counter-clockwise", draw: () => [D.spiral(0, 0, 0.1, 0.75, 3)], expect: "whirls counter-clockwise and lifts, like undoing a screw",
    pass: (m) => m.spin > 0.4 && m.lift > 0.25 },
  { name: "spiral drawn clockwise", draw: () => [D.spiral(0, 0, 0.75, 0.1, -3)], expect: "whirls the other way and presses down",
    pass: (m) => m.spin < -0.4 && m.lift < 0.2 },
  { name: "net", draw: () => D.net(), expect: "holds things still", vs: () => D.tally(4),
    pass: (m, v) => m.path < 0.6 * v.path },
  { name: "ring with its opening to the right", draw: () => D.pac(0, 70), expect: "what is inside leaves by the opening",
    pass: (m, v) => m.held < 0.6 && m.out(0) > 0.55 },
  { name: "an invented mark, then the same mark larger", draw: () => D.twice(D.squiggle(), { s: 0.35, dx: -0.55 }, { s: 0.75, dx: 0.35 }), expect: "things are carried from the first to the second and grow about twofold",
    pass: (m) => m.grown > 1.6 && m.thrown[0] > 0.02 },
  { name: "wave", draw: () => D.wave(3), expect: "rocks things up and down without carrying them far",
    pass: (m) => m.lift > 0.12 && far(m.travel) < 0.5 },
  { name: "four tallies", draw: () => D.tally(4), expect: "happens four times", pass: (m) => m.pulses === 4 },
  { name: "sun", draw: () => D.sun(8), expect: "shines outward all round while the disc keeps its contents",
    pass: (m) => m.spread > 0.15 && far(m.travel) < 0.2 && m.held > 0.7 && m.lobes >= 5 },
];

export const SET_B = [
  { name: "heart", draw: () => D.heart(), expect: "holds what's inside and sinks toward its point (downward)",
    pass: (m) => m.held > 0.6 && dir(m.travel, -90) > 0.9 && far(m.travel) > 0.15 },
  { name: "eye", draw: () => D.eye(), expect: "gathers to the pupil, balanced between its two corners",
    pass: (m) => m.held > 0.7 && far(m.travel) < 0.25 && m.gathered > 0.15 },
  { name: "hourglass", draw: () => D.hourglass(), expect: "two chambers pinned at the waist: keeps its contents and stays",
    pass: (m) => m.held > 0.6 && far(m.travel) < 0.25 },
  { name: "lightning bolt, drawn downward", draw: () => D.bolt(), expect: "strikes downward",
    pass: (m) => dir(m.thrown, -90) > 0.7 && far(m.thrown) > 0.05 },
  { name: "fern", draw: () => D.fern(), expect: "runs up the stem and curls clockwise at the tip",
    pass: (m) => m.spinAt(0.38, 0, 0.45) < -0.3 },
  { name: "figure of eight", draw: () => D.eight(), expect: "two halves turning against each other",
    pass: (m) => m.spinAt(0, 0.42, 0.35) * m.spinAt(0, -0.42, 0.35) < 0 },
  { name: "spider's web", draw: () => D.web(), expect: "the stillest of all: hold and bind together", vs: () => D.star(5),
    pass: (m, v) => m.path < 0.4 * v.path && m.held > 0.8 },
  { name: "fish", draw: () => D.fish(), expect: "keeps its contents and swims nose first (to the right)",
    pass: (m) => m.held > 0.6 && dir(m.travel, 0) > 0.9 && far(m.travel) > 0.2 },
  { name: "trident", draw: () => D.trident(), expect: "throws upward, along its prongs",
    pass: (m) => dir(m.thrown, 90) > 0.8 && far(m.thrown) > 0.03 },
  { name: "house", draw: () => D.house(), expect: "shelters what's inside; if it goes anywhere, it goes up toward the roof point",
    pass: (m) => m.held > 0.7 && (far(m.travel) < 0.2 || dir(m.travel, 90) > 0.9) },
  { name: "crescent, horns to the right", draw: () => D.crescent(), expect: "leans toward its horns",
    pass: (m) => m.travel[0] + m.thrown[0] > 0.05 && Math.abs(m.travel[1]) < 0.2 },
  { name: "scribble", draw: () => D.scribble(), expect: "a tangle: grips things in place", vs: () => D.arrow([-0.6, 0], [0.6, 0]),
    pass: (m, v) => m.path < 0.6 * v.path },
  { name: "an invented mark, then the same mark smaller", draw: () => D.twice(D.squiggle(), { s: 0.75, dx: -0.35 }, { s: 0.35, dx: 0.6 }), expect: "things shrink",
    pass: (m) => m.shrunk < 0.7 && m.grown < 1.1 },
  { name: "kite", draw: () => D.kite(), expect: "keeps its contents and flies up",
    pass: (m) => m.held > 0.5 && (far(m.travel) < 0.1 ? m.thrown[1] > 0.03 : dir(m.travel, 90) > 0.8) },
];
