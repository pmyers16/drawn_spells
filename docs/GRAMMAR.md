# The grammar

Spells written as sigils again, on the branch `architects-grammar`, in the folder `grammar/`. It starts from a copy of `tome/`, which is untouched, like every earlier branch.

Play it: `cd grammar && python3 -m http.server`, then open the address it prints. It loads three.js, the Rapier physics engine and one font from the web.

![A standing web, the web holding a crate and a barrel, a healing tree among broken barrels, and a fireball sigil with silk in it, three ticks and dots](figures/grammar.jpg)

## What changed, and why

In the tome you drew the thing you wanted: a web shape made a web, a ladder shape made a ladder. That's sculpting. It isn't a language, because the drawing means nothing beyond itself, and a good web took a good drawing of a web.

Now a sigil is a sentence. **The core says what the magic is made of. Everything round it says how that magic acts.** The core glyph is a word and doesn't look like the result. One exception is kept on purpose: a stone is still cut to the outline of its core, because throwing the shape you drew was the part that worked.

## The ten cores

| Core | Drawn as | From SIGIL_SYSTEM |
|---|---|---|
| Stone | A triangle, or any other closed line | Force |
| Fire | Sharp peaks | Ember |
| Water | Three crossed lines | Rime |
| Air | Two wavy lines | Gale |
| Lightning | One line down the page with two sharp turns | new |
| Light | A ring with a dot in it | Lumen |
| Life | A stem with a cup, or with branches | Bloom |
| Space | Two loops, joined | Span |
| Silk | One line that loops over itself | new |
| Gravity | A spiral | new |

Silk, Gravity and Lightning aren't among the document's seven. They're here because the web, the gravity well and lightning were asked for by name.

The document says no core may be another one turned round. Lightning bends that rule, because its obvious shape is a zigzag and so is Fire's. Fire runs along the page and swings up and down. Lightning runs down the page and swings side to side.

## The marks

| Mark | Meaning |
|---|---|
| Nothing | It happens where you tap |
| Arrow out | It flies |
| Long line out | It reaches |
| Arrow in | It takes. This turns the core round |
| Square round the core | It stays |
| Another ring | Stronger, ×1.5 each |
| Gap in the ring | It leaks and pulls to that side |
| Short ticks on the ring | It splits |
| Dots outside | It happens again |
| Bar across the edge | A wall of three |
| Curl | It lasts longer |
| Long line underneath | It waits for something to come near. Ticks on it are seconds |

Three of these turn each core into six spells:

| Core | In place | Flies | Reaches | Takes, in place | Takes, flies | Takes, reaches |
|---|---|---|---|---|---|---|
| Stone | Pillar | Boulder | Ridge | Sinking pit | Sinking bolt | Trench |
| Fire | Blast | Fireball | Flame jet | Quench | Cold bolt | Heat drain |
| Water | Geyser | Ring of water | Water jet | Drought | Drying bolt | Drying line |
| Air | Updraft | Gust | Wind | Vacuum | Vacuum bolt | Indraft |
| Lightning | Strike | Ball lightning | Bolt | Lodestone | Lodestone bolt | Iron pull |
| Light | Lamp | Flare | Burning ray | Darkness | Dark bolt | Shadow |
| Life | Mending | Snare seed | Vine ladder | Wither | Withering bolt | Withering line |
| Space | Portal | Sending | Exchange | Recall | Recalling bolt | Recalling line |
| Silk | Spun web | Thrown web | Cable | Reel | Reeling bolt | Harpoon |
| Gravity | Gravity well | Hurled well | Lift | Gravity burst | Hurled burst | Slam |

A square then makes any of them last. A fire stands, water becomes a spring, and Life takes root as the healing tree. An arrow and a square together make a sentinel, which stands where you put it and throws at whatever comes near.

**Two cores.** A smaller second core is poured into the first, and adds one physical fact. Silk in a fireball makes it tie itself to what it hits. Fire in a web makes the web burn. Each fact is written once and works in any spell.

So an unexplored sigil has a meaning you can work out beforehand. If you know Silk and you know "arrow in", you know a reel before you've drawn one.

## The web

Three things made it weak: its threads broke early, it hung slack, and it was only as good as your drawing.

- Threads are over three times stiffer and hold over four times the load.
- A **thrown** web keeps drawing tight round what it caught.
- A **spun** web is an upright wheel facing you. Each spoke runs to the first solid thing it meets. Where there's nothing to meet, the sigil holds the end in the air.

In the tests a caught crate shoved at 9 m/s moves about 0.2 m, and a spun web stops a crate, a barrel and a thrown boulder. Fire still destroys it.

## The healing tree

Life in a square. It grows for a few seconds, then mends what is under its branches: boards fly back into the crate or barrel they came from, and scorched wood heals. Light and water make it grow. Fire kills it. "Arrow in" on Life withers it and gives you the ink.

I couldn't find a tree in the first version's code. The nearest thing in the documents is the Bloom ward ("Mend, grow"), so the tree is built from that.

## Lightning

