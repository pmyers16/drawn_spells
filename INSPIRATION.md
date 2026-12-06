# Sigil Ink Spell Engine: Design Brainstorm

> **Status:** Brainstorm / inspiration doc. Nothing here is final.
> **Scope:** The spell-casting engine for the ink mage: how drawn sigils are captured, understood, judged, placed, fueled, and turned into spell behavior.
> **Placeholder names:** The underground substance is **"the Surge."** The ancient beings who first used the ink are **"the Architects,"** and the ink is called **"Architect Ink."** The mage is **"the Inkbinder."** Rename any of them freely.
>
> **Decisions so far:**
> - Traps pay their energy cost **when they are triggered**, not when they're placed.
> - A resource "area" is **the room the player is currently in**. Every encounter takes place in a room for now. Open-world areas come later and probably won't limit resources at all.
> - A trap **can be fired from outside the room** where its sigil was laid.
> - Rooms **do not share resources** for now. Later, a small leak between connected rooms is possible.

---

## 1. The Core Idea

**The sigil is the spell's source code. The way you draw it is how the code runs. The world around you is what powers it.**

Most gesture-magic systems ask one question: *did you draw the right shape?* This engine asks four:

1. **What did you draw?** Which components does the sigil contain, and how are they arranged?
2. **How did you draw it?** Every measurable feature of the drawing becomes a parameter. A sigil skewed to the right fires to the right. A shaky sigil gives a shaky spell. A ring left open leaks.
3. **Where did you put it?** Sigils can sit on any surface, hang in the air, or be pre-written in a spellbook. Some fire right away. Others wait for a trigger.
4. **What is fueling it?** Each category of spell draws its energy from a matching resource in the room. When that resource runs out, those spells go quiet until it recovers.

### Design pillars

1. **Flaws are information, not just penalties.** Every way a drawing can go wrong produces a specific, predictable, readable effect.
2. **Physics, not dice.** The same drawing in the same place gives the same spell. Players can learn the system, predict it, and exploit it on purpose.
3. **Your hand is the wand.** Real arm movement, tracked in 3D, matters: speed, pressure, plane, and orientation.
4. **The world is the mana bar.** Energy comes from the environment, so where you fight and what you've already cast shape what you can cast next.
5. **A language, not a list.** Designers define the vocabulary and grammar of sigils, not every spell. The engine interprets sigils nobody scripted.
6. **Readable at a glance.** Players and onlookers can see *why* a spell behaved the way it did.
7. **Mastery has a long tail.** Casting is easy to learn. Casting perfectly, and inventing well, takes a long time.

---

## 2. Lore Hooks That Justify the Mechanics

The fiction can carry many of the rules, which makes them feel natural instead of arbitrary.

- **The Architects.** An ancient people learned to refine the Surge into ink and used it to shape the world. Their sigils survive in ruins, which gives a natural source for teaching new sigil components, and a mystery about what happened to them.
- **Architect Ink is a conduit, not fuel.** The ink doesn't hold much power itself. It *channels*: a sigil drawn in Architect Ink pulls energy from its surroundings and shapes it. That's why magic depends on the environment.
- **Energy follows the lines.** Drawn into a sigil, energy follows the geometry exactly, so a bent line bends the spell. That's the in-world reason skew changes aim.
- **Ink remembers motion.** Fast strokes are "hot" (volatile, quick, powerful, unstable). Slow strokes are "cold" (stable, precise, weaker).
- **Sigils are vessels.** Gaps in a closed shape let energy escape: leaks, backfire, splash.
- **Ink bonds to matter.** Architect Ink sticks to whatever it's drawn on. A sigil on a wall *belongs* to the wall: it moves with it and faces the way it faces. That explains surface-bound traps and wards.
- **Spent energy lingers.** When a spell hits something, its energy soaks into the target and sits there as *residue*. A sharp physical blow knocks it loose, back into the air. This gives a lore reason for the strike-to-recharge mechanic.
- **The land breathes.** Drained resources flow back over time from the surroundings, like water refilling a hole dug at the beach.
- **Ink variants.** Surge deposits in different regions produce different inks (viscous and forgiving, thin and fast, unstable and amplifying). Ink type is a loadout choice that changes the engine's tolerances.

---

## 3. Two Axes of Spells: Category and Type

To keep the system tidy, every spell is described along two independent axes:

| Axis | Question | Examples | Set by |
|---|---|---|---|
| **Category** (school / element) | *What is the spell made of?* | Fire, frost, force, earth, light, life, spatial | The sigil's **core glyph(s)** |
| **Type** (delivery / form) | *How does the spell reach the world?* | Instant, projectile, beam, trap, ward, enchantment, transport, ritual | The sigil's **structure and placement** |

**Category decides which environmental resource the spell uses** (Section 12). **Type decides when and how it fires** (Section 10). Because the two axes are separate, a fire trap, a fire projectile, and a fire ward all drain heat, but each behaves differently.

---

## 4. The Casting Pipeline

| Stage | Question it answers | Output |
|---|---|---|
| **1. Capture** | Where was the pen tip, moment by moment? | Raw stroke samples (position, rotation, time, pressure) |
| **2. Clean-up** | What did the player *mean* to draw, minus tracking noise? | Filtered, resampled strokes |
| **3. Anchor** | What is the sigil drawn on: air, a surface, a moving object, a book page? | A surface binding plus a local frame (position, facing, "up") |
| **4. Parse** | Which components are present, and how are they arranged? | A structural description of the sigil (its parts and their relationships) |
| **5. Measure** | How does each part differ from its ideal form? | Transforms and errors per component and for the whole sigil |
| **6. Interpret** | What does this structure, drawn this way, *mean*? | A spell description: category, type, trigger, parameters, cost |
| **7. Arm or manifest** | Fire now, or wait for a trigger? | A live spell, or an armed sigil in the world |
| **8. Fuel check** | Is there enough of the needed resource(s) in the room *right now*? (For traps, this happens at the moment of triggering.) | Commit, weaken, or fail |
| **9. Aftermath** | Where did the energy go? | Residue on targets, depletion of the room |

Stages 4 to 6 are the "real logic engine." Stages 3, 7, 8, and 9 tie it to the world.

---

## 5. Stage 1: Capturing Hand Movement in VR

### The drawing utensil

- **Virtual tip offset.** The controller's tracked point sits inside the grip. Define a virtual nib (quill, brush, or stylus) some distance in front of it, and let players calibrate its offset and angle.
- **Pen-down / pen-up.** The analog trigger is "ink flow" and also **pressure**. A light squeeze gives a thin, faint line. A full squeeze gives a heavy one.
- **Haptics as feel.** Use vibration that varies with flow, a "scratch" texture while drawing, a pulse when a stroke snaps onto a structural line, and a distinct *contact* buzz when the nib touches a surface.

### What to record per sample

Record position of the nib (3D), controller orientation, timestamp, trigger pressure, and **what surface (if any) the nib is touching**. Derived values (velocity, acceleration, curvature) come later. Group samples into **strokes** (pen-down to pen-up) and keep stroke **order** and **direction**.

---

## 6. Stage 2: Separating Intent from Noise

**Tracking jitter must never be read as a player flaw.** If the engine punishes the headset's noise, the system will feel unfair.

- **Measure the noise floor** per headset and controller. Deviations below it are ignored.
- **Adaptive smoothing.** Smooth heavily when the hand moves slowly and lightly when it moves fast. The One Euro Filter is the standard reference.
- **Resample by distance, not time**, so fast and slow strokes compare fairly. Keep the timing data separately.
- **Keep two versions of each stroke**: a clean one for parsing and alignment, and a lightly filtered one for measuring human tremor.
- **Detect tracking loss** and mark those segments as unreliable instead of scoring them as errors.

---

## 7. Stage 3: Anchoring. Sigils on Any Surface

Sigils can be drawn in the air, on any surface in the world, or in a spellbook. The anchor gives the sigil a **local frame of reference**: where its center is, which way it faces, and which way is "up."

### Drawing modes

| Mode | How it works | Typical use |
|---|---|---|
| **Air sigil** | Draw in free space or on a summoned canvas. The engine fits a plane to the strokes. | Instant combat spells, projectiles, beams |
| **Surface sigil** | Touch the nib to a wall, floor, tree, crate, door, or shield. The ink bonds to it. | Traps, wards, enchantments, transport anchors |
| **Spellbook sigil** | Inscribe a sigil on a page ahead of time and release it later. | Prepared spells, complex sigils, emergencies |

