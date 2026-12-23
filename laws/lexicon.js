// lexicon.js — the words of the language, and what each one means. Nothing here is a finished spell.
//   CORE   which law of the place is changed
//   MARK   where the change is, how far it reaches, which way it goes, and when
// The reader knows ten cores. Four of them have laws in this valley. The other six are still words.
export const CORES = ["force", "ember", "rime", "gale", "volt", "lumen", "bloom", "span", "silk", "gravity"];
export const BROKEN = ["gravity", "force", "bloom", "span"];
export const LAW = { gravity: 1, force: 1, bloom: 1, span: 1 };
export const LABEL = { force: "Stone", ember: "Fire", rime: "Water", gale: "Air", volt: "Lightning", lumen: "Light", bloom: "Life", span: "Space", silk: "Silk", gravity: "Gravity" };
export const RULES = { gravity: "Which way is down, and how strongly.", force: "How high the land stands.", bloom: "How readily life spreads.", span: "How close together things are." };
export const NAME = { gravity: ["Gravity raised", "Gravity lowered"], force: ["Stone raised", "Stone lowered"], bloom: ["Life raised", "Life lowered"], span: ["Space raised", "Space torn"] };
export const DOES = {
  gravity: ["Everything there weighs three times as much. Land packs down, flyers fall, walkers can hardly lift a foot.", "Up is down there. Water and loose earth rise to the edge of the law, and hang."],
  force: ["The ground there grows into a mountain, and throws whatever stands on it. It stays when the law ends.", "The ground there falls away into a crater, and things made of stone come apart. It stays when the law ends."],
  bloom: ["Life spreads over whatever is there. Barren ground turns to forest, and roots hold what stands still.", "Life leaves. Forest and flesh turn to dust."],
  span: ["Everything there is pushed apart. Water parts, and whatever stands there is driven to the edge.", "A hole opens, and swallows what's near. When it closes, it throws everything back out. If a second hole is open, what the first takes comes out of that one."],
};
export const MARKS = ["inward", "rings", "arrow", "line", "square", "tick", "bead", "bar", "coil", "sill", "gap"];
export const MARK_LABEL = { arrow: "Travels", line: "A road", inward: "Lowers", square: "Stays", tick: "Splits", bead: "Repeats", bar: "A wall", coil: "Lasts", sill: "Waits", rings: "Reach", gap: "Leaks" };
export const HOW = { force: "Any closed shape.", bloom: "A stem that goes up through a cup.", span: "Two loops joined by a line.", gravity: "A spiral.",
  arrow: "An arrow that points away from the ring.", line: "A long line outward, with no head.", inward: "An arrow that points at the ring.", square: "A square round the core.", tick: "A short line on the edge. Up to four.", bead: "A dot outside the ring: press and hold. Up to four.", bar: "A line that lies along the edge.", coil: "A small curl at the edge.", sill: "A long line under everything.", rings: "A ring of your own, inside or outside the printed one. Up to three in all.", gap: "A ring of your own with a piece left open." };
export const MEANS = { arrow: "The changed place travels from you to where you tap.", line: "The changed place is a road from you to where you tap.", inward: "The law goes down instead of up.", square: "The law stays until you let it go. Three at most.", tick: "One more, smaller place for each line.", bead: "It happens once more for each dot.", bar: "The place is long and narrow.", coil: "It lasts longer.", sill: "It waits until something comes near. Each short line standing on it adds a second.", rings: "Each ring reaches about three times as far: a few metres, the field, the valley.", gap: "The law leaks out on that side." };
