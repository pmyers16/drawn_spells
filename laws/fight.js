// fight.js — one brute that wants her. It decides where to go; the laws decide whether it gets there.
// Every number worth tuning is in FIGHT. Distances are metres, times are the valley's own seconds.
import { clamp } from "./law.js";
const { min, max, abs, hypot, sin, cos, atan2, PI } = Math;
export const FIGHT = {
  start: { her: [2, 60], brute: [10, 27] }, // where each begins
  notice: 1.1, // it turns to her, and roars
  stalk: 3, hurry: 4.6, far: 26, // walking after her; faster when she's further than `far`
  near: 14, // this close, it gets ready to charge
  rear: 0.95, // how long it rears back: the warning
  charge: 11, steer: 0.55, blind: 5, past: 9, // speed; how far it can turn a second (radians); nearer than `blind` it can't turn at all; how far it runs on
  off: 2.3, // off balance after a miss: her chance
  gloat: 1.6, // the pause after a hit
  reach: 0.55, hits: 3, stun: 0.65, safe: 1.6, throwOut: 9, throwUp: 4.5, // how a hit lands on her
  rest: 5, sore: 0.5, prowl: 2.2, // the least time between the end of one charge and the start of the next, how much longer when it's badly cracked, and how fast it circles her meanwhile
  crack: 0.058, // how fast lowered Stone takes it apart: a brute that's only standing about goes at 0.45
  soft: 6, hard: 20, // a landing slower than `soft` does nothing; `soft + hard` breaks it outright
};
const turn = (a, b) => atan2(sin(b - a), cos(b - a)), HELD = new Set(["rooted", "ranked", "swallowed", "breathless", "lifted", "thrown", "away"]);
export class Fight {
  constructor(world) {
    const F = FIGHT, c = world.caster, [x, z] = F.start.her; this.world = world; this.hurt = 0; this.over = null; this.safe = 0; this.missed = 0; this.rest = 0; c.p = [x, world.standing(x, z), z]; c.o = [...c.p]; c.stun = 0;
    const b = (this.brute = world.add("brute", ...F.start.brute, [0, 1])); b.hunt = { go: [0, 0], quick: 5 }; b.face = atan2(x - b.p[0], z - b.p[2]) + 0.9; this.set("notice"); world.fight = this;
  }
  set(m) { this.mood = m; this.t = 0; this.stuck = 0; }
  say(type, k = 1) { this.world.say({ type, at: [...this.brute.p], k }); }
  /** 0 to 1: how far it has reared back; -1 while it's charging. For drawing it. */
  get pose() { return this.mood === "rear" ? min(1, this.t / (FIGHT.rear * 0.6)) : this.mood === "charge" ? -1 : 0; }
  step(dt) {
    const F = FIGHT, { world, brute: b } = this, c = world.caster, H = b.hunt; this.t += dt; this.safe = max(0, this.safe - dt); this.rest = max(0, this.rest - dt); this.meet(); c.stun = max(0, (c.stun || 0) - dt); H.go[0] = H.go[1] = 0; H.quick = 5; if (this.over) return;
    if (b.gone || b.relic) { this.over = "won"; this.how = b.relic ? "ancient" : b.state; return; }
    // a law has hold of it: it can't choose anything until it's let go, and then it needs a moment
    if (b.inside || HELD.has(b.state)) { if (this.mood !== "held") this.set("held"); return; } if (this.mood === "held") { this.set("off"); this.t = F.off * 0.45; this.rest = max(this.rest, F.rest * 0.6); }
    if (b.jolt) { const k = b.jolt; b.jolt = 0; if (k > 0.12) { this.set("off"); this.rest = max(this.rest, this.pause()); } } // a good bolt stops it dead
    const dx = c.p[0] - b.p[0], dz = c.p[2] - b.p[2], d = hypot(dx, dz) || 1, to = atan2(dx, dz), go = (a, v) => { H.go[0] = sin(a) * v; H.go[1] = cos(a) * v; }, look = (r) => (b.face += clamp(turn(b.face, to), -r * dt, r * dt));
    if (this.mood === "notice") { look(2.5); if (this.t > F.notice) this.set("stalk"); else if (!this.roared && this.t > 0.35) { this.roared = true; this.say("roar"); } }
    else if (this.mood === "stalk") { if (this.rest > 0 && d < F.near) { this.turnabout ||= turn(b.face, to) > 0 ? 1 : -1; go(this.way(to + this.turnabout * (d > F.near * 0.75 ? 1.3 : 2)), F.prowl); return; } this.turnabout = 0; const v = d > F.far ? F.hurry : F.stalk, a = this.way(to); go(a, v); if (d < F.near && abs(turn(b.face, to)) < 0.5 && a === to && abs(c.p[1] - b.p[1]) < 5) { this.set("rear"); this.say("rear"); } }
    else if (this.mood === "rear") { look(3); if (this.t > F.rear) { this.set("charge"); this.dir = to; this.left = d + F.past; this.say("charge"); } }
    else if (this.mood === "charge") {
      if (d > F.blind && abs(turn(this.dir, to)) < 1.2) this.dir += clamp(turn(this.dir, to), -F.steer * dt, F.steer * dt); go(this.dir, F.charge); H.quick = 7; b.face = this.dir; const v = b.v[0] * sin(this.dir) + b.v[2] * cos(this.dir); this.left -= max(0, v) * dt; if (this.t > 0.5 && v < F.charge * 0.3) this.stuck += dt; else this.stuck = 0;
      if (!this.safe && v > 4 && d < b.r + F.reach && abs(c.p[1] - b.p[1]) < 3) this.strike(); else if (this.left <= 0 || this.stuck > 0.25) { if (this.stuck > 0.25) this.say("thump", 1); else this.missed++; this.set("off"); this.rest = this.pause(); }
    } else if (this.mood === "off") { H.quick = 3; if (this.t > F.off) this.set("stalk"); }
    else if (this.mood === "gloat") { H.quick = 3; if (this.t > F.gloat) this.set("stalk"); }
  }
  pause() { return FIGHT.rest * (1 + FIGHT.sore * min(1, this.brute.apart)); }
  /** which spells have had it inside them, so the page can say when one missed */
  meet() { const b = this.brute; for (const c of this.world.casts) if (!c.met && (b.inside || c.fates.struck || c.patches.some((p) => p.w > 0.1 && !(p.laws.lightning && p.alone) && p.reach(b.p[0], b.p[2]) < 1))) c.met = true; }
  strike() {
    const F = FIGHT, c = this.world.caster, side = turn(this.dir, atan2(c.p[0] - this.brute.p[0], c.p[2] - this.brute.p[2])) > 0 ? 0.35 : -0.35, a = this.dir + side; this.hurt++; this.safe = F.safe + F.stun; c.stun = F.stun; c.p[1] += 0.3; c.v = [sin(a) * F.throwOut, F.throwUp, cos(a) * F.throwOut]; this.world.say({ type: "hit", at: [...c.p], k: this.hurt }); this.set("gloat"); this.rest = this.pause(); if (this.hurt >= F.hits) this.over = "lost";
  }
  /** straight at her, or round whatever is too steep to walk */
  way(to) { const { world, brute: b } = this, L = world.land, y = L.top(b.p[0], b.p[2]), open = (a) => { for (const r of [3, 6]) { const x = clamp(b.p[0] + sin(a) * r, -108, 108), z = clamp(b.p[2] + cos(a) * r, -108, 108); if (L.top(x, z) - y > r * 0.85) return false; } return true; }; for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const s = this.side || 1; if (open(to + o * s)) { if (o) this.side = Math.sign(o * s); return o ? to + o * s : to; } } return to; }
}
void PI;
