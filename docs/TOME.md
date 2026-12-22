# The tome

Spells drawn in Architect Ink on the page of a book, on the branch `architects-tome`, in the folder `tome/`. It's built on `spell-room`, which is untouched, like every earlier branch.

Play it: `cd tome && python3 -m http.server`, then open the address it prints. It loads three.js, the Rapier physics engine and one font from the web.

![A web flying off a turning page, a pit filling with water, a vine ladder, a portal, a burning web on barrels, and a stone that pulls](figures/tome.jpg)

## What changed, and why

**You no longer draw on air.** A tome lies open in front of you. You draw on the right-hand page, and the left-hand page says what it read. When you cast, the ink lifts off, the spell leaves the page, and the page turns with a faint stain of the drawing on it. This is the "Spellbook sigil" from INSPIRATION §7.

**The ink comes out of the ground.** Every line spends some. Pools of it well up through the floor, and you tap one to gather it. A deep enough pit finds more, because the ink runs under everything. Undo gives back what a line cost.

**Aiming is separate from drawing.** The ring used to be the aim. On a page it can't be, so now you draw, then tap the place in the room. A portal takes one tap for each mouth.

**Something in the room wants something.** Beetles come up with the ink and drink it. They're here so that a trap has something to catch and a ladder has something to climb it. They avoid fire, can't get out of a deep pit alone, and struggle in silk. Nothing kills them.

## Drawing by hand

The first version read tidy shapes and failed real ones. Drawn by a simulated messy hand, silk was read 77% of the time, portals 65% and pits 62%, and nothing worked without a ring. It also didn't show a line until you let go. Now:

- The line follows the pointer. It's drawn on its own layer, so a slow frame in the room doesn't hold it up.
- **The page has a ring printed on it, and that one holds the spell.** Draw your own only if you want to change it: a gap leaks, and its shape becomes the ring of water.
- Loops can overshoot, stop short or be lopsided. A web can be spokes from a centre, a star, a grid or a spiral. A figure of eight is two loops. A branch can start a little past its stem or a little short of it.
- Nothing pops up over the page while you draw. The 3D preview waits until you point at the room.
- A quick click on the page does nothing. A dot is a press held for a moment.
- A palm on the page doesn't break the line.

## How a drawing is read

There is no list of spells. The reader asks how the lines sit together (INSPIRATION §11, SIGIL_SYSTEM §5: topology before templates).

| The lines | Become | What the drawing decides |
|---|---|---|
| Close on themselves | **Stone** | Its real outline and weight |
| Closed, one inside another | **Pit** | Its outline. Each line further in is a step further down |
| Closed, side by side | **Portal** | The shape and size of each mouth |
| Cross each other | **Silk** | Every line is a thread. The weave is the one you drew |
| Branch, or rest on each other | **Vine** | It grows in that shape: a ladder, a tree, a trellis |
| Wind round | **Gravity** | Inward pulls, outward pushes. More turns, more force |
| Swing in round bends | **Water** | The ring itself turns to water |
| Jump in sharp peaks | **Fire** | One ember to a peak |
| None of that | **Silk** | One loose thread, so no drawing means nothing |
| A dot | *It waits* | The spell lies where you put it until something comes near |

Marks on the ring work as before: a gap leaks, a long line curves the flight, short ticks split it.

## Where emergence comes from

**1. Two marks in one ring combine by rule.** The biggest mark is the *body*: the thing that leaves the page. Every other mark is a *nature* poured into it. A nature is one physical fact, and it is written once, not once per body.

| Nature | What it does to any body |
|---|---|
| Fire | It's hot, and lights what it touches |
| Water | Water runs out where it lands |
| Gravity | It pulls, or pushes, as it goes |
| Silk | It throws threads and ties itself to what is near |
| Vine | Vines grow where it lands |
| Stone | That shape falls out of it, solid |
| Pit | The ground opens where it lands |
| Portal | What falls in where it lands drops out overhead |

A few pairs need their own line because the body uses the nature up on the way: fire with water bursts as steam, water with fire scalds, silk with stone is weighted at its loose ends, and a pit with silk is covered over.

**2. What's in the room obeys the same rules.** Nobody wrote these as spells:

- Silk is a fuse. One spark takes the whole web, and anything wooden caught in it.
- Wet silk and wet vines don't burn, and a vine that drinks grows taller.
- A pit fills with water. A floor portal drains a flood and pours it out of the wall.
- Whatever speed goes into a portal comes out, so a long fall becomes a throw.
- A blast, a fire's heat and the pull of a gravity well all reach through a portal.
- A beetle in a pit climbs out if you grow a vine down there.

## How the physics works

- **Silk and vine** are points joined by links, solved together with the solid things they hold. Each link knows its force and parts when it's too much. Silk only pulls, and stretches. Vine also holds its shape, so it stands, bends under a blow, and falls if its root burns.
- **Pits** cut the floor's solid shape along your outline. The steps are moving bodies that sink with whatever stands on them. The water simulation knows the depth.
- **Portals** move a body when its middle crosses the mouth, and turn its velocity and spin to face the new way. Each mouth shows the real view from the other.
- Solid things, water, heat and blasts are as in `spell-room`.

## Where this departs from the design docs

- The seven cores aren't used. A six-pointed star was Rime and is now a web. A triangle was Force and is now a triangular stone. The line's structure carries the meaning, because that's what lets an unplanned drawing work.
- Ring direction (Law VII, sunwise gives) isn't read. Most people can't tell afterwards which way they drew a circle. Push and pull show in the spiral instead.
- Drawing quality doesn't change power yet, and there are no room pools. Ink is the only thing that runs out.
- Of the sill's triggers (§9), only "something came near" exists, drawn as a dot.

## Tests

`npm test` runs without a screen. 21 of 21 for reading, including `tests/hand.js`: 40 messy drawings of each mark, with and without a ring of their own. All are read as meant at least 97% of the time except a pit with no ring (78%, see below). 44 of 44 for physics: what each spell does, how they affect each other, all 64 body and nature pairs, and 60 drawings nobody planned.

Separately, 192 messy drawings were made with real pointer events in a browser at three window sizes. 186 were read as meant, and the line was on screen before the button came up every time it was checked.

## Limits

- Exactly two outlines, one inside the other, can mean a pit or a stone in a ring of your own. The page guesses from the sizes and says how to get the other. Three outlines are always a pit.
- Three closed shapes of about the same size read as three portal mouths, even if you meant one as a stone.
- A thing jumps when its middle crosses a portal. You never see it half in each.
- Threads don't collide with each other, and a silk line cut by a portal just parts.
- Up to three pits, two portals and seven vines stand at once. The oldest closes.
- Strengths are tuned to be readable, not measured.
- Checked in desktop Chrome with software rendering, at desktop and phone sizes. Not on an iPad, a phone or a real graphics card. Portals draw the room again for each mouth, so they're the likeliest thing to be slow.
