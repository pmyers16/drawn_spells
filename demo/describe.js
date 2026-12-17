// describe.js — words for a reading: a plain-language paragraph and a generated spell name.
// Pure functions over read()'s { parse, spell }; no geometry here.
//
//   plainText(spell, parse)   -> a few sentences a new player can follow
//   spellName(spell, parse)   -> a §20.2-style generated name, e.g. "Forked Shard-Shot"
//   isDiscovery(spell, parse) -> §20.2's rule for when the spellbook records a sigil by itself

const CORE_STUFF = {
  ember: "fire", rime: "frost", force: "force", gale: "wind", lumen: "light", bloom: "living growth", span: "space",
};
const INFLOW_STUFF = {
  ember: "a heat-draining pull that quenches and chills",
  rime: "a drying pull that withers ice and water",
  force: "a crushing pull inward",
  gale: "a vacuum that stills the air",
  lumen: "a darkness that swallows light",
  bloom: "a siphon that harms the target and heals you",
  span: "a summoning pull through space",
};
const CARRIER_NOUN = {
  projectile: "Shot", beam: "Beam", burst: "Burst", cone: "Spray", ward: "Ward",
  sentinel: "Sentinel", sustained: "Turret", fountain: "Fountain",
};
const BEHAVIOR_ADJ = {
  split: "Forked", shatter: "Shattering", widen: "Wide", echo: "Echoing", pulse: "Pulsing",
  orbit: "Orbiting", brace: "Braced", stagger: "Staggering", wall: "Walled",
};
const clockWord = (cl) => {
  const h = Math.round((((cl % 360) + 360) % 360) / 30) % 12;
  return `${h === 0 ? 12 : h} o'clock`;
};
const list = (xs) => (xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// §20.2: "Q ≥ 0.5 and at least one compound, modifier or stray used"
export function isDiscovery(spell, parse) {
  if (spell.fizzle || spell.Q < 0.5) return false;
  return !!spell.payload.compound || spell.behaviors.length > 0 || (parse.strays || []).length > 0;
}

export function spellName(spell, parse) {
  const words = [];
  const tiers = parse.vessel.kind === "none" ? 1 : parse.vessel.tiers;
  if (tiers === 2) words.push("Greater");
  if (tiers >= 3) words.push("Grand");
  const strongest = spell.behaviors.slice().sort((a, b) => b.n - a.n)[0];
  if (strongest) words.push(BEHAVIOR_ADJ[strongest.kind]);
  const c0 = spell.carriers[0];
  if (c0.curve && c0.loft <= 0.5) words.push("Curving");
  else if (c0.loft > 0.5) words.push("Lobbed");
  else if (c0.sweep) words.push("Sweeping");
  if (spell.polarity === "Inflow") words.push("Hollow");
  if (spell.polarity === "Turning") words.push("Turning");
  const payload = spell.name.startsWith("Raw blend") ? "Wild" : spell.name;
  const carriers = [...new Set(spell.carriers.map((c) => CARRIER_NOUN[c.kind]))].join("-");
  return [...words, `${payload}-${carriers}`].join(" ");
}

export function plainText(spell, parse) {
  if (spell.fizzle) {
    return `It fizzles: the drawing was too rough to hold (Q ${spell.Q.toFixed(2)}), so the ink spatters harmlessly and nothing is spent. ` +
      `The weakest part was the ${spell.quality.worst_part}.`;
  }
  const out = [];
  const uniq = [...new Set(parse.heart.map((h) => h.core))];
  const single = uniq.length === 1;

  // 1. what it's made of (its own sentence when there's something to explain)
  if (spell.payload.compound) out.push(`${spell.name} is ${uniq.map((c) => CORE_STUFF[c]).join(" mixed with ")}: ${spell.verb.replace(/\.$/, "").toLowerCase()}.`);
  else if (!single) out.push(`It is a wild blend of ${list(uniq.map((c) => CORE_STUFF[c]))}, averaging their effects.`);
  if (single && spell.polarity === "Inflow") out.push(`Drawn counter-clockwise, it pulls instead of pushing: ${INFLOW_STUFF[uniq[0]]}.`);
  const noun = single && spell.polarity !== "Inflow" ? CORE_STUFF[uniq[0]] : spell.payload.compound ? spell.name : "";
  const of = noun ? ` of ${noun}` : "", wth = noun ? ` with ${noun}` : "";

  // 2. how it reaches the world
  const c = spell.carriers[0];
  const many = spell.carriers.length > 1;
  const aimWord = c.curve && c.loft <= 0.5 ? ` that curves ${c.curve > 0 ? "right" : "left"}` : c.loft > 0.5 ? " lobbed up and over" : " straight out from the sigil";
  const sweepWord = c.sweep ? `, sweeping to the ${c.sweep > 0 ? "right" : "left"}` : "";
  const phrase = {
    projectile: c.count > 1 ? `fires ${c.count} projectiles${of} in a ${c.spread_deg}° fan` : `fires a projectile${of}${aimWord}`,
    beam: `throws a beam${of}${c.range_m ? ` about ${c.range_m} m long` : ""} for a second and a half${sweepWord}`,
    burst: `bursts${wth} right where the sigil is (about ${Math.round((spell.size.cm / 100) * 10 * 2)} m across), so keep it away from yourself`,
    cone: `sprays${noun ? " " + noun : ""} out of the ring's open side as a cone`,
    ward: `raises a ward${of} that holds for as long as the room can pay for it`,
    sentinel: `holds in place and fires a projectile${of} every second`,
    sustained: `holds a steady beam${of}, like a turret${sweepWord}`,
    fountain: `holds a cone${of} open, spraying for as long as the room pays`,
  }[c.kind];
  out.push(`It ${phrase}${many ? `, and also makes a ${spell.carriers.slice(1).map((x) => x.kind).join(" and a ")}, with the energy split between them` : ""}.`);
  if (spell.polarity === "Turning") out.push("Its rings were drawn in opposite directions, so the effect alternates between pushing out and pulling in.");

  // 3. modifiers
  const mod = {
    shatter: (n) => `it shatters into ${n + 1} fragments on impact`,
    widen: (n) => `it is ${30 * n}% wider`,
    echo: (n) => `the cast repeats ${n} more time${n > 1 ? "s" : ""}, each a little weaker`,
    pulse: (n) => `where it lands, the effect pulses ${n} more time${n > 1 ? "s" : ""}`,
    orbit: (n) => `${n} mote${n > 1 ? "s" : ""} circle${n > 1 ? "" : "s"} it and hit${n > 1 ? "" : "s"} what it passes`,
    brace: () => "it travels slower but hits harder",
    stagger: () => "it knocks targets back hard",
    wall: () => "it is stretched sideways into a wall",
  };
  const mods = spell.behaviors.filter((b) => mod[b.kind]).map((b) => mod[b.kind](b.n));
  if (mods.length) out.push(cap(list(mods)) + ".");

  // 4. aim and shape from the drawing
  const aim = [];
  if (spell.aim.deflect_deg) aim.push(`your lean sends it ${Math.abs(Math.round(spell.aim.deflect_deg))}° to the ${spell.aim.deflect_deg > 0 ? "right" : "left"}`);
  if (spell.aim.spin_deg) aim.push("the tilt makes it spin");
  if (spell.aim.shape === "wide") aim.push("drawing it wide makes it broader");
  if (spell.aim.shape === "long") aim.push("drawing it tall gives it more reach");
  if (aim.length) out.push(cap(list(aim)) + ".");

  // 5. leaks
  if (spell.leak.fraction > 0) {
    if (parse.vessel.kind === "none") out.push("With no ring to hold it, half of it sprays out in every direction.");
    else out.push(`${spell.leak.mouth ? "The wide gap" : "A gap"} at ${clockWord(parse.vessel.gap_clock)} lets ${Math.round(spell.leak.fraction * 100)}% escape as spray, ${spell.polarity === "Inflow" ? "back toward you" : "outward"}.`);
  }

  // 6. quality, hand and cost
  const qual = {
    Masterwork: "Masterwork ink: it hits 15% harder than a merely clean drawing.",
    Clean: "It is cleanly drawn.",
    Rough: `It works, but roughly, and wastes fuel; the ${spell.quality.worst_part} let it down most.`,
    Unstable: `It is unstable and wobbles; the ${spell.quality.worst_part} is the part to redraw.`,
  }[spell.stamp];
  if (qual) out.push(qual);
  if (spell.hand.temperament === "hot") out.push("Your quick strokes make it hot: faster and a little stronger.");
  if (spell.hand.temperament === "cold") out.push("Your slow strokes make it cold: slower but steadier.");
  const drain = Object.entries(spell.drain).filter(([, v]) => v > 0).map(([k, v]) => `${Math.round(v)} ${k}`);
  if (drain.length) out.push(`It drinks ${list(drain)} from the room${spell.upkeep_per_s ? `, then ${spell.upkeep_per_s} per second to keep it going` : ""}.`);
  return out.join(" ");
}