A strike leaps on from what it hits, up to four times, to whatever conducts best nearby: iron first (a barrel's hoops), then wet things, then beetles, then dry wood. Stone stops it. Standing water carries it to everything in the same pool. A direct hit lights dry wood, dries wet wood, and leaves beetles on their backs.

In a square it's a storm, which hits whatever stands tallest, so a stone pillar works as a lightning rod. Turned round with an arrow in, it's a magnet, and iron comes to it. That sets it apart from Gravity, which pulls everything.

## Your hand

![A strike on a stack of barrels, a shaky ball of lightning with a wandering path, a leaning wide ring of water that swings in from the left, and the guide page about the hand](figures/hand.jpg)

The rule is the document's (§12): what's *regular* about a distortion steers the spell, and what's *left over* weakens it. So a flaw is something you can do on purpose. Each one is written once and works on every core.

| What your hand did | What the spell does |
|---|---|
| Leans | Pushes things that way. A throw swings in from the other side, a pillar rises at a slant, a web hangs askew |
| Stretched wide | Spreads further, hits softer |
| Stretched tall | Narrower, quicker, hits harder |
| Turned | Spins what's near |
| Shakes | Weaker, wanders in flight, lands astray, holds for less time. A web has missing threads |
| A line runs past its join | A piece of the spell flies off that way: a chip, an ember, a spurt, a spark |
| A loop isn't closed | Some leaks out there, and it drifts the other way |
| Off to one side of the ring | Lands off to that side |
| Fast, or slow | Quicker and wilder, or slower and longer lasting |
| Pressed hard, or lightly (pens that feel pressure) | Stronger, or gentler |
| Very steady | Masterwork: gold in the ink, 15% stronger |

**How it's measured.** Each line is compared with the ideal of its own kind: a loop with its nearest oval, a zigzag with straight lines between its own corners, a stem with a smooth curve (`flaws.js`). So your own version of a glyph isn't a flaw, only an unsteady one is. A square or ring of your own caps the rest, as in Law II.

**You see it before you cast.** The left page names up to three flaws, and the dotted path when you aim is the real one, with its lean, leak and wander. On a touch screen there's no path, only the words.

**The writing is read from a filtered line, the hand from the raw one.** Without that, a trembling Fire was simply not recognised, and shaking couldn't mean anything.

**The tome's own hand is good, not great.** "Draw it for me" is steady but never a Masterwork, so there's a reason to draw. The builder can lean or stretch a sigil for you.

Where this differs from the document:

- **Leaning pushes instead of missing.** There, a lean turns the aim. Here you tap a target, so the spell still arrives, and carries its lean with it.
- **No fizzle.** The worst sigil still casts at about half strength, and wildly. A spell that does nothing teaches nothing.
- **Left out:** hesitation, stroke order, pulsing with uneven pressure, and each core's own temperament, apart from Air forgiving a tremble and Water minding it.

## Three ways in, without drawing first

These come from the practice aids in the first demo. They sit at the bottom left, or under the top row on a phone.

- **Drawing guide.** How every core and mark is drawn, and what it means. Tap one and it appears faintly on the page, with a dot moving along it in the order a pen would. (`g`)
- **Random sigil.** Rolls a sigil and lays it on the page to trace. The left page says what it will do. (`n`)
- **Build a sigil.** Pick the core, a second core, where it acts and the marks. The faint sigil changes as you choose. (`b`)

After a random or built sigil you can trace it, or press **Draw it for me** (`d`). While you trace, the left page says what's still missing. Undo brings back a page you cleared.

- **The builder has no rules of its own.** It turns your choices into lines and gives them to the same reader that reads your hand (`plan.js`), so its name and description can't disagree with what the drawing does. The first demo did this too.
- **It costs the same ink.** Having it drawn for you isn't a cheaper way to cast.
- **They never cover the page you draw on.** They lie over the left of the room, or above the page on a phone, and close when you start to draw.

## Where this leaves the documents

- **Direction of drawing doesn't matter.** SIGIL_SYSTEM reverses a core by drawing the ring the other way round. You can't see that on the finished page, so an arrow pointing in does it instead.
- **The ring is printed on the page.** Draw your own only to change something.
- **Left out:** summons, rituals, backfire, conduits and wells.

## Checks

`node tests/read.js` reads drawings. `node tests/plan.js` checks that what the builder and the dice draw reads back as what was asked for. `node tests/run.js` runs the physics (set `RAPIER` to the path of `rapier.mjs`).

- All 120 combinations of core, form, give or take, and ring or square are read correctly, and so are all 90 pairs of cores.
- 38 wobbly, lopsided sigils, drawn with a simulated pointer at three screen sizes: 114 of 114 read correctly, with the line visible before the pointer lifts each time it was checked.
- Everything the builder can make reads back correctly: 3,600 systematic combinations, 6,000 mixed at random, and 3,000 rolled sigils.
- Known distortions are measured back: a 20° lean, a 25° turn and a 1.5× stretch. Clean drawings show no flaws. Of 400 ordinary messy ones, about 60% show none.
- 81 of 81 physics checks pass. They include 270 two-core sigils and 80 put together at random. The slowest physics step took about 3.5 ms.
- 243 spells cast on the real page, drawing and all, without an error: every core in every form, and pairs of cores. This check was added after Sending, Exchange and Recall froze the room, which the physics checks couldn't see. The page also recovers by itself now if something fails.

These hands are simulated. It hasn't been drawn on with a real finger or pencil, or run on a real graphics card.
