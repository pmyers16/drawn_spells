// words.js — the reading in plain words, and the sigil's spoken name.
export const HABIT = {
  leap: { shape: "Sharp peaks", body: "a blaze", of: "fire", moves: "leaps and flickers", sound: "ka" },
  order: { shape: "Lines crossing at one point", body: "a crystal", of: "ice", moves: "clicks round, step by step", sound: "ti" },
  weigh: { shape: "A closed shape with corners", body: "a tower", of: "stone", moves: "lifts and slams down", sound: "do" },
  flow: { shape: "Smooth open curves", body: "streamers", of: "water", moves: "sways and streams", sound: "la" },
  shine: { shape: "Dots, rays, circles in circles", body: "a sun", of: "light", moves: "pulses outward", sound: "ae" },
  grow: { shape: "Lines that branch", body: "a tree", of: "living wood", moves: "keeps on growing", sound: "vi" },
  join: { shape: "Separate loops", body: "linked gates", of: "night sky", moves: "blinks from place to place", sound: "zu" },
  coil: { shape: "A line that winds", body: "a winding stair", of: "old copper", moves: "turns", sound: "ro" },
  weave: { shape: "Many crossings", body: "a woven cage", of: "silk", moves: "tightens", sound: "sha" },
  echo: { shape: "The same line, side by side", body: "a procession", of: "ghost-glass", moves: "beats, again and again", sound: "ne" },
  hollow: { shape: "A smooth closed line", body: "a floating vessel", of: "pearl film", moves: "drifts and hovers", sound: "mo" },
  pierce: { shape: "A lone line or a fine point", body: "a crown of blades", of: "steel", moves: "stabs outward", sound: "xi" },
};
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"], way = (c) => ["away from you", "to the far right", "to the right", "to the near right", "toward you", "to the near left", "to the left", "to the far left"][Math.round(c / 45) % 8];
const POLY = { 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight" };
export function title(r) { const b = HABIT[r.body].body, t = `${b} of ${HABIT[r.of].of}`; return t[0].toUpperCase() + t.slice(1); }
export function sentence(r) {
  if (!r) return ""; if (r.empty) return r.vessel ? "An empty vessel. Draw a glyph inside the ring to say what it calls." : ""; const o = [];
  if (r.waits !== null) o.push(r.waits ? `Waits ${NUM[r.waits] || r.waits} beat${r.waits > 1 ? "s" : ""}, then` : "Waits, then"); let v = { burst: "rises where you drew it", throw: `is thrown ${way(r.clock)}`, beam: `is driven in a beam ${way(r.clock)}`, cone: `spills out through the gap, ${way(r.clock)}`, ward: `stands guard at ${POLY[r.posts]} corners` }[r.form]; if (r.count > 1 && (r.form === "throw" || r.form === "beam")) v += `, split ${NUM[r.count] || r.count} ways`; o.push(v); if (r.echoes) o.push(`and is called ${NUM[r.echoes]} more time${r.echoes > 1 ? "s" : ""}`); let s = o.join(" ").replace("then ", "then "); s = s.replace(/^is /, ""); s = s[0].toUpperCase() + s.slice(1) + "."; s += ` It ${HABIT[r.moves].moves}.`; if (r.inward) s += " The ring runs backward, so its colours turn over and it is drawn inward."; if (r.raw) s += " With no vessel to hold it, it's small and soon gone."; return s;
}
export function reasons(r) { if (!r?.heart) return []; const w = r.heart.why, c = (t) => { t = t.replace(/(?<![\d.])[1-9](?![\d.°])/g, (d) => NUM[+d]); return t[0].toUpperCase() + t.slice(1); }, out = [{ habit: r.body, job: "What appears", text: `${c(w[r.body].text)}, so ${HABIT[r.body].body}.` }]; if (r.pure) { out[0].text += ` Nothing else is strong enough to change it, so it is ${HABIT[r.of].of} through and through.`; } else { out.push({ habit: r.of, job: "Made of", text: `${c(w[r.of].text)}, so ${HABIT[r.of].of}.` }); if (r.moves !== r.of) out.push({ habit: r.moves, job: "How it moves", text: `${c(w[r.moves].text)}, so it ${HABIT[r.moves].moves}.` }); } for (const e of r.extras.slice(0, 2)) out.push({ habit: e.habit, job: "Mark on the rim", text: `Brings ${HABIT[e.habit].body} with it, wherever it lands.` }); return out; }
// The name is the reading said aloud: body, substance, motion, then how it is sent.
export function nameOf(r) { if (!r?.heart) return ""; const s = (h) => HABIT[h].sound; let n = s(r.body) + (r.pure ? s(r.body)[0] === "a" ? "l" : "" : s(r.of)) + (r.moves !== r.of ? s(r.moves) : ""); n += { burst: "n", throw: "th", beam: "l", ward: "m", cone: "sh" }[r.form]; if (r.inward) n = "u" + n; if (r.tiers > 1) n += "a"; return n[0].toUpperCase() + n.slice(1); }
