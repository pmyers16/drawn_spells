// book.js — the spellbook (§20.2 Discovery, §13 Spellbook page).
//
// A page stores the player's own ink (normalised to the sigil's frame), the parse tree with
// its qualities locked at inscription, and the names. Pages persist in localStorage on this
// device and can be exported / imported as JSON.
//
// Pure helpers (no DOM) are exported for tests: pageFromReading, strokesFromPage,
// specFromParse, signatureOf, castFromPage.

import { interpret } from "./engine.js";
import { spellName, plainText } from "./describe.js";

const KEY = "inkbinder.spellbook.v1";

// ---------------------------------------------------------------------------
// storage (degrades to memory-only when storage is unavailable, e.g. private browsing)
// ---------------------------------------------------------------------------
let memory = [];
export function loadBook() {
  try { const s = localStorage.getItem(KEY); memory = s ? JSON.parse(s) : memory; } catch { /* memory only */ }
  return memory;
}
export function saveBook(pages) {
  memory = pages;
  try { localStorage.setItem(KEY, JSON.stringify(pages)); return true; } catch { return false; }
}

// ---------------------------------------------------------------------------
// pages
// ---------------------------------------------------------------------------
// The structural identity of a spell: two drawings with the same signature are the same spell.
export function signatureOf(result) {
  const p = result.parse, s = result.spell;
  return JSON.stringify({
    v: p.vessel.kind, t: p.vessel.kind === "none" ? 0 : p.vessel.tiers, pol: s.polarity,
    mouth: s.leak.mouth, cores: p.heart.map((h) => h.core).sort(),
    car: s.carriers.map((c) => [c.kind, c.count, Math.sign(c.curve), c.loft > 0.5, ...(c.sweep ? [Math.sign(c.sweep)] : [])]),
    beh: s.behaviors.map((b) => b.kind + b.n).sort(),
  });
}

// Ink is stored relative to the sigil's centre, in units of its outer vessel radius,
// so a page redraws the same whatever the screen size (§13: pages cast as Arm class).
function packStrokes(strokes, frame) {
  const { c, Rpx } = frame;
  return strokes.map((s) => {
    const t0 = s.pts[0]?.t ?? 0;
    return {
      type: s.pointerType,
      pts: s.pts.map((q) => [
        Math.round(((q.x - c.x) / Rpx) * 1000) / 1000,
        Math.round(((q.y - c.y) / Rpx) * 1000) / 1000,
        Math.round(q.t - t0),
        Math.round((q.p ?? 0.5) * 100) / 100,
      ]),
    };
  });
}
export function strokesFromPage(page, cx, cy, Rpx) {
  let t = 0;
  return page.ink.map((s) => {
    const pts = s.pts.map(([x, y, dt, p]) => ({ x: cx + x * Rpx, y: cy + y * Rpx, t: t + dt, p }));
    t = (pts[pts.length - 1]?.t ?? t) + 150;
    return { pts, pointerType: s.type };
  });
}

export function pageFromReading(result, strokes, { name = null, discovered = false } = {}) {
  const auto = spellName(result.spell, result.parse);
  const now = Date.now();
  return {
    id: now.toString(36) + Math.random().toString(36).slice(2, 6),
    name: name || auto, autoName: auto, discovered,
    created: now, updated: now, casts: 1,
    signature: signatureOf(result),
    Q: result.spell.Q, stamp: result.spell.stamp, readout: result.readout,
    parse: result.parse,
    ink: packStrokes(strokes, result.frame),
  };
}

// §13: "Quality locked at inscription. Pages cast as Arm class whatever their drawn size."
export function castFromPage(page, opts = {}) {
  const parse = JSON.parse(JSON.stringify(page.parse));
  parse.whole.size_cm = 25;
  const spell = interpret(parse, opts);
  return {
    ok: true, parse, spell, readout: spell.readout, plain: plainText(spell, parse),
    notes: ["Cast from the spellbook: quality locked at inscription, cast as Arm class (§13).", ...spell.notes],
  };
}

// Rebuild an ideal spec from a parse tree, so a page can be drilled as a trace guide (§21).
export function specFromParse(parse) {
  const v = parse.vessel;
  const kind = v.kind;
  const tiers = kind === "none" ? 0 : v.tiers;
  const heart = parse.heart;
  let cores;
  if (heart.length === 1) cores = [[heart[0].core, 1.0, [0, 0]]];
  else {
    // same layout rule as the craft form: sizes and offsets from the blend
    const b = Math.min(0.8, Math.max(0.2, heart[0].area));
    const s1 = 0.55 + 0.45 * b, s2 = 0.55 + 0.45 * (1 - b);
    cores = [[heart[0].core, s1 * 0.85, [-0.24 * s1, 0.04]], [heart[1].core, s2 * 0.85, [0.24 * s2, -0.04]]];
    if (heart.length > 2) cores.push(...heart.slice(2).map((h, i) => [h.core, 0.5, [0, (i ? 0.3 : -0.3)]]));
  }
  const outer = kind === "none" ? 0.7 : 1 + 0.2 * (tiers - 1);
  const rim = kind === "none" ? [] : parse.rim.map((m) => {
    const opts = m.mark === "lance" ? { length: Math.max(0.5, Math.min(2, (m.length || 1) * outer)), bend: Math.max(-1, Math.min(1, (m.bend || 0) * 2.5)) } : {};
    return [m.mark, m.clock, opts];
  });
  // parse lists tiers outer → inner; the spec's direction array is inner → outer
  const direction = kind === "none" ? "cw" : v.direction.slice().reverse();
  const gap = kind === "none" || v.sealed ? null : [v.gap_clock, Math.max(12, v.gap_deg)];
  return { vessel: kind, tiers, direction, gap, cores, rim };
}