### Surface drawing details

- **Contact detection.** When the virtual nib meets geometry, strokes project onto the surface. Give a soft "magnet" range so slightly hovering strokes still count, and haptic contact so the player feels it.
- **Physical surfaces can line up with virtual ones.** A real desk or wall, calibrated to an in-game surface, gives players something solid to press against. Drawing becomes much more precise and much less tiring.
- **Curved and uneven surfaces.** A sigil on a pillar or boulder wraps around the shape. To judge it fairly, "unroll" the drawing onto a flat local map before measuring. Optionally, very curved surfaces could add slight distortion as a natural difficulty.
- **The surface sets the spell's frame.** A projectile sigil on a wall fires along the wall's facing. A trap on the floor erupts upward. Skew is still measured relative to the sigil's own frame, so a skewed wall sigil fires at an angle off the wall.
- **Moving surfaces.** Ink bonds to objects, so a sigil on a door swings with it, and a sigil on a thrown crate travels with the crate. A sigil on an enemy's shield is an interesting option: a curse, a tracking beacon, or a trap that goes off when they block.
- **Surface material as a modifier (optional).** Stone holds sigils long and steady. Wood takes them fast but they fade sooner. Metal conducts, so a sigil could spread across a connected metal surface. Water won't hold ink at all, or holds it only briefly.
- **Erasure and tampering.** Surface sigils can be scuffed, burned away, washed off, or smudged by players and enemies. Damage changes the drawing, and the engine re-evaluates it, so a half-scuffed trap may still fire, badly.

### The spellbook

The spellbook is a portable surface with special rules:

- **Prepared at rest.** Players inscribe sigils during downtime, without combat pressure, so book sigils can be large, complex, and precise. The drawing quality is **locked in** when it's written.
- **Released in combat** by a quick gesture: open to the page, then tap, tear, or flick it toward a target. Casting is fast, but you're limited to what you prepared.
- **Limited pages.** Pages are a scarce resource. Each use might consume the page (it burns away), or a page might hold charges.
- **Torn pages as placeable sigils.** Tear out a trap page and slap it onto a wall to place a pre-drawn trap in an instant.
- **Not every spell fits in a book.** Some sigil types (for example, ones that must face a specific surface, or very large rituals) only work drawn in place. This keeps live drawing relevant.
- **Fuel is still local.** A book sigil still draws its energy from the room where it's *released*, not where it was written. Preparation saves time, not resources.
- **The book is also a journal** (Section 11): when a player invents a sigil that works, it can be recorded, named, and studied.

---

## 8. Stage 4: Parsing the Sigil into Components

Instead of matching the whole drawing against a list of known spells, the engine **breaks the sigil into components and their relationships**. This is the foundation for interpreting sigils nobody scripted (Section 11).

### Recognizing components

- **Primitive shapes**: circles, arcs, straight lines, polygons, spirals, dots, crossings.
- **Glyphs**: designed symbols with meaning (fire, frost, force, binding, and so on). Each glyph is small enough to recognize reliably with template recognizers like the "$-family" ($1, $P, $Q, Protractor) or a trained classifier.
- **Unknown marks**: anything that isn't recognized is still kept and described by its geometry (Section 11.3), never discarded.

### Recognizing relationships

The arrangement matters as much as the parts:

- **Containment**: this glyph is inside that ring.
- **Connection**: these two parts are joined by a line.
- **Adjacency and position**: a mark sits at the top, the edge, or the center of the sigil.
- **Count**: three spokes, five points.
- **Angle and spacing**: the spokes are spread 30° apart.
- **Orientation**: the arrow rune points left.
- **Nesting depth**: a ring inside a ring inside a ring.

The output of parsing is a **tree-like description** of the sigil. Example: an outer ring containing a fire glyph, a direction rune attached at the top, and three modifier spokes on the right. The engine works with this description, not with a spell name.

### Important rule

**Parsing should be generous. Measuring should be strict.** It feels bad when a spell doesn't cast because the game didn't understand the drawing. It feels good when a spell casts but behaves badly because *you* drew it badly.

---

## 9. Stage 5: Measuring. The Alignment Logic

For each recognized component, and for the sigil as a whole, the engine lays the ideal form over the drawing and finds the transformation that makes them match best. This is **Procrustes analysis** (finding the best rotation, scale, and translation), extended to allow skew and stretch.

That transform **is** the spell logic. It splits each drawing into interpretable pieces:

| Measured component | What it is visually |
|---|---|
| **Translation** | Drawn off-center relative to the frame |
| **Rotation** | Tilted |
| **Uniform scale** | Bigger or smaller than nominal |
| **Non-uniform scale** | Stretched wider or taller |
| **Shear / skew** | Leaned to one side, like italic text |
| **Plane orientation (air sigils)** | Which way it faces in space |
| **Residual error** | What's left after the best transform: wobbles, bad curves, wrong proportions |

**Errors a simple transform can explain are "systematic"** (the whole thing leaned) **and they steer the spell. The residual is "sloppiness" and it weakens or destabilizes the spell.**

Because each component is measured separately, a perfect containment ring with a skewed direction rune gives a full-power spell that flies off-angle. That separation makes the system feel like real logic instead of one accuracy meter.

### Local measurements worth computing

