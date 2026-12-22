# The grammar

Spells written as sigils again, on the branch `architects-grammar`, in the folder `grammar/`. It starts from a copy of `tome/`, which is untouched, like every earlier branch.

Play it: `cd grammar && python3 -m http.server`, then open the address it prints. It loads three.js, the Rapier physics engine and one font from the web.

![A standing web, the web holding a crate and a barrel, a healing tree among broken barrels, and a fireball sigil with silk in it, three ticks and dots](figures/grammar.jpg)

## What changed, and why

In the tome you drew the thing you wanted: a web shape made a web, a ladder shape made a ladder. That's sculpting. It isn't a language, because the drawing means nothing beyond itself, and a good web took a good drawing of a web.

Now a sigil is a sentence. **The core says what the magic is made of. Everything round it says how that magic acts.** The core glyph is a word and doesn't look like the result. One exception is kept on purpose: a stone is still cut to the outline of its core, because throwing the shape you drew was the part that worked.

## The nine cores

| Core | Drawn as | From SIGIL_SYSTEM |
|---|---|---|
| Stone | A triangle, or any other closed line | Force |
| Fire | Sharp peaks | Ember |
| Water | Three crossed lines | Rime |
| Air | Two wavy lines | Gale |
| Light | A ring with a dot in it | Lumen |
| Life | A stem with a cup, or with branches | Bloom |
| Space | Two loops, joined | Span |
| Silk | One line that loops over itself | new |
| Gravity | A spiral | new |

Silk and Gravity aren't among the document's seven. They stay because the web and the gravity well were asked for by name.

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
- **Neatness doesn't change power.** The document makes a clean hand stronger. That should wait until reading has been tried by real hands.
- **The ring is printed on the page.** Draw your own only to change something.
- **Left out:** summons, rituals, backfire, conduits and wells.

## Checks

`node tests/read.js` reads drawings. `node tests/plan.js` checks that what the builder and the dice draw reads back as what was asked for. `node tests/run.js` runs the physics (set `RAPIER` to the path of `rapier.mjs`).

- All 108 combinations of core, form, give or take, and ring or square are read correctly, and so are all 72 pairs of cores.
- 36 wobbly, lopsided sigils, drawn with a simulated pointer at three screen sizes: 108 of 108 read correctly, with the line visible before the pointer lifts each time it was checked.
- Everything the builder can make reads back correctly: 2,916 systematic combinations, 6,000 mixed at random, and 3,000 rolled sigils.
- 61 of 61 physics checks pass. They include 216 two-core sigils and 80 put together at random. The slowest physics step took about 3.5 ms.

These hands are simulated. It hasn't been drawn on with a real finger or pencil, or run on a real graphics card.
