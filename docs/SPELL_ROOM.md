# The spell room

Four basic projectiles, each cast by drawing it, in a room full of crates and barrels, on the branch `spell-room`. Everything runs on physics. Earlier attempts (`living-ink`, `open-heart`) are untouched.

Play it: `cd spell-room && python3 -m http.server`, then open the address it prints. It loads three.js, the Rapier physics engine and one font from the web.

![A drawn star thrown through a stack, a ring of water hitting crates, and three peaks bursting over barrels](figures/spell_room.jpg)

## Why

The spells in `open-heart` were animations. Nothing had mass, nothing collided and nothing could be affected, so they had no point beyond looking good. This version starts from the other end: a room where things have weight, and spells that can only act through that.

## The rule

**A spell never moves an object directly. It does one physical thing, and the room works out the rest.**

| Spell | Glyph | The one thing it does | What follows from that |
|---|---|---|---|
| **Fireball** | Sharp peaks | Pushes outward from a point and heats what it touches | Light things fly and heavy things barely stir. Stone gives cover. Dry wood catches, fire spreads, and burnt crates collapse |
| **Rock** | Closed shape with corners | Has mass and speed | Breaks or shoves things by momentum, and stays in the room afterward |
| **Ring of water** | Smooth waves | Is water, thrown in the shape of the ring you drew | Shoves what the ring touches, leaves what's in the hole dry, breaks up on impact, puts out fire, soaks wood so it won't light, then runs down and pools |
| **Gravity well** | A spiral | Accelerates everything nearby toward a point, or away from it, light and heavy alike | Lifts a 9 kg box and a one-tonne block the same way, bends thrown rocks, drags in fireballs and water, and drops it all when it closes |

The seven cores had no gravity glyph (it was the compound Force and Span), so the spiral stands in for it here.

## The drawing is the cast

The first version of this room picked a spell from your drawing, then let you tap to throw it over and over. The drawing was only a menu. Now every cast is drawn, and the ink is used up when it goes.

1. Draw a ring over what you want to hit. It's the aim.
2. Draw a shape inside it. The ink turns into the thing itself: stone, flame, water or a dark point.
3. Tap inside the ring to let it go.

What you draw is what flies:

| In the drawing | In the room |
|---|---|
| The outline of a closed shape | The stone's real shape, for looks and for collisions. A star is a star. A long thin one flies point first, like a spear |
| The size of that outline | Its weight. Every rock gets the same push, so heavy ones are slower |
| Each peak | One ember, thrown the way that peak leans. Taller peaks make a bigger blast |
| The ring, when it holds waves | The water's own shape. A wobbly ring makes wobbly water |
| Each wave | More water |
| Turns of a spiral, and which way it's wound | More force. Inward pulls, outward pushes |
| A gap in the ring | Leaks power there and shoves the throw off line |
| A long line off the ring | Curves the flight to that side |
| Short ticks on the ring | Splits the spell |

The dotted line is worked out from the same sums as the throw, before anything gets in its way. A gap's push is left out of it on purpose. The four buttons at the bottom show a faint shape to trace. They don't cast anything.

## Why a ring and not a wave

A wave needs a sea behind it. In a room it was a puddle moving fast, it couldn't be aimed at anything off the floor, and its shape had nothing to do with the drawing. A ring can be aimed, has a hole that matters, and is already the first thing you draw.

## What is simulated

- **Solid things:** Rapier rigid bodies with real masses (crate 34 kg, barrel 42 kg, stone block 1050 kg). A crate or barrel breaks when one blow passes its toughness, and becomes boards that keep its motion.
- **Water in the air:** about 900 drops per ring, each with its share of the weight. A drop that hits something passes its push on, wets it and scatters.
- **Water on the floor:** drops that land join a 96 by 96 grid using shallow-water equations, where they spread, pool and drain.
- **Heat:** each wooden thing has a temperature, a wetness and fuel. Burning things warm their neighbours, more so above them.
- **Only for show:** flames, smoke, dust, spray, and the bending of light round the well.

## Tests

`node tests/run.js` checks the physics without a screen: 26 of 26 pass. They cover how drawings are read (a star, a spear, peak counts, spiral direction, gaps, tails, splits) and what the results do: a star-shaped stone colliding as a star, one ember per peak, the hole in a water ring staying dry, wet wood refusing to light, stacks standing on their own, and a well lifting light and heavy things alike.

The earlier version also tested cover from a blast, floating, and a rock curving past a well. That code is still here, but the new tests don't cover it.

## Limits

- Drops in the air don't push on each other, so a ring holds its shape by rule until it hits something.
- Water can't fill a crate.
- Objects don't hold water back unless they are heavy stone.
- Things break into set pieces, not where they were hit.
- The strengths are tuned to feel readable. Masses are realistic, toughness and blast are not measured from anything.
- Other glyphs do nothing here yet. The page says so.
- Checked in desktop Chrome with software rendering, at desktop and phone sizes. Not on an iPad or a real graphics card.
