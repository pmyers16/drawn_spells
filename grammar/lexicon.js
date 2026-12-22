// lexicon.js — the words of the language, and what each one means. Nothing here is a finished spell.
//   CORE   what the magic is made of, and what it does when it gives and when it takes
//   FORM   how it reaches the world: in place, thrown, or reaching along a line
// Everything else (the vessel, the marks round it, a second core) changes any of them the same way.
export const CORES = ["force", "ember", "rime", "gale", "lumen", "bloom", "span", "silk", "gravity"];
export const LABEL = { force: "Stone", ember: "Fire", rime: "Water", gale: "Air", lumen: "Light", bloom: "Life", span: "Space", silk: "Silk", gravity: "Gravity" };
// [when it gives, when it takes] for each form; a third entry is the name when a square holds it
export const NAME = {
  force: { open: ["Stone pillar", "Sinking pit"], barb: ["Boulder", "Sinking bolt"], lance: ["Stone ridge", "Trench"] },
  ember: { open: ["Blast", "Quench", "Standing fire"], barb: ["Fireball", "Cold bolt"], lance: ["Flame jet", "Heat drain"] },
  rime: { open: ["Geyser", "Drought", "Spring"], barb: ["Ring of water", "Drying bolt"], lance: ["Water jet", "Drying line"] },
  gale: { open: ["Updraft", "Vacuum"], barb: ["Gust", "Vacuum bolt"], lance: ["Wind", "Indraft"] },
  lumen: { open: ["Lamp", "Darkness"], barb: ["Flare", "Dark bolt"], lance: ["Burning ray", "Shadow"] },
  bloom: { open: ["Mending", "Wither", "Healing tree"], barb: ["Snare seed", "Withering bolt"], lance: ["Vine ladder", "Withering line"] },
  span: { open: ["Portal", "Recall"], barb: ["Sending", "Recalling bolt"], lance: ["Exchange", "Recalling line"] },
  silk: { open: ["Spun web", "Reel"], barb: ["Thrown web", "Reeling bolt"], lance: ["Cable", "Harpoon"] },
  gravity: { open: ["Gravity well", "Gravity burst"], barb: ["Hurled well", "Hurled burst"], lance: ["Lift", "Slam"] },
};
export const DOES = {
  force: { open: ["Stone shoots up out of the floor and throws what stands on it.", "The floor sinks, with whatever is on it."], barb: ["A stone in the shape of your core.", "Where it lands, the floor sinks."], lance: ["A row of pillars breaks up through the floor toward your target.", "A trench opens along the line."] },
  ember: { open: ["It bursts where you put it.", "Heat goes out of everything near: fires die, hot stone cools."], barb: ["It bursts on what it hits and throws embers.", "Where it lands, fires die."], lance: ["A stream of flame. Dry wood catches.", "Fires die all along the line."] },
  rime: { open: ["Water shoots up and lifts what's over it.", "Water and wet dry up all round."], barb: ["A ring of water. It shoves, soaks and puts out fire.", "Where it lands, water dries up."], lance: ["A hard jet of water that pushes things back.", "Everything along the line dries."] },
  gale: { open: ["Rising air. Light things float up on it.", "Air rushes in from all sides and drags things with it."], barb: ["A ball of wind that sweeps up what it passes.", "Where it lands, air rushes in."], lance: ["A steady wind away from you.", "A wind toward you."] },
  lumen: { open: ["It gives light. Beetles come to it, and plants grow taller by it.", "It swallows light. Beetles go to sleep in it."], barb: ["It sticks to what it hits and lights it up.", "Where it lands, it goes dark."], lance: ["Light brought to a point, hot enough to start a fire.", "The light goes out along the line."] },
  bloom: { open: ["Broken things put themselves back together, and scorched wood heals.", "Plants shrivel, and their life comes back to you as ink."], barb: ["Roots burst out where it lands and hold what's near.", "Where it lands, plants shrivel into ink."], lance: ["A ladder of vines grows where you point. It holds weight.", "Plants along the line shrivel into ink."] },
  span: { open: ["Two doors. What goes in one comes out of the other, just as fast.", "What you tap is brought to you."], barb: ["What it hits is sent to the second place you tap.", "What it hits is brought to you."], lance: ["What stands in one place swaps with what stands in the other.", "What stands along the line is brought to you."] },
  silk: { open: ["A standing web. What flies into it sticks, and it holds.", "Threads catch everything near and haul it together."], barb: ["It wraps what it hits, draws tight, and holds.", "Where it lands, it hauls things together."], lance: ["A strong line between two places. It holds weight.", "It catches what it hits and drags it to you."] },
  gravity: { open: ["Everything near falls toward it.", "Everything near is flung away from it."], barb: ["It drags things along as it flies.", "It flings things aside where it opens."], lance: ["It lifts what you point at and holds it in the air.", "It lifts what you point at and slams it down."] },
};
export const taps = (S) => (S.wait ? 1 : S.take ? 1 : S.core === "span" ? 2 : S.core === "silk" && S.form === "lance" ? 2 : 1);
// A second core is poured into the first. One sentence each, true whatever it's poured into.
export const POURED = { force: ["Heavy", "Stone in it: rocks tumble out where it acts."], ember: ["Burning", "Fire in it: it's hot enough to light what it touches."], rime: ["Drenching", "Water in it: it runs out where it acts."], gale: ["Windblown", "Air in it: things near are lifted."], lumen: ["Shining", "Light in it: it leaves a lamp behind."], bloom: ["Growing", "Life in it: vines sprout where it acts."], span: ["Displacing", "Space in it: what's there drops out overhead."], silk: ["Binding", "Silk in it: it ties itself to what's near."], gravity: ["Pulling", "Gravity in it: it draws things to itself."] };
export const MARKS = ["arrow", "line", "inward", "square", "tick", "bead", "bar", "coil", "sill"];
export const MARK_LABEL = { arrow: "Flies", line: "Reaches", inward: "Takes", square: "Stays", tick: "Splits", bead: "Repeats", bar: "Wider", coil: "Lasts", sill: "Waits", rings: "Stronger", gap: "Leaks" };
// How each one is drawn, for the drawing guide.
export const HOW = { force: "Any closed shape. A stone you throw keeps its outline.", ember: "One line with sharp peaks.", rime: "Three lines that cross in the middle.", gale: "Two wavy lines, one above the other.", lumen: "A small ring with a dot in it. For a dot, press and hold for a moment.", bloom: "A stem that goes up through a cup.", span: "Two loops joined by a line.", silk: "One line that loops over itself.", gravity: "A spiral.",
  arrow: "An arrow that points away from the ring.", line: "A long line outward, with no head.", inward: "An arrow that points at the ring.", square: "A square round the core.", tick: "A short line on the edge. Up to four.", bead: "A dot outside the ring: press and hold. Up to four.", bar: "A line that lies along the edge.", coil: "A small curl at the edge.", sill: "A long line under everything.", rings: "Two or three rings of your own, one inside another.", gap: "A ring of your own with a piece left open." };
export const MEANS = { arrow: "It flies to what you tap. From the side it curves, from the bottom it's lobbed.", line: "It reaches from you to where you tap.", inward: "The core turns round: it takes instead of giving.", square: "It stays, instead of happening once.", tick: "One more of it for each line.", bead: "It happens once more for each dot.", bar: "Three of it, side by side.", coil: "It lasts longer.", sill: "It waits until something comes near. Each short line standing on it adds a second.", rings: "Each extra ring makes it stronger.", gap: "Some of it leaks away, and it pulls to that side." };
