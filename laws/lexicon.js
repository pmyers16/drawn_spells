// lexicon.js — the words of the language, and what each one means. Nothing here is a finished spell.
//   CORE   which law of the place is changed
//   MARK   where the change is, how far it reaches, which way it goes, and when
// The reader knows ten cores. Eight of them have laws in this valley. The other two are still words.
export const CORES = ["force", "ember", "rime", "gale", "volt", "lumen", "bloom", "span", "silk", "gravity"];
export const BROKEN = ["gravity", "force", "bloom", "rime", "lumen", "span", "silk", "volt"];
export const LAW = { gravity: "gravity", force: "stone", bloom: "life", rime: "pressure", lumen: "void", span: "space", silk: "chaos", volt: "lightning" };
export const LABEL = { force: "Stone", ember: "Fire", rime: "Pressure", gale: "Air", volt: "Lightning", lumen: "Void", bloom: "Life", span: "Space", silk: "Chaos", gravity: "Gravity" };
export const RULES = { gravity: "Which way is down, and how strongly.", force: "How high the land stands.", bloom: "How readily life spreads.", rime: "How hard everything pushes outward.", lumen: "How much nothing lies between things.", span: "Which age this place belongs to.", silk: "How far things have come apart from order.", volt: "How much charge lies between sky and ground." };
export const NAME = Object.fromEntries(BROKEN.map((k) => [k, [`${LABEL[k]} raised`, `${LABEL[k]} lowered`]]));
export const DOES = {
  gravity: ["Everything there weighs three times as much. Land packs down, flyers fall, walkers can hardly lift a foot.", "Up is down there. Water and loose earth rise to the edge of the law, and hang."],
  force: ["The ground there grows into a mountain, and throws whatever stands on it. It stays when the law ends.", "The ground there falls away into a crater, and things made of stone come apart. It stays when the law ends."],
  bloom: ["Life spreads over whatever is there. Barren ground turns to forest, and roots hold what stands still.", "Life leaves. Forest and flesh turn to dust."],
  rime: ["Pressure builds underground, then bursts at the weakest spot. Water goes up as a geyser. If magma is near enough, it erupts.", "The air goes. Water boils cold into cloud, flyers drop, and magma froths into floating rock. When the air comes back, it throws everything to the middle."],
  lumen: ["The nothing between things grows, and everything is pushed apart. Water parts, and whatever stands there is driven to the edge.", "The nothing runs out, and everything falls to one point: a hole. When it closes, it throws it all back out. If a second is open, what the first takes comes out of that one."],
  span: ["A tear into After, when this valley is dead and airless. What it pulls in skips ahead, and comes back out some seconds later just as it went in.", "A tear into Before, when the great ring was whole. The old sea pours out of it. What falls in has been here ever since, worn to a statue."],
  silk: ["Every piece of the place gets a law of its own, and soon another. Down points anywhere. Lake turns to stone, and stone to lake.", "Order. Land stands in six-sided columns, water hangs in a grid, and whatever walks there locks into rank. The disorder is all driven out to the edge."],
  volt: ["Charge gathers, then one bolt falls exactly where you put it. It cracks stone and kills flesh, but it won't follow what moves.", "The ground gives its charge back. Small bolts leap up all through the place, most often from whatever stands tallest."],
};
// What Space and Chaos do to the law they're drawn with.
export const WITH = {
  span: ["The other law arrives later, all at once.", "The other law was cast ages ago. What you see is what's left of it, old and overgrown."],
  silk: ["The other law goes its own way in every piece.", "The other law keeps to straight lines and even steps."],
};
export const MARKS = ["inward", "then", "rings", "arrow", "line", "square", "tick", "bead", "bar", "coil", "sill", "gap"];
export const MARK_LABEL = { arrow: "Travels", line: "A road", inward: "Lowers", then: "Then", square: "Stays", tick: "Splits", bead: "Repeats", bar: "A wall", coil: "Lasts", sill: "Waits", rings: "Reach", gap: "Leaks" };
export const HOW = { force: "Any closed shape.", bloom: "A stem that goes up through a cup.", span: "Two loops joined by a line.", gravity: "A spiral.", rime: "Three lines through one point.", lumen: "A circle with a dot in it.", silk: "One line that crosses itself.", volt: "A zigzag, like a Z, drawn in one stroke.",
  arrow: "An arrow that points away from the ring.", line: "A long line outward, with no head.", inward: "An arrow that points at the ring. With two cores, it lowers the one it points at. Use two arrows for both.", then: "A short line between two cores, touching neither.", square: "A square round the core.", tick: "A short line on the edge. Up to four.", bead: "A dot outside the ring: press and hold. Up to four.", bar: "A line that lies along the edge.", coil: "A small curl at the edge.", sill: "A long line under everything.", rings: "A ring of your own, inside or outside the printed one. Up to three in all.", gap: "A ring of your own with a piece left open." };
export const MEANS = { arrow: "The changed place travels from you to where you tap.", line: "The changed place is a road from you to where you tap.", inward: "That law goes down instead of up.", then: "The law on the left happens first. The one on the right waits until the first has taken hold. Each more line adds two seconds.", square: "The law stays until you let it go. Three at most.", tick: "One more, smaller place for each line.", bead: "It happens once more for each dot.", bar: "The place is long and narrow.", coil: "It lasts longer.", sill: "It waits until something comes near. Each short line standing on it adds a second.", rings: "Each ring reaches about three times as far: a few metres, the field, the valley.", gap: "The law leaks out on that side." };
