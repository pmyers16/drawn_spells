# The spell room

Four basic projectiles in a room full of crates and barrels, on the branch `spell-room`. Everything runs on physics. Earlier attempts (`living-ink`, `open-heart`) are untouched.

Play it: `cd spell-room && python3 -m http.server`, then open the address it prints. It loads three.js, the Rapier physics engine and one font from the web.

![A rock through a crate stack, fire spreading to a tower, a wave, and barrels dropped by a closed gravity well](figures/spell_room.jpg)

## Why

The spells in `open-heart` were animations. Nothing had mass, nothing collided and nothing could be affected, so they had no point beyond looking good. This version starts from the other end: a room where things have weight, and spells that can only act through that.

## The rule

**A spell never moves an object directly. It does one physical thing, and the room works out the rest.**

| Spell | Glyph | The one thing it does | What follows from that |
|---|---|---|---|
| **Fireball** | Sharp peaks | Pushes outward from a point and heats what it touches | Light things fly and heavy things barely stir. Stone gives cover. Dry wood catches, fire spreads, and burnt crates collapse |
| **Rock** | Closed shape with corners | Has mass and speed | Breaks or shoves things by momentum, and stays in the room afterward |
| **Wave** | Smooth waves | Is water, let go, moving | Carries crates and barrels, floats them, splits round stone, puts out fire, soaks wood so it won't light, then drains |
| **Gravity well** | A spiral | Accelerates everything nearby toward a point, light and heavy alike | Lifts a 9 kg box and a one-tonne block the same way, bends thrown rocks, drags in fireballs and water, and drops it all when it closes |

The seven cores had no gravity glyph (it was the compound Force and Span), so the spiral stands in for it here.

## Drawing still matters

- **What you draw** picks the spell, using the shape reader from `open-heart`. It has to be inside a ring.
- **How big** sets the size. A small rock is about 40 kg, a large one over 300 kg.
- **How briskly** sets the speed.
- The sigil then stays in your hand. Tap to throw it as often as you like. The dotted line is worked out from the same sums as the throw, before anything gets in its way. It doesn't account for an open gravity well.

## What is simulated

- **Solid things:** Rapier rigid bodies with real masses (crate 34 kg, barrel 42 kg, stone block 1050 kg). A crate or barrel breaks when one blow passes its toughness, and becomes boards that keep its motion.
- **Water:** a height and speed for each cell of a 96 by 96 grid, using shallow-water equations. Floating and pushing are worked out at four points on each object, so things tip and spin.
- **Heat:** each wooden thing has a temperature, a wetness and fuel. Burning things warm their neighbours, more so above them.
- **Only for show:** flames, smoke, dust, spray, and the bending of light round the well.

## Tests

`node tests/run.js` checks the physics without a screen: 21 of 21 pass. They cover things like stacks standing on their own, a bigger rock shoving a block further, cover from a blast, wet wood refusing to light, floating, and a rock curving past a well.

## Limits

- Water is a surface on the floor. It can't fall from a height, pour over a wall in a sheet, or fill a crate.
- Objects don't hold water back unless they are heavy stone.
- Things break into set pieces, not where they were hit.
- The strengths are tuned to feel readable. Masses are realistic, toughness and blast are not measured from anything.
- Other glyphs do nothing here yet. The page says so.
- Checked in desktop Chrome with software rendering, at desktop and phone sizes. Not on an iPad or a real graphics card.
