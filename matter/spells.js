// spells.js: what a drawing does to the dials. Every core changes one law. The marks say to what, which way, how long and when.
import { LABEL } from "./ink/lexicon.js";
import { remarks as flaws } from "./ink/flaws.js";
const { max, min, abs, sin, cos, round } = Math;
export const SAY = { force: "Force", gravity: "Weight" }; // the cores that work so far, by the names used here
export const PUSH = 15, HEAVY = 3, LIFT = 0.04, LIFE = 6;
const compass = (t) => { const a = ((t * 180) / Math.PI + 360) % 360, k = round(a / 45) % 8; return ["up", "up and right", "right", "down and right", "down", "down and left", "left", "up and left"][k]; };
/** S: a sigil that's been read. ring: how big its ring is, in metres. thing: is there something to change, or only ground?
 *  Gives { ok, words, warn, make }. make goes to Writs.add with the place and the axes */
export function spell(S, { ring = 0.8, thing = true } = {}) {
  if (!S || S.stage === "blank") return { ok: false, words: "Draw a core inside the ring." }; if (S.stage !== "ready") return { ok: false, words: S.stage === "ring" ? "Now a core inside the ring." : "It can't tell what this core is." };
  const cores = S.cores.slice(0, 2), not = cores.filter((c) => !SAY[c.core]); if (not.length) return { ok: false, words: `That's ${LABEL[not[0].core]}. It doesn't work in this room yet.` };
  const self = !!S.self; if (self && !thing) return { ok: false, words: "The loop means this object, and the ground can't be moved. Draw it on a thing, or leave the loop out." };
  const pace = S.pace || 1, arrow = S.form === "barb", power = S.power * (1 + 0.9 * (pace - 1)), life = LIFE * pace ** -2.6 * (1 + 0.9 * S.linger), force = cores.find((c) => c.core === "force"), pull = cores.find((c) => c.core === "gravity");
  const t = S.at12 || 0, dir = arrow ? [sin(t), cos(t), 0] : [0, 0, 1], back = force?.take ? -1 : 1, weigh = pull ? (pull.take ? -0.04 - LIFT * min(1.6, power) : 1 + (HEAVY - 1) * power) : 1, turned = !!pull && self && arrow;
  const make = { self, dir: dir.map((v) => v * (turned ? 1 : back)), push: force ? PUSH * power * (turned ? back : 1) : 0, weigh: turned ? max(1, abs(weigh)) * (pull.take ? -0.5 : 0.6) : weigh, turned, reach: max(1, min(12, ring * 2.7)), go: arrow && !self ? 5 * pace : 0, life, times: 1 + (S.echo || 0), wait: S.wait ? { delay: S.wait.delay } : null, wild: S.flaw?.shake || 0, seed: S.seed || 0 };
  const it = self ? "this object" : "everything in that space", o = []; if (pull) o.push(turned ? `Weight: this object falls ${compass(pull.take ? t + Math.PI : t)}.` : `Weight: ${it} ${weigh < 0 ? "floats up" : weigh < 1 ? `weighs ${round(weigh * 100)}% of normal` : `weighs ${weigh.toFixed(1)}× as much`}.`);
  if (force) o.push(`Force: pushes ${it} ${arrow ? compass(back > 0 ? t : t + Math.PI) : back > 0 ? "straight out from the surface" : "into the surface"}.`); if (make.go) o.push(`The space travels ${compass(t)}.`);
  o.push(`${S.wait ? "Waits until something comes near. " : ""}Lasts ${life < 9.5 ? life.toFixed(1).replace(".0", "") : round(life)} seconds${S.echo ? `, ${make.times} times over` : ""}.`); const warn = []; if (S.count > 1) warn.push("Ticks"); if (S.wide) warn.push("Bars"); if (S.then) warn.push("The line between cores"); if (S.hold) warn.push("Squares"); if (S.form === "lance") warn.push("A line with no head");
  return { ok: true, words: o.join(" "), warn: warn.length ? `${warn.join(" and ")} ${warn.length > 1 || /s$/.test(warn[0]) ? "do" : "does"} nothing here yet.` : "", hand: flaws(S.flaw, { ...LABEL, ...SAY }), make };
}
/** how fast a drawing was made, in page units a second */
export function speedOf(strokes) { let L = 0, ms = 0; for (const s of strokes) { ms += max(0, s[s.length - 1].t - s[0].t); for (let i = 1; i < s.length; i++) L += Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y); } return L / max(0.15, ms / 1000); }
/** the speed a hand usually draws at: the middle one of its last dozen. A first drawing is its own measure */
export function usual(past, now) { const l = (past.length ? past : [now]).slice(-12).sort((a, b) => a - b); return l[l.length >> 1] || 1.3; }