- **Closure gap** of shapes meant to be closed
- **Symmetry** of shapes meant to be symmetric
- **Smoothness** (tremor, hesitation, corners where curves should be)
- **Proportion ratios** (inner ring vs outer ring, glyph vs ring)
- **Intersection accuracy** (lines that should meet but don't, or overshoot)
- **Stroke speed profile** and **pressure consistency**
- **Stroke order and direction**
- **Extra marks** that belong to no component

---

## 10. Spell Types and Activation

### Spell types

The sigil's structure and anchor decide its type. Starting menu:

| Type | Anchor | Behavior |
|---|---|---|
| **Instant** | Air | Takes effect at once, near the caster |
| **Projectile / beam** | Air, surface, book | Launches along the sigil's facing |
| **Trap** | Surface | Waits, armed, until a trigger condition is met |
| **Ward** | Surface or air | A persistent barrier or field that lasts while fueled |
| **Enchantment** | Surface of an object or weapon | Changes the object: a flaming blade, a sticky floor, a door that won't open |
| **Transport** | Two linked surfaces | Moves things between paired sigils |
| **Ritual** | Large surface, multiple sigils | Slow, big, area-wide effects. May need several sigils working together |

### Activation (trigger) components

A sigil that *waits* needs a **trigger component** in its structure. Triggers are part of the drawn language, so they're judged on quality like everything else. Suggested trigger families:

| Trigger | How it's drawn (idea) | How drawing quality matters |
|---|---|---|
| **Timer** | A tick-mark ring or a spiral around the edge | Number of ticks or spiral turns sets the delay. A sloppy timer is imprecise (it fires early or late by a random amount within a range) |
| **Proximity / movement** | An open "eye" or radiating lines | Line length sets the detection radius. A gap in the eye creates a blind spot in that direction |
| **Contact / pressure** | A dense central mark | Sensitivity follows pressure: heavy marks need a heavy step, light marks fire on a touch |
| **Linked activation sigil** | A *key mark* drawn in both the armed sigil and a second sigil elsewhere | Drawing the second sigil sets off the first. The key marks must match (see below) |
| **Caster command** | A personal mark of the caster | The caster sets it off with a gesture (a snap, a fist, a spoken word) from range |
| **Conditional (advanced)** | Glyphs describing a condition, such as "when a spell is cast nearby" or "when this surface is struck" | Combines with other triggers. For counter-spells, chain reactions, and puzzle design |

Triggers can **combine**: "proximity AND after a 3-second delay" or "timer OR contact."

### Linked sigils and transportation

Transportation (and any spell with two ends) works with **paired sigils that share a key mark**.

1. Draw the **anchor sigil** on a surface (the destination, or the source).
2. Draw the **activation sigil** elsewhere, containing the same key mark.
3. Activating one opens a link to the other.

The interesting part is that **the quality of the match is the spell logic**:

- **Key mark mismatch** (the two key marks don't closely match): the link is weak or fails. Past some error, you arrive *near* the target, offset in the direction of the mismatch.
- **Skewed destination sigil**: you arrive tilted or facing the wrong way, or offset along the skew.
- **Gap in the destination sigil**: part of what you send "leaks." Mild: you lose momentum, drop held items, or take a little damage. Severe: you're spat out somewhere nearby.
- **Size of the sigils**: sets what can pass through (just the caster, the caster plus companions, or objects too).
- **Distance and fuel**: longer links cost more of the spatial resource (Section 12). If the two ends are in different rooms, each room pays its share, so a link fails if either room is drained. That stops one sigil pair from covering the whole map.
- **Enemies can use your links** if they reach an armed sigil, or **cut them** by scuffing one end.

### Traps pay when triggered

**Decision:** Placing a trap costs nothing from the room. The trap draws its full cost at the moment it fires. What that means in play:

- **Traps are cheap to set up, uncertain to fire.** If the room's resource is drained by the time the trap goes off, the trap weakens or fizzles. A fire trap set early in a fight may be useless if you spent all the heat on fireballs.
- **Planning matters.** Players who set traps have a reason to *save* a category's resource, or to cast other categories while waiting. That supports the goal of rotating spell types.
- **Enemies can disarm traps without touching them.** An enemy mage who drains the room's heat has made every fire trap in it harmless. This is a great tactic for smart enemies, and a puzzle tool for designers.
- **Trap quality still affects cost.** A clean trap sigil fires efficiently. A leaky one takes more than its effect is worth, at the worst possible moment.
- **Readability:** Armed traps should show whether they could fire right now, for example by glowing steadily when the room has enough of their resource and flickering when it doesn't.
- **Traps work across rooms.** A trap can fire while the caster is in a different room. It draws from the room it sits in, not the caster's room. That opens up tactics like trapping a corridor, retreating, and setting it off by command from the next room, or using a linked activation sigil drawn somewhere safe.

### Other trap design questions

- **Can enemies see traps?** Maybe faintly, with mage sight, or by the residue they leave. Drawing quality could affect visibility: a clean, tight trap sigil is harder to spot.
- **How many armed sigils can a caster sustain?** Since placement is free, something else must stop players from covering a room in traps. Options: a hard cap per caster, ink limits (Section 12), or traps that fade after a while.

---

## 11. Interpreting New Sigils (Emergent Spell Design)

The goal: **the engine should understand sigils nobody defined ahead of time.** The way to do that is to define a **language** (components with meaning, plus rules for combining them) and an **effect runtime** that builds spells from parts. Spells are never looked up by name.

### 11.1 Three layers of meaning

| Layer | What it is | Who defines it |
|---|---|---|
| **Vocabulary** | Known components (glyphs, rings, runes, marks), each with a meaning and a set of parameters it controls | Designers, in data |
| **Grammar** | Rules for how components combine based on their relationships (inside, attached, connected, counted, nested) | Designers, as general rules |
| **Geometry** | The continuous properties of the drawing (skew, size, count, angle, pressure, speed, quality) | The player's hand |

The engine never asks "is this the Fireball sigil?" It asks "there's a fire glyph inside a ring with a direction rune attached. What does that combination mean?" Then it builds the answer.

### 11.2 Vocabulary as roles

Each component plays a **role** in the spell description. Example roles:

- **Core (what):** the category glyph or glyphs: fire, frost, force, spatial, life, light. Sets which resource is used.
- **Vessel (how much):** containment rings. Set the power ceiling and stability. Ring quality limits everything inside.
- **Form (shape):** components that set delivery: arrow (projectile), line (beam), dome (ward), burst (area), anchor mark (surface-bound).
- **Vector (where):** direction runes. Set aim and trajectory. Their skew bends the spell.
- **Modifiers (extra properties):** spokes, ticks, dots, and secondary marks. Split, home in, pierce, bounce, delay, linger, chain.
- **Trigger (when):** timer, eye, pressure, key, command, or condition marks (Section 10).
- **Link (to what):** key marks and connecting lines between sigils.

### 11.3 Grammar as general rules

Rules are written once and apply to *any* combination. Examples:

- **A core inside a vessel** makes a spell. A core outside any vessel is unstable: it casts, but it leaks heavily.
- **Two cores in one vessel** combine. Combination rules come from category pairings: fire plus frost might cancel into steam, or force plus fire might give an explosive blast. Pairs without a defined rule produce a "raw blend" whose properties average the two.
- **Count carries meaning.** Three spokes means three of something (projectiles, bounces, pulses).
- **Spatial position carries meaning.** A modifier on the vector side of the sigil affects the flight. A modifier on the opposite side affects the impact.
- **Angle carries meaning.** The spread between spokes sets the spread of a split.
- **Nesting multiplies.** Each extra ring amplifies power but raises cost and difficulty.
- **Connected sigils chain.** A line from one sigil to another passes the output of the first into the second (a projectile that becomes a trap where it lands, for instance).

### 11.4 Unknown marks still mean something

Players will draw shapes nobody designed. Instead of discarding them, the engine describes them by geometry and gives them **traits**:

| Shape trait | Suggested meaning |
|---|---|
| Sharp, angular, pointed | Aggressive: piercing, cutting, fast |
| Round, smooth, closed | Containing: protective, stable, lingering |
| Spiral | Rotation, vortex, delay, pull |
| Radiating lines | Spreading: area, burst, detection |
| Zigzag | Erratic: chaining, bouncing, crackling |
| Symmetric | Stable, balanced |
| Asymmetric | Biased toward the heavier side |
| Open, unclosed | Leaking, releasing, outward |

So an unknown spiky mark attached to a fire sigil might make the fire more piercing, even though no designer wrote "spiky fire." Unknown marks should usually have **weaker** effects than designed vocabulary, so learning the real language stays worthwhile.

### 11.5 The effect runtime: building spells from parts

For interpretation to matter, the game must be able to **produce** any combination at runtime. The effect side works like the parsing side: it's a set of building blocks, not a list of finished spells.

- **Carriers**: projectile, beam, cone, area, wall, aura, surface effect, teleport link.
- **Payloads**: the category's effect on what it touches (burn, chill, push, heal, illuminate, displace).
- **Behaviors**: split, home, bounce, pierce, linger, delay, chain, orbit.
- **Parameters**: speed, size, duration, strength, spread, stability, plus the numbers from the drawing.

A spell description from stage 6 is just "carrier + payload(s) + behaviors + parameters + trigger." Visuals and sound are built the same way: layered by category, shaped by carrier, distorted by flaws. Systemic games that use world-wide rules instead of scripted interactions (see Section 18) are good models for this approach.

### 11.6 Guardrails for emergence

Open-ended systems can break a game. Ways to keep it fun:

- **Cost scales with complexity.** Every component adds resource cost (Section 12). Huge, stacked sigils are possible but drain the area fast.
- **Difficulty scales with complexity.** More parts means more chances for flaws, and the vessel's quality limits everything inside.
- **A power budget.** Each spell's total effect has a cap based on vessel quality and available fuel. Adding modifiers *spreads* power instead of only adding it: three projectiles each do about a third of the damage of one.
- **Instability as a natural limit.** Contradictory or overloaded sigils don't get blocked. They become unstable, unpredictable, or self-damaging. Players learn the limits by experimenting, which fits the fiction.
- **Automated stress testing.** Generate thousands of random valid sigils, run them through the interpreter, and flag anything that breaks the power budget, crashes, or looks degenerate.
- **A discovery journal.** When a player invents a sigil that works, the spellbook records it, maybe with a generated name. Players can study, re-inscribe, and share it. Inventing spells becomes a rewarding part of the game.
- **Designers can still hand-author.** Signature story spells can be exact recipes with special effects. The engine just recognizes "this structure is the famous one" and adds flourishes, but the same rules still apply underneath.

---

## 12. Energy: Environmental Resources and Depletion

### The model

- **Each spell category draws from one or more matching resources in the environment.** Example mappings (all placeholders):

| Category | Resource(s) drawn | Rich sources |
|---|---|---|
| Fire | Ambient heat | Torches, lava, sunlight, burning objects |
| Frost / water | Moisture | Rivers, rain, fog, wet stone |
| Force / earth | The Surge in the ground | Near Surge veins and deposits |
| Air / wind | Moving air | Open heights, storms, drafts |
| Light | Light | Daylight, glowing crystals, lamps |
| Life | Living growth | Forests, gardens, moss |
| Spatial (transport) | Surge ley lines | Ancient sites, vein crossings |
| Combined spells | Each of their cores' resources | Wherever both are present |

- **Each room is one resource pool.** The resource "area" is simply the room the player is in. Every room holds its own amount of each resource. Spells cast in the room drain that room's pools, not a personal mana bar.
- **A room's starting amounts come from what's in it.** A forge room is rich in heat. A flooded cellar is rich in moisture. A dark vault has almost no light. Designers can set amounts per room by hand, or derive them from the room's contents (count the torches, the water, the plants, the Surge veins).
- **Each spell takes an amount** set by its category, complexity, size, and power.
- **When a resource is fully depleted in a room, spells of that category can't be cast there** until it recharges. You can still cast other categories, or move to another room.
- **This encourages variety.** An encounter becomes a rotation: open with fire, switch to force while the heat recovers, bring in frost, come back to fire.

### Why rooms work well as a starting point

- **Simple to build and test.** One number per resource per room. No fluid simulation, no grid.
- **Easy for players to understand.** "This room is out of heat" is clear. Players don't have to read invisible gradients.
- **Good for encounter design.** Each room can be tuned like a level: a fire-rich arena, a room with almost no light, a room where one resource is missing entirely to force creative play.
- **Natural fit for VR.** Room-scale play, physical walls, doors as clear boundaries.

### Room rules to decide

- **What counts as a room?** Designer-placed volumes are the simplest answer. Large halls could be split into several "rooms" if they need more than one pool.
- **Do rooms connect?** **Decision for now: no.** Each room is fully separate. A later refinement could add a small leak between connected rooms, for example a slow trickle through open doorways, so a drained room recovers a little faster next to a full one. Keep it small enough that it never replaces natural recovery or residue striking.
- **Which room pays?** The default is the room the player is in. Exceptions: a trap pays from the room it sits in when it fires (Section 10), and a transport link charges both rooms it connects.
- **What about spells that cross rooms?** A fireball cast in one room that flies through a doorway is paid for by the room it was cast in. Its residue lands in whichever room it hits.

### Looking ahead: open world

In open areas, the plan is that resources effectively stop being a limit: the outdoors is vast, so the pools never meaningfully run dry. That keeps outdoor exploration free and makes interiors (dungeons, ruins, buildings) the place where resource management matters. If more tension is wanted outdoors later, the world could be split into large invisible zones that work like very big rooms, or a few special outdoor places (a dead zone, a storm) could have limited pools.

### How drawing quality affects cost

- **Clean sigils are efficient.** Less energy is wasted, so you get more spell for the same drain.
- **Leaky sigils waste energy.** A gap pours energy out, draining the room *faster* than the spell is worth.
- **Big sigils draw more**, giving bigger effects but emptying the room quickly.

### Recharging

| Recharge route | How it works | Design purpose |
|---|---|---|
| **Natural recovery** | A drained room slowly refills toward its starting amount | The baseline rhythm of an encounter |
| **Sources in the room** | A torch, a fountain, or a Surge vein makes its resource recover faster in that room. Destroying or putting out a source slows recovery | Makes the room's contents tactical |
| **Striking residue** | Spell energy soaks into whatever it hit. Striking that object (melee, a thrown object, a force spell) disperses the residue back into the air, refilling the room | Rewards mixing melee and magic, and creates aggressive play: you go *to* what you hit |
| **Environmental changes** | Setting a fire *creates* heat. Breaking a water pipe adds moisture. Clearing clouds adds light | Spells and actions that feed other spells. Combos across categories |
| **Defeated enemies** | Enemy mages and magical creatures release stored energy when defeated | Pace-setting reward |

### Residue in more detail

- **Where it collects:** whatever the spell's energy ended up in: the wall the fireball hit, the enemy it burned, the boulder the force blast struck.
- **How much:** a share of the spell's cost. Optionally, cleaner spells leave *less* residue (they convert more energy into effect), so sloppy casters get a bigger refund from striking. That's a nice comeback mechanic.
- **What releases it:** a physical blow, another spell, or decay over time. The release could be a small burst that also has a minor effect (sparks from a heat-soaked wall, a shimmer of frost).
- **It's visible.** Residue glows faintly or shimmers in the spell's color, so players can see what to strike.
- **Enemies can use it too.** An enemy mage might shatter the residue in a wall you hit to fuel *their* spells. Resources are shared.

### Depletion changes the world (optional, but strong)

Draining a resource could visibly change the environment:
- Draining heat → frost forms, breath turns visible, torches gutter.
- Draining moisture → puddles evaporate, plants wilt.
- Draining light → the room dims.
- Draining the Surge → cracks dull and the ground goes gray.

This makes resource levels readable without UI, and creates tactical side effects: drain the light to hide, drain moisture to dry a flooded path.

### Readability

- **Mage sight**: a toggle or passive overlay that shows how much of each resource the room has left, plus residue glows.
- **Room gauge (optional)**: a small diegetic display, such as markings on the caster's gauntlet or book, showing the current room's levels.
- **Tool feedback**: the nib or ink trail dims or sputters when drawing a category whose resource is low in the room, *before* the player commits.
- **Partial casting rule**: decide whether a spell that doesn't have enough fuel fails completely or casts at reduced power using whatever is left.

### Does ink still matter as a resource?

Architect Ink becomes the medium, not the fuel. Options:
- **No ink cost**: ink is unlimited, and all limits come from the environment. Simplest.
- **Small ink supply**: ink limits *how much you can draw* (spellbook pages, surface sigils), separate from how much energy is available. Refill at Surge veins.
- **Ink type as a loadout**: different inks change tolerances, and maybe even let you draw from a resource more efficiently.

---

## 13. Mapping Deviations to Spell Behavior

The menu below applies to any component in its role. Each category can choose which deviations it cares about most, which gives schools distinct personalities.

### Global / per-component mappings

| Drawing feature | Suggested spell effect |
|---|---|
| **Skewed to the right** | Fires angled right, proportional to the skew |
| **Shear** | **Curves** (a hook or slice) instead of angling |
| **Rotation within the frame** | Spin on projectiles, sweep direction on beams |
| **Plane tilt (air sigils)** | Main aim direction, if aiming by the drawing plane is intentional |
| **Larger** | Bigger area or radius, higher resource drain, longer draw time |
| **Smaller** | Tighter, faster, more focused, lower ceiling |
| **Stretched horizontally / vertically** | Wide cone or wave / tall wall or longer range |
| **Off-center** | Spell starts from an offset point |

### Quality mappings

| Drawing feature | Suggested spell effect |
|---|---|
| **Low residual error** | Higher power, better efficiency |
| **High residual error** | Lower power. Past a threshold, a **fizzle** |
| **Tremor / jitter** | Wobbly projectiles, flickering beams, weak spots in wards |
| **Gap in a ring** | Energy **leaks** from the gap's direction: splash, recoil, extra drain |
| **Overshoot at intersections** | Stray sparks or small secondary effects |
| **Asymmetry** | Uneven effects (a ward stronger on one side) |
| **Inconsistent pressure** | Intensity pulses or stutters |
| **Stray marks** | Treated as unknown components (Section 11.4). They may add side effects |

### Motion mappings

| Drawing feature | Suggested spell effect |
|---|---|
| **Fast strokes** | Higher velocity and volatility |
| **Slow strokes** | Stable and precise, less raw power |
| **Hesitation** | Delay or stutter on release |
| **Heavy pressure** | More strength, more drain |
| **Brush tilt** | "Edge" vs "flat" quality: piercing vs blunt |

### Structural mappings

| Drawing feature | Suggested spell effect |
|---|---|
| **Clockwise vs counterclockwise** | Inverted polarity: push vs pull, harm vs heal |
| **Correct stroke order** | Bonus stability or efficiency |
| **Wrong stroke order** | The spell **mutates** into a related variant |
| **Mirrored sigil** | Reverse effect or a deliberate counter-spell |

### How flaws combine

- Keep effects **separable** so players can diagnose one problem at a time.
- Use **smooth curves**, not hard cutoffs. Power falls off gradually, then drops near the fizzle threshold.
- Have a **"perfect" plateau** within a small tolerance, so perfect is achievable.
- Add **masterwork bonuses** at very high accuracy: a special visual, a chain effect, reduced drain.

---

## 14. Feedback: Making the Logic Visible

### While drawing
- **Ghost guides** for known components, fading as skill grows.
- **Ink glow** that shifts with live accuracy.
- **Haptic snap** when a stroke lines up with a structural line, and a **contact buzz** on surfaces.
- **Resource sputter**: the ink dims if the category's resource is low in the room.

### At cast time
- The sigil visibly **deforms into the spell**: a skewed sigil launches leaning, and leaks spray from the gap.
- Short visual **quality stamps** ("Clean," "Leaking," "Unstable," "Masterwork").
- **Armed sigils** pulse faintly so the caster knows they're live.

### After casting
- **Sigil breakdown** in practice mode: your drawing over the ideal, flaws highlighted, each linked to the property it changed.
- **Interpretation readout** for new sigils: "Fire core, ring vessel, three spokes → split ×3, unknown spiral → delay." This teaches players the language through their own experiments.
- **Replay** from the side to reveal depth wobble.
- **A practice space** (a dojo or study) with a resource-rich environment and dummies.
- **Training mode** (Section 22): the correct sigil is displayed in front of the player to trace, then gradually taken away.

### Progression
- Early game: wide tolerances, heavy guides, a small vocabulary.
- Players learn **new components** (from NPCs, ruins, scrolls, experiments) instead of new spells.
- Upgrades reduce *assistance* while raising the *ceiling*.
- An optional "hardcore calligrapher" mode.

---

## 15. Fairness, Comfort, and Accessibility

- **Arm fatigue:** Keep combat sigils small. Surface drawing against real objects, and the spellbook, give the arm a rest.
- **Handedness:** Support left-handed casters. Decide whether mirroring is automatic or a deliberate mechanic, and make sure it doesn't punish lefties by accident.
- **Body size:** Normalize sigil size to the player's calibrated reach.
- **Tremor and motor accessibility:** An assist mode with a higher noise floor, heavier smoothing, and a wider perfect plateau, while still letting deliberate skew aim.
- **Seated play:** Every sigil should be drawable seated. Surface sigils need reachable surfaces or a "pull surface closer" option.
- **Spellbook as an accessibility tool:** Preparing sigils at rest, without time pressure, helps players who struggle to draw fast.
- **Non-VR fallback:** A pen tablet, mouse, or gamepad can feed the same pipeline. Also useful for development.
- **Per-device calibration** so nobody is penalized for their hardware.

---

## 16. Technical Risks and Considerations

| Risk | Notes / mitigations |
|---|---|
| **Jitter mistaken for error** | Noise floor, adaptive filtering, per-device calibration. The biggest risk to the feel. |
| **Intentional vs accidental deviation** | Decide which inputs are *aim* and which are *flaws* (see the open questions). |
| **Surface drawing reliability** | Contact detection near edges, corners, thin objects, and moving objects. Unrolling curved surfaces for fair measuring. |
| **Moving and destructible surfaces** | Sigils must follow their objects, survive physics, and update when the surface breaks. |
| **Tracking occlusion** | Drawing low on floors or behind the body can lose tracking. Allow reaching with an extended "brush" or pulling surfaces closer. |
| **Many armed sigils** | Lots of live traps and wards means many trigger checks. Use efficient spatial checks and caps per caster. |
| **Room boundaries** | Rooms make resources cheap to simulate (one value per resource per room), but the edges need care: doorways, large halls, players standing on a threshold. Use clear designer-placed room volumes with a little overlap tolerance. |
| **Emergent spell bugs** | Unexpected combinations can produce degenerate or broken spells. Power budget, instability rules, and automated random-sigil testing. |
| **Determinism (multiplayer)** | The server should evaluate sigils, own each room's resource pools, and send resulting spell descriptions. Simpler and safer. |
| **Cheating** | Scripted perfect drawings in PvP. Server-side evaluation, human-motion plausibility checks, rate limits. |
| **Component confusion** | Glyphs that look alike get mixed up. Design the vocabulary for distinctness and test with the recognizer early. |
| **Tuning explosion** | Vocabulary × grammar × parameters × resources is a lot. Keep everything data-driven (Section 17). |

---

## 17. Tooling You'll Want

- **Stroke recorder and library**: save every playtest drawing with its interpretation and result.
- **Replay sandbox**: re-run recorded sigils after changing a rule and compare.
- **Debug overlay**: live parse tree, transforms, residuals, per-component scores, the current room's resource levels, residue.
- **Vocabulary editor**: designers define components (shape, role, parameters, which deviations matter) as data.
- **Grammar rule editor**: combination rules and category pairings as data.
- **Tolerance curve assets**: "how much skew = how much aim offset," editable as curves.
- **Room resource tools**: set each room's starting levels and sources. Graph drain and recharge over time during playtests.
- **Random sigil generator**: stress-test the interpreter and effect runtime for broken combinations.
- **Heat maps**: where playtesters commonly fail on each component, and which resources they run dry on.
- **Discovery analytics**: which invented sigils players create and use most. Good ideas may become official vocabulary.

---

## 18. Suggested Prototyping Path

1. **Paper prototype.** Draw sigils on paper and talk through the grammar. Track resource tokens on a map with coins to feel the depletion rhythm.
2. **2D desktop prototype.** Parsing, measuring, interpretation, and a simple effect runtime with debug visuals. Prove the *language* is fun before VR.
3. **Resource sandbox.** A single room with resource pools, depletion, recharge, and residue striking. Add triggered traps to test pay-on-trigger. Test whether rotating categories feels good or annoying.
4. **VR capture test.** Air drawing and surface drawing, no spells. Study jitter, fatigue, and how people hold the controller.
5. **VR vertical slice.** Three categories, a projectile type and a trap type, a timer and a proximity trigger. Full pipeline.
6. **Linked sigils.** Transport between two surfaces. Test whether match quality → arrival offset feels fair.
7. **Emergence test.** Hand playtesters the vocabulary with no spell list. See what they invent, what breaks, and whether results make sense to them.
8. **Spellbook.** Preparation, page limits, torn-page placement.
9. **Accessibility and comfort pass.** Earlier is better than later.

### Playtest questions
- Can players tell *why* a spell went wrong without being told?
- Do flaws feel like *their* fault or the *game's*?
- Do players naturally rotate categories, or do they feel blocked and frustrated?
- Do players notice and use residue striking without a tutorial prompt?
- When players invent a sigil, does the result match what they expected? If not, can they understand the difference?
- Do skilled players use "flaws" on purpose (skewing to curve a shot, mismatching a link to land beside a target)? That's the sign the system works.

---

## 19. Open Design Questions

- **How does the player aim?** Through the drawing plane, head or gaze, a release flick, or only how the sigil is drawn? For surface sigils, the surface decides the facing, so what adjusts it?
- **Is skew always a flaw, or sometimes a technique?** One answer: skew in the vector rune is a technique, and skew in the vessel is a flaw.
- **Does stroke order matter?** Realistic and deep, but harder to learn.
- **Draw then release, or fire on the last stroke?** A release gesture adds intent and could add force and direction.
- **How many armed sigils can one caster keep?** Hard cap, upkeep, or decay?
- **How fast do rooms recharge?** It sets the tempo of every fight.
- **How does a caster fire a trap from another room?** Only by caster command and linked activation sigils, or do proximity and timer traps also keep working once the caster leaves? (Suggested: all triggers keep working.)
- **How big should the eventual room-to-room leak be,** and should it depend on open doors?
- **Do enemies share the same resource pools?** Shared pools create strong tactics but make balance harder.
- **How open should emergence be?** Fully open with guardrails, or open within designer-approved combinations, with unknowns giving only small effects?
- **Can sigils be shared between players?** Copying a friend's invention from their spellbook could be a social feature.
- **What happens at catastrophic failure?** A harmless fizzle, a comedic backfire, or real danger to the caster?

---

## 20. Prior Art and Reference Material

### Games with drawn or gesture magic
- **Arx Fatalis**: rune drawing with the mouse to cast spells
- **Black & White**: gesture-drawn miracles
- **Okami**: the Celestial Brush, drawing onto a paused world
- **The Wizards** (VR): hand-gesture spellcasting
- **Waltz of the Wizard** (VR): physical, playful VR magic

### Games with composable or systemic magic (for the emergence goal)
- **Magicka**: spells built by combining elements, with interactions between them
- **Noita**: wands built from spell components that modify each other in sequence
- **The Legend of Zelda: Breath of the Wild / Tears of the Kingdom**: world-wide rules ("chemistry") instead of scripted interactions

### Art and visual inspiration
- **Calligraphy and sumi-e brush theory**: stroke order, pressure, and speed as expression
- **Real-world sigil and seal traditions** in art and folklore, for visual language inspiration

(The technical references are now in Section 21, organized by pipeline stage.)

---

## 21. Technical Starting Points

Resources to read, study, or build on for each part of the engine, in pipeline order. Most are free. Links were checked in November 2026. Version numbers change often, so always check the current docs.

### 21.1 Choosing an engine and VR layer

Any major engine can do this. The deciding factors are your team's experience and which headsets you target. Whatever you pick, build on **OpenXR**, the cross-vendor standard, so you aren't locked to one headset maker.

| Engine | VR starting point | Notes for this project |
|---|---|---|
| **Unity** | [XR Interaction Toolkit](https://docs.unity3d.com/Manual/com.unity.xr.interaction.toolkit.html) | Component-based VR interaction with cross-platform controller input (Meta Quest, OpenXR, and others) and an XR Device Simulator for testing without a headset. The largest VR community and the most VR samples. Open Brush (below) is also Unity-based. |
| **Unreal Engine** | Built-in OpenXR support and the VR template | Strong visuals. The [Gameplay Ability System](https://dev.epicgames.com/documentation/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system) is a natural fit for the effect runtime (see 21.7). |
| **Godot** | [Godot XR Tools](https://docs.godotengine.org/en/latest/tutorials/xr/introducing_xr_tools.html) | Free and open source. XR Tools covers basic VR mechanics (locomotion, object interaction, UI) and works with OpenXR and WebXR. Smaller ecosystem, but full control. |

### 21.2 Capture: drawing in VR

- **[Open Brush](https://openbrush.app/)**: a community-led, open-source continuation of Google's Tilt Brush, a room-scale 3D painting app. Its [source code](https://github.com/icosa-gallery/open-brush) is Apache-2.0 licensed and built in Unity. The best real-world reference for VR stroke capture: brush tip placement, stroke smoothing, guide planes, and rendering ink trails. Study how it handles all of these.
- **Arora et al., "Experimental Evaluation of Sketching on Surfaces in VR" (CHI 2017)**: [paper page](https://research.autodesk.com/publications/experimental-evaluation-of-sketching-on-surfaces-vr). Its key finding is that the lack of a physical drawing surface is a major cause of inaccuracy in VR drawing, and that the effect depends on the surface's orientation. It also found that visual guides improve accuracy but can make strokes look worse. Essential reading for tolerances and for deciding between air sigils and surface sigils. The study's data and analysis code are [on GitHub](https://github.com/rarora7777/vrsketchingstudychi17).
- **Arora & Singh, "Mid-Air Drawing of Curves on 3D Surfaces in Virtual Reality" (2021)**: [arXiv](https://arxiv.org/abs/2009.09029). Studies how to project mid-air strokes onto 3D surfaces. Directly relevant to drawing sigils on walls, pillars, and curved objects.
- **Your engine's haptics docs**: for contact buzzes, ink-flow texture, and snap pulses.

### 21.3 Clean-up: filtering noise

- **The 1€ Filter** (Casiez, Roussel & Vogel, CHI 2012): [project page](https://cristal.univ-lille.fr/~casiez/1euro). A first-order low-pass filter with an adaptive cutoff: it removes jitter at low speeds and reduces lag at high speeds. The page links verified implementations in many languages, plus an interactive demo. Meta's Interaction SDK for Unity already includes a One Euro filter interface. Start here for every tracked point.
- **Ramer–Douglas–Peucker simplification**: a classic way to reduce a stroke to its essential points. Useful for detecting corners and simplifying shapes before parsing.
- **Arc-length resampling**: covered in the $1 recognizer paper (below). This is how you make fast and slow strokes comparable.

### 21.4 Parse: recognizing components

- **The $-family recognizers** ($1, $N, $P, $P+, $Q, Protractor): [project site](https://depts.washington.edu/acelab/proj/dollar/index.html). Simple 2D gesture recognizers built for rapid prototyping, with JavaScript and C# source, pseudocode, and the papers, under a BSD license. **$P** treats gestures as point clouds and ignores stroke number, order, and direction, which makes it good for generous component recognition. **$Q** is a much faster version of $P for low-power devices like standalone headsets. The $P paper includes a "cheat sheet" for choosing between them.
- **LADDER** (Hammond & Davis, IJCAI 2003): [paper](https://groups.csail.mit.edu/mug/pubs/Hammond2003Ladder.pdf). A language for describing how sketched diagrams are built from shapes and constraints, so recognizers can be generated from descriptions. It builds shapes hierarchically (an arrow is three lines). **This is the closest academic match to the sigil grammar**: components plus spatial relationships, defined as data. Hammond's later work on perception-based LADDER is also worth reading.
- **Sketch recognition for diagrams** more broadly (flowcharts, circuit diagrams, UML sketches). Search for "sketch understanding" and "diagram recognition." These systems solve the same "what parts, how arranged" problem.
- **The Quick, Draw! dataset**: [overview](https://quickdraw.withgoogle.com/data) and [GitHub](https://github.com/googlecreativelab/quickdraw-dataset). About 50 million drawings in 345 categories, stored as timestamped vector strokes, so stroke order is preserved. Not sigils, but useful for testing recognizers on messy, real human drawing, and as a model for how to store your own stroke recordings.

### 21.5 Measure: alignment and error

- **Procrustes analysis**: finds the best rotation, scale, and translation between two shapes. Any linear algebra or scientific library will have it. For example, SciPy's documentation on Procrustes and on orthogonal Procrustes is a clear explanation. Search "generalized Procrustes analysis" to go further.
- **Affine fitting / least-squares transforms**: the extension that also captures skew and stretch. This is what turns "the sigil leaned right" into a number.
- **The Kabsch algorithm**: the 3D rotation-alignment version. Useful for fitting the drawing plane of air sigils.
- **Plane fitting** (least squares or principal component analysis): to find the best-fit plane for an air sigil.
- **Curve distance measures**: **Fréchet distance** (good for ordered strokes: "a person walking a dog" on two paths), **Hausdorff distance** (worst-case gap between two shapes), and **Dynamic Time Warping** (compares strokes drawn at different speeds; the $-family site has a C# version).
- **Shape descriptors** for unknown marks (Section 11.4): convexity, circularity, corner count, symmetry, curvature histograms. Look under "2D shape descriptors" in computer vision textbooks or OpenCV's contour analysis docs.

### 21.6 Optional: machine learning

Not needed for a first prototype, but useful later for recognizing components more forgivingly:

- **On-device inference**: Unity's [Sentis](https://docs.unity3d.com/Packages/com.unity.ai.inference@latest) (briefly renamed "Inference Engine") imports trained neural networks, including ONNX models, and runs them in real time on the player's own CPU or GPU. Meta documents running it on Quest headsets. Unreal and Godot can run ONNX models through plugins or ONNX Runtime.
- **Training data**: training mode recordings, simulated sigils, and recorded playtest strokes (see Section 22), plus public sketch datasets like Quick, Draw! for pre-training.
- **Rule of thumb**: use ML to help *recognize* components, but keep *measurement and interpretation* rule-based, so behavior stays predictable and explainable to players.

### 21.7 Interpret and manifest: the effect runtime

- **Unreal's Gameplay Ability System (GAS)**: [overview](https://dev.epicgames.com/documentation/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system). A framework for abilities, with attribute sets that store and calculate values (including resources), gameplay effects that change actors, and gameplay tags. Its building-block design maps well onto carriers, payloads, behaviors, and room resource pools. The community [GASDocumentation](https://github.com/tranek/gasdocumentation) guide is widely used alongside the official docs.
- **Data-driven design in Unity**: ScriptableObjects (or similar data assets in any engine) for the sigil vocabulary, grammar rules, tolerance curves, and room resource settings. Designers can then add components without code changes.
- **Breath of the Wild's "chemistry engine"** (GDC 2017, "Change and Constant: Breaking Conventions with The Legend of Zelda: Breath of the Wild"). The technical director described the chemistry engine as a rule-based *state* calculator, as a physics engine is a rule-based *movement* calculator. The talk is free on GDC's YouTube channel. **The best design reference for making new combinations behave sensibly.**
- **"Exploring the Tech and Design of Noita"** (Petri Purho, GDC 2019): [GDC Vault](https://gdcvault.com/play/1025695/Exploring-the-Tech-and-Design), also free on GDC's YouTube. Covers emergent, simulation-driven gameplay and the glitches that come with it. Useful for the guardrails in Section 11.6.
- **Entity Component System (ECS) architecture**: building spells from composable components (carrier + payload + behaviors) fits naturally with ECS or component-based design in any engine.

### 21.8 Rooms and resources

- **Trigger volumes** in your engine (Unity colliders set as triggers, Unreal volumes, Godot Area3D) are the simplest way to define rooms and detect which room the player, a trap, or a residue-holding object is in.
- **Attribute / stat systems** (GAS attribute sets, or a simple custom data component per room) for each room's resource pools and recovery rates.
- **Event systems**: so "trap triggered," "spell cast," "residue released," and "room drained" can be broadcast to UI, visuals, audio, and AI.

### 21.9 Tooling and testing

- **Stroke recording format**: store strokes as timestamped vectors per stroke, the way Quick, Draw! does, plus pressure and orientation. Every later tool depends on this.
- **Engine debug drawing**: every engine can draw lines and shapes at runtime for the in-headset debug overlay (template fit, transforms, residuals, room levels).
- **Desktop simulation**: Unity's XR Device Simulator (or an equivalent mouse-driven mode) lets you test the pipeline without putting on a headset.
- **Property-based / fuzz testing**: search these terms for techniques to generate thousands of random valid sigils and automatically check the effect runtime for crashes and power-budget violations.

### Suggested first reading list

If you only read five things before prototyping:
1. The **$1 recognizer paper** and the **$P paper** (short, readable, with full pseudocode)
2. The **1€ Filter** paper and demo
3. **Arora et al. 2017** on VR sketching accuracy
4. **LADDER** (Hammond & Davis 2003) for the sigil-as-grammar idea
5. The **Breath of the Wild GDC 2017** talk for systemic interactions

---

## 22. Training Mode and Building the Dataset

### 22.1 Training mode

The correct sigil is displayed in front of the player, and they trace it. Training mode uses the same engine as real casting, so everything the player learns carries over.

**Stages of guidance.** Tracing alone teaches the shape but not the memory. A good drill takes the guide away step by step:

| Stage | What the player sees | What it teaches |
|---|---|---|
| **1. Trace** | The full sigil, at full strength, exactly where they should draw. An animated nib shows stroke order and direction. | Shape, order, direction, size |
| **2. Fade** | The guide fades as each stroke is drawn, or shows only the next stroke | Flow and rhythm |
| **3. Recall** | The sigil is shown for a few seconds, then hidden. The player draws from memory | Memory |
| **4. Freehand** | Only the sigil's name or meaning. No picture | Real casting conditions |
| **5. Pressure (optional)** | Freehand with a timer, moving targets, or distractions | Drawing under combat stress |

**Other ideas:**
- **Drill any surface.** Air canvas, a wall, a floor, the spellbook. Surface tracing helps players learn the physical feel of drawing against something.
- **Show the result.** After each attempt, overlay the attempt on the ideal sigil and show the flaw readout (Section 14), plus the spell that *would* have been cast.
- **Per-component drills.** Practice one component (a vessel ring, a direction rune, a timer mark) on its own before combining them.
- **Journal sigils.** Players can drill sigils they invented (Section 11.6), not only designed ones.
- **Free practice.** Training mode doesn't drain room resources, so players can drill without consequence.
- **Personal calibration.** The first trace sessions are a natural, invisible way to measure the player's reach, handedness, grip angle, and their headset's tracking noise.

### 22.2 Can training mode build the ML dataset?

**Yes, partly. It's a very good source of data, but it shouldn't be the only one, and some things still have to be defined by designers first.**

**Why it's useful:**
- **Free, accurate labels.** The game knows exactly which sigil and component the player was asked to draw, so every attempt comes with a label. During tracing, the game even knows which part of the ideal sigil each point of the drawing corresponds to.
- **Lots of data.** Players will drill sigils many times, and training mode exists anyway.
- **Real hands, real hardware.** It captures real human motion on the headsets players actually use.

**The catch: traced data is not casting data.** Tracing is slower, neater, and follows the guide's size, position, and stroke order exactly. Nobody is under pressure. A model trained only on traced drawings would learn what *neat* sigils look like and then struggle with the messy, fast, off-center sigils drawn in combat.

**How to handle it:**
- **Value the later stages most.** Recall, freehand, and pressure drills (stages 3 to 5) produce realistic drawings but still carry a known label, because the game asked for a specific sigil. That's the most valuable data the game can collect.
- **Tag every sample with its stage**, so you can weight or filter it. Trace data is still useful for calibration and for studying stroke timing.
- **Filter mislabeled attempts.** Sometimes players draw the wrong thing or give up halfway. Discard samples where the attempt clearly doesn't match the prompt (for example, when a simple template recognizer strongly disagrees, or the quality score is extremely low).
- **Use real casts too, carefully.** Normal gameplay casts have no prompt, so they have no guaranteed label. When the recognizer is very confident, those casts can be added as provisional labels. This is often called *pseudo-labeling*. Review them before trusting them.

**What has to be defined ahead of time:**
- **The vocabulary and the ideal forms.** Designers must define every component and what its correct shape is. Training mode needs these to display the guide, and the engine needs them to judge quality.
- **But not every spell.** Because the engine interprets sigils by their components (Section 11), the dataset is about *components*, not spells. A newly invented sigil needs no new training data, as long as it's made of known components. Only a brand-new component needs new data.

**The chicken-and-egg problem.** You need recognition working *before* you have players to collect data from. Suggested order:

1. **Templates only.** The $-family recognizers work with one or a few examples per component, so recognition can work on day one with no dataset at all.
2. **Simulated sigils** (22.3) to test the pipeline and give an ML model its first training set.
3. **Team and playtester sessions** in training mode, especially stages 3 to 5.
4. **After launch (optional):** opt-in data from players' training sessions.

### 22.3 Simulated sigils with slight inaccuracies

**Yes, and it's a well-established technique.** Generating synthetic drawings from a small number of real or ideal examples is common in gesture and handwriting recognition. One study (Taranta et al., UIST 2016) found that training recognizers with synthetic samples significantly improved accuracy. Research based on the Kinematic Theory of rapid movements (Leiva, Martín-Albo, Plamondon and colleagues) goes further and generates strokes that move like real human strokes, including realistic speed.

**Layers of simulated error.** Build simulated sigils by applying controlled flaws to the ideal form, one layer at a time:

| Layer | What it simulates |
|---|---|
| **Whole-sigil transforms** | Rotation, skew, scale, stretch, off-center placement |
| **Smooth local warps** | Gently bent lines, slightly wrong proportions |
| **Tremor** | Small, fast wobble like a shaky hand |
| **Tracking noise** | Jitter matching each headset's measured noise profile |
| **Stroke errors** | Gaps where a ring should close, overshoot and undershoot at intersections, an extra stray mark, a missing short stroke, swapped stroke order, reversed direction |
| **Motion** | Different speed profiles, hesitations, pressure variation |
| **3D effects (air sigils)** | Depth wobble, a tilted drawing plane |
| **Surface effects** | Projection onto curved or uneven surfaces |

**The biggest bonus: exact ground truth for measurement.** When you apply a 12° skew to a simulated sigil, you know the answer is 12°. So simulated sigils are more than ML training data. They're **automated tests for the measuring stage** (Section 9): does the engine measure 12°? Does it find the gap you added? Does it ignore the tracking noise you added? This may be even more valuable than the ML use.

**Limits of simulated data:**
- **The flaws are your guesses.** Real people make errors in specific, connected ways: rings that don't close at the *end* of the stroke, drift as the arm tires, worse accuracy on vertical planes. Random flaws won't capture all of that.
- **The fix is a loop:** use real training-mode recordings to measure how real players actually make mistakes, then tune the simulator to produce flaws with the same patterns. As you collect more real data, the simulated data gets more realistic.
- **Always test on real data.** Train on a mix of simulated and real sigils, but measure accuracy only against real human drawings that the model never saw.
- **Simulate non-sigils too.** Generate scribbles and random marks so the recognizer learns when to say "this isn't a known component" and hand the mark to the unknown-mark interpreter (Section 11.4) instead of forcing a match.

### 22.4 One rule to protect the design

**Collected data should improve *recognition* (what did the player draw?), never the *definition of correct* (how good was it?).** If player data were allowed to shift the ideal forms, the average player's habitual lean would slowly become "correct," and skew would stop steering spells. The ideal forms stay designer-defined. Per-player calibration (reach, handedness, tracking noise) is fine, and a stronger personal calibration could be an opt-in accessibility setting, kept clearly separate.

### 22.5 Privacy

Hand-motion recordings can be personally identifying. If you ever collect stroke data from players outside your own team and testers, make it opt-in, explain what's collected, strip identifying details, and check the privacy rules on each platform you ship to.

### 22.6 References for this section

- Taranta et al., "A Rapid Prototyping Approach to Synthetic Data Generation for Improved 2D Gesture Recognition" (UIST 2016): [PDF](https://www.cs.ucf.edu/~jjl/pubs/uist2016-taranta.pdf)
- Leiva, Martín-Albo & Plamondon, "Gestures à Go Go: Authoring Synthetic Human-Like Stroke Gestures Using the Kinematic Theory of Rapid Movements" (ACM TIST): [DOI](https://doi.org/10.1145/2799648)
- Leiva, Martín-Albo & Plamondon, "The Kinematic Theory Produces Human-Like Stroke Gestures" (Interacting with Computers, 2017): [DOI](https://doi.org/10.1093/iwc/iww039)
- Maslych et al. (CHI 2023) on chaining data augmentation techniques for training neural gesture recognizers: [PDF](https://www.eecs.ucf.edu/~jjl/pubs/Mykola-CHI23.pdf)
- The $-family site (Section 21.4) also lists related gesture-analysis tools (GECKo, GREAT, GHoST, AGATe) alongside the recognizers.

---

## 23. Hardware Setup (Starting from a Vive Pro)

Your current setup is a good development rig for this project. Lighthouse tracking (the base-station system the Vive Pro uses) is laser-based and very precise, which matters a lot for judging drawings. Below is what you have, what to check, and what's worth adding.

### 23.1 What you already have

| Item | Role in this project | Notes |
|---|---|---|
| **Vive Pro headset** | Development and testing headset | Runs through SteamVR. HTC's own docs say to use the VIVE Console utility for PC VR and to set SteamVR as the "Current OpenXR Runtime" in SteamVR's developer settings. That makes it work with Unity, Unreal, and Godot through OpenXR. |
| **Base stations** | Tracking | **Check whether you have Base Station 1.0 or 2.0** (2.0 units are labeled "SteamVR Base Station 2.0"). The Vive Pro works with both, but you can't mix versions in one setup, and some accessories only work with 2.0. |
| **Vive wand controllers** | The first drawing utensil | Usable for prototyping. The analog trigger can act as ink flow and pressure, as described in Section 5. Unity's OpenXR package includes an HTC Vive controller profile. **Check which wands you have:** the original Vive wands only work with 1.0 base stations, while the Vive Pro-era wands work with 2.0. |
| **Link box and cables** | Connects the headset to the PC | The original Vive Pro uses its own link box and cable, not the Vive Pro 2 versions. |

### 23.2 The PC

The Vive Pro's published minimums are modest (a GTX 970-class GPU, DisplayPort 1.2, one USB 3.0 port, with a GTX 1070 class recommended). But **developing** is heavier than playing. You'll have the engine editor, the game running in VR, and debug tools open together. Practical suggestions:

- A noticeably stronger GPU than the recommended spec, if you can. The editor plus VR preview is demanding.
- **16 GB of RAM or more.** Engine editors use a lot of memory.
- A **free DisplayPort** output on the graphics card (many laptops lack one) and **spare USB 3.0 ports**. Each VIVE Tracker you add needs its own USB dongle.
- Windows 10 or 11, since SteamVR on Windows is the most reliable path for this headset.

### 23.3 Worth adding (in priority order)

**1. A pen tablet (cheap, high value).** For the 2D desktop prototype in Section 18, any pressure-sensitive drawing tablet is enough. It's the fastest way to build and test recognition, measurement, and interpretation before putting on a headset, and it doubles as the non-VR fallback input from Section 15.

**2. VIVE Tracker (3.0), one or two.** The most useful VR add-on for this project. It's a small, puck-shaped tracked device with a standard camera-mount thread, and it works with both 1.0 and 2.0 base stations and with the Vive Pro. Uses:
- **Track a real surface.** Mount a tracker on a table, easel, or wall board. The game then knows exactly where the real surface is, so drawing on the in-game surface means pressing against something solid. Section 7 and the Arora et al. study (Section 21.2) both point to physical surfaces making drawing far more accurate.
- **Track a real spellbook.** Attach a tracker to a physical book or clipboard so the player holds a real object while inscribing sigils.
- **Build a custom stylus.** Attach a tracker to a 3D-printed or hand-made quill or brush. The tracker has pogo-pin inputs that can carry button signals, which is enough for a simple pen-down button (pressure sensing would need custom electronics). This is optional, but it could make drawing feel much more like holding a pen.

**3. Valve Index controllers (optional).** They work with the Vive Pro and with both base-station versions. Their advantage is finger tracking and a grip strap, so the player can hold the controller more like a pen without gripping it tightly. Valve has moved on from the Index line, so you may need to buy these used. Treat them as a nice upgrade, not a requirement.

**4. A second development headset later (optional).** Many VR players today use standalone headsets with inside-out tracking (cameras on the headset rather than base stations). That tracking is usually noisier and can lose the controllers near the body or face. Before release, test on at least one headset of that kind, so your noise floor and tolerances (Sections 6 and 15) aren't tuned only for Lighthouse precision.

### 23.4 Space and setup tips

- **Standing space is enough.** Drawing sigils doesn't need full room scale. A clear area of about 2 × 2 meters lets you move, draw on a nearby physical surface, and test larger sigils.
- **Base station placement:** mount the base stations high, in opposite corners, angled down toward the area where you'll draw. Make sure your drawing hand stays in view of at least one station when you draw low on a floor or close to your body.
- **A physical drawing station:** a sturdy table or a wall-mounted board, ideally with a VIVE Tracker on it, gives you a repeatable test surface for surface sigils, training mode (Section 22), and calibration.
- **Avoid reflective surfaces** (mirrors, glass, glossy screens) in the play area. They can interfere with Lighthouse tracking.

### 23.5 Starter shopping list

| Priority | Item | Why |
|---|---|---|
| Have it | Vive Pro, base stations, wands, VR-ready PC | Enough to start building |
| High | Pressure-sensitive pen tablet | Fast 2D prototyping and a non-VR fallback |
| High | 1 to 2 VIVE Trackers (3.0) | Real drawing surfaces, a real spellbook, a custom stylus |
| Medium | Extra RAM or a GPU upgrade, if the editor plus VR feels slow | Development comfort |
| Optional | Valve Index controllers | More pen-like grip, finger tracking |
| Later | An inside-out-tracked headset | Testing tolerances on noisier tracking |

---

## TL;DR

Break every sigil into parts and relationships, not spell names. Measure how each part was drawn, and turn its lean, stretch, gaps, tremor, speed, and pressure into spell parameters. Combine parts with general grammar rules and build the effect from carriers, payloads, and behaviors, so new sigils still mean something. Let sigils sit on any surface or in a spellbook, and let triggers (time, movement, contact, linked sigils) be drawn components too. Fuel each spell category from a matching resource in the room. Traps pay only when they fire. Each room's pool drains as you cast, recovers over time, and comes back faster when you strike the residue your spells leave behind. Train players with a trace-then-recall mode, and use those sessions plus simulated, deliberately flawed sigils to build and test the recognizer. If players start inventing sigils, rotating schools mid-fight, and drawing "flawed" sigils on purpose, the engine is doing its job.