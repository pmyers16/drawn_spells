# Laws

An engine whose physics can be broken, on the branch `architects-laws`, in the folder `laws/`. It starts from `architects-grammar`, which is untouched, like every earlier branch.

Play it: `cd laws && python3 -m http.server`, then open the address it prints. It loads three.js and one font from the web.

![Pressure raised under the lake: the lake goes up in one piece, and the old volcano wakes. Space lowered: a tear into Before, with an Architect at work in the old sea. Space raised: a tear into After, and the last figure. Chaos raised: every piece its own law. Chaos lowered: columns, and water in a grid. Gravity lowered with Void raised: the lake flung out to the rim. Stone raised with Space lowered: a mountain that was always there. Pressure lowered: the lake boiled into cloud, and magma set as floating rock](figures/laws.jpg)

## Why

Every earlier version cast spells *inside* physics. Gravity was 9.81, and a gravity spell was one more force in a room 14 metres across. The Architects shape physics. So here a sigil doesn't act on anything. **It changes the law of a place, and everything there obeys.**

## The rule

Every point in the valley has its own answer to eight questions.

| Core | The question | Raised | Lowered (an arrow pointing in) |
|---|---|---|---|
| **Gravity** (a spiral) | Which way is down, and how strongly? | Three times the weight. Land packs down, flyers fall | Up is down. Water and loose earth rise |
| **Stone** (any closed shape) | How high does the land stand? | A mountain grows, and throws off whatever stands on it | The ground falls away into a crater. Stone things come apart |
| **Life** (a stem through a cup) | How readily does life spread? | Barren ground turns to forest | Forest and flesh turn to dust |
| **Pressure** (a six-point star) | How hard does everything push outward? | It builds underground, then bursts: a blast, a geyser or an eruption | No air. Water boils cold, flyers drop, magma froths into floating rock. When the air comes back, everything is thrown to the middle |
| **Void** (a circle with a dot) | How much nothing lies between things? | Everything is pushed apart. Water parts | Everything falls to one point: a hole |
| **Space** (two joined loops) | Which age does this place belong to? | A tear into After. What it pulls in skips ahead | A tear into Before. The old sea pours out. What falls in has been here ever since |
| **Lightning** (a zigzag) | How much charge lies between sky and ground? | Charge gathers, then one bolt falls exactly where you put it | The ground gives its charge back: small bolts leap up all through the place |
| **Chaos** (a line that crosses itself) | How far are things from order? | Every piece of the place gets a law of its own | Perfect order, and all the disorder driven out to the rim |

Stone, Life, Pressure and Chaos leave their mark when the law ends. Gravity and Void let go. The sea that comes through a tear stays.

| Rings | Mountain | Crater | Hole hangs at | Pressure reaches down | A tear stands | After is |
|---|---|---|---|---|---|---|
| One | 11 m high | 6 m deep | 4 m | 9 m | 12 m tall | 6 s ahead |
| Two | 27 m | 15 m | 10 m | 24 m | 32 m | 9 s |
| Three | 58 m | 31 m | 24 m | 60 m | 60 m | 12 s |

Those are full strength. A weak or shaky sigil does less.

What's written down is how each *material* answers each law. No spell is written down anywhere. `world.js` turns a sigil into patches of changed law, and that's the last anything hears of the sigil.

### Pressure

The dark mountain is a dormant volcano. Magma lies 6 m under the floor of its crater, and 46 m under the plain. A crater brings the magma nearer, so two rings that only blast the plain will erupt from the bottom of a deep crater. Lava runs downhill, burns what it covers, and cools into new rock. Water sets it at once and goes up as steam.

It bursts where you put it, and also anywhere inside the law where the rock is thin enough.

### Void

This is what used to be called Space. A hole keeps what it takes and throws it all back out when it closes. If a second hole opens while the first is still open, whatever the first takes comes out of the second. Ravyn is never taken.

### Space

A tear is the same valley, from the same spot, in another age. It has no side: it faces you from wherever you look.

- **Before.** The great ring is whole and lit, the lake is a sea 17 m higher, the volcano is burning, and the Architects are there.
- **After.** No water, no air, a swollen red sun, the ring fallen. One figure is left, and it has Ravyn's outline. That's a guess about her story. It's easy to take out.

**With a second core, Space says when that law happens.** Lowered, it was cast ages ago, so what you see is what ages leave: a mountain is worn and wooded, a crater is a lake, a forest is full grown, islands have hung for so long that trees cover them. It appears without throwing anyone, because it was always there. Raised, the other law hasn't arrived yet. When it does, it comes all at once.

Ideas taken from elsewhere: one place at two times, from *Titanfall 2* ("Effect and Cause") and *Dishonored 2* ("A Crack in the Slab"). A window cut between worlds that lets things leak through, from *The Subtle Knife*.

### Lightning

It's the law that does harm and nothing else. **Raised,** a bolt falls about 1.3 seconds after her arm has the weight, and reaches 2.2, 4.4 or 8.5 m for one, two or three rings. It doesn't seek, so anything that has walked on isn't hit. Hold it still first. **Lowered,** small bolts leap up for as long as the law lasts, every other one from whatever stands tallest. Each does about a tenth as much.

The light goes while the charge gathers. The bolt strikes three times down one path, blows a hole in the ground (or throws the water up), and leaves it branded. It cracks stone, kills flesh and burns trees. Water carries it three times as far. A bolt that lands on the thing itself does 35% more than one that lands beside it, and a bolt into a hole hits everything the hole has swallowed. A Warden refuses it, unless it's already refusing something else. It throws Ravyn if she's too close, but doesn't drive her ink. With Chaos, five smaller bolts: scattered if raised, evenly set if lowered.

### Chaos

**Raised,** the place breaks into crooked pieces. Each is dealt a pull in some direction, a jump or a drop, and sometimes life or dust. After 2.7 seconds it's dealt another hand. Now and then a piece forgets what it's made of, and lake turns to stone or stone to lake. The deal comes from your drawing. The same drawing deals the same hands every time, and a slightly different one deals others.

**Lowered,** ground settles into six-sided columns, water hangs in a grid, trees stand in rows, and whatever walks there locks into rank. A real fridge has to put its heat somewhere, and so does this: the outer quarter is pure disorder.

**With a second core, Chaos says how evenly that law falls.** Raised, the other law goes its own way in every piece. Lowered, it keeps to columns and steps.

## Broken, but predictable

1. **One dial for each core.** Gravity always means "which way is down, and how strongly".
2. **You can see the edge.** Your own drawing is written across the land at the size it reaches.
3. **Everyone obeys.** Land, water, trees, dummies and Ravyn.
4. **No dice.** A shaky hand still misses, but the same shake always misses the same way.
5. **One rule for overlaps.** Different laws hold together. Changes to the same law add up, to a limit.

## The marks

They work on any law, and are handled once.

| Mark | Meaning here |
|---|---|
| Rings | Reach. One is a few metres, two the field, three the valley. The printed ring counts as the first |
| Arrow in | That law goes down instead of up. With two cores, it lowers the one it points at. Two arrows, or one from above or below, lower both |
| A short line between two cores | **Then.** The law on the left happens first (or the top one). The right one waits until the first has taken hold: 2.8, 4.6 or 7.8 s for one, two or three rings. Each more line adds two seconds |
| Square | It stays until you let it go. Three at most. A mountain or crater keeps growing, slowly, to twice its size |
| Arrow out | The changed place travels to where you tap. With Stone it leaves a range of hills |
| Arrow out and a square | It stays with whatever is nearest |
| Long line | A road from you to where you tap. Void raised makes a dry road through water. Void lowered makes two joined holes |
| Ticks, dots, bar, curl, line underneath, gap | Splits, repeats, a wall, lasts, waits, leaks |
| A lean | Down leans with it, twice as far |

**Tap something in the sky** and the law reaches up to it.

**Two cores** break both laws in the same place, and each can go its own way. A line between them puts one after the other. If the spell was aimed at the brute and the first law still has hold of it, the second lands on it there. *Void lowered, then Lightning raised* pulls everything into a hole and then strikes the hole. Gravity lowered with Void raised flings things about twice as far as Void alone. Gravity and Stone, both lowered, tear up a hillside and leave it in the sky, because Stone comes back a moment before Gravity does.

## What nobody wrote

- **A lake hangs in the sky** at the top of a lowered-Gravity patch, because above the edge down is down again. So everything that rises comes to rest at the edge of the law.
- **Order matters.** Loosen Stone, then lower Gravity: if Stone ends first you get islands. If Gravity ends first it rains land.
- **Two lowered Gravities** together pull harder than bedrock holds, so the ground tears without touching Stone.
- **Loose land under a leaning Gravity** settles into a slope, exactly square to its new down.
- **Trees** remember which way was up while they grew. Torn land takes its trees with it.
- **A crater in the top of a mountain** is a volcano's shape: a peak with a bowl in it.
- **A mountain under a lake** comes up through it, and the water runs off. **A crater beside a lake** fills from it.
- **A mountain under a forest** carries the forest up.
- **Void raised in a hanging lake** opens it up, just as it does on the ground.
- **Roots hold.** What Life has rooted stays put under a hole. What isn't rooted goes in.
- **Raised Gravity slows a hole but doesn't stop it.** The lake heaps up underneath and about half still goes in. I'd predicted that none would.
- **An eruption where Gravity is lowered** hangs its lava at the edge of the law, where it cools into rock.
- **A hole over an eruption** swallows the lava, and throws it out when it closes.
- **Send something ahead, then dig a crater where it stood.** It comes back in mid-air, and falls.
- **Order over a hanging lake** keeps it in the sky after Gravity is back.
- **Raised and lowered Pressure** in the same place cancel, and nothing bursts.
- **The old sea over fresh lava** sets it hard and fills the air with steam.

## Combat

There's no damage number. The changed world does the harm: things are thrown and fall, are swallowed and spat out, are rooted, burn, turn to dust, come apart, lock in place, skip ahead, turn out to have been statues all along, or are under a hillside when it comes down. The dummies differ only by what they're made of.

| Dummy | So |
|---|---|
| Walker | Flesh. Life roots it or turns it to dust. Lava burns it. With no air it drops, and gets up when the air is back. A mountain throws it, and the fall can break it |
| Brute | Stone. Slow to rise, and it comes apart where Stone is lowered. Roots hold it only while the law lasts |
| Flyer | Holds itself up against ordinary weight, and no more. It needs air |
| Warden | Refuses whichever law presses on it hardest. It can refuse one, not two. It glows the colour of the one it's refusing |

In the valley they don't fight back. In the fight, one does.

### The fight

**Fight** (top right) puts Ravyn on the plain with one brute, 34 m away. It stalks her, rears back for a second, then charges in a straight line at 11 m/s. It can hardly turn, so floating sideways late makes it miss, and it's off balance for 2.3 seconds. Walking isn't quick enough. Leave it, or start again with R.

**Each hit drives the ink up her arm,** and closes in the edges of the screen. The third one reaches her throat, and the law takes her.

**Until her arm has the weight, she can let a spell go.** A fresh press of a movement key does it. The spell is lost and costs nothing. A key already held down doesn't count. A hit does the same. This works in the valley too.

| Does what to the brute | Laws |
|---|---|
| Holds it, unhurt | Life raised (roots, until soon after the law ends), Gravity raised (it crawls), Chaos lowered (locked in rank) |
| Cracks it and holds it | Stone lowered, Stone raised, Gravity lowered, Void lowered |
| Cracks it | **Lightning raised (0.57 of the way for one ring and a direct hit, 0.42 beside it)**, Lightning lowered, Pressure raised, or any hard landing |
| Nothing | Life lowered, Pressure lowered. It has no life and no breath |

Cracks stay. At least five seconds pass between one charge and the next, and more as it cracks: it circles her meanwhile. A good bolt stops it dead. A hunting brute comes apart more slowly than the ones standing about, so one ring of lowered Stone does about 0.4: it's mostly a trap. No one-ring sigil finishes a fresh brute alone. Two rings and two laws, well placed, can. Roots now hold stone in the valley too. Before, only flesh.

**A spell aimed at the brute stays with it** until her arm has the weight, then lands a step ahead of it. A bolt gets no such lead. Clicking anywhere on it, or at its feet, counts. When the land hides it, an orange ring marks the place, and that can be clicked too. If a spell never touches it, the page says so.

Every number to tune is in `FIGHT`, at the top of `fight.js`, and `BOLT`, in `lightning.js`. In the browser console, `laws.FIGHT.charge = 9` changes it while you play.

**Time slows to about a twentieth** while there's ink in the circle, and never stops. Ravyn is a master. The slowness is for the player. A page from the tome casts at full speed.

## Ravyn

She's a real model: about 151,000 triangles in her armour and 174,000 in her celestial outfit, 15 MB with all her skins, in `laws/ravyn/`. Her hair, skirt, gown, veil and cape swing live and follow the law where she stands, so a change of gravity still shows in her outline.

**She can ascend.** Her right side turns to crystal and her left to obsidian, spreading spot by spot from her hands and feet. She grows by 8%, her nails become claws and her pupils narrow to slits. In the full game this should come slowly, with what she casts. In the demo it's a slider, under **Ascend**, and nothing else changes it: `ravyn.ascend(0..1)` is the only way in, so the game can drive it later. It doesn't change what she can do.

**Light runs through her as she casts.** Ascended, it starts at her heart and runs out along the cracks and veins: cold blue in the crystal, the law's own colour in the obsidian. Her hair and cloth lift away from her while she holds the spell.

**She has two outfits.** Her armour, in purple or all black, and a sheer celestial gown with a choice of three tops: bandeau, rope-sided or criss-cross.

**She walks heel to toe, in long strides.** At her walking pace of 1.5 m/s each stride is 1.6 m, at 112 steps a minute. `cadence` in `ravyn.js` sets how quickly she steps at any speed: lower is slower and longer. Each foot's path in the air follows how far her knee is bent, so the leg can't run out of length and lock. The planted foot goes back exactly as fast as she goes forward, whatever her size.

**Her chest has its own weight.** One bone a side follows a target on a spring (a damped track). How far it moves depends on what she wears: about 3 mm at a walk in her armour, 8 mm in the celestial tops, and next to nothing on her crystal side once she's ascended. The numbers are in `HELD` in `ravyn.js`.

**Her ink takes the shape of the law.** The dark blades on her left arm melt and set into the pattern of the law, in its colour, from the fingertips toward her throat. With two laws, the first takes her forearm and the second her shoulder.

| Law | Her ink becomes |
|---|---|
| Gravity | Spirals, with small things caught in orbit |
| Stone | Hard shards, split along lines |
| Life | A vine that climbs her and leafs |
| Pressure | Bursts, with long thin spikes |
| Void | Rings round places where there's nothing |
| Space | Bands, cut across and slid out of line |
| Chaos | Loops that cross themselves and won't keep still |
| Lightning | The bursts of Pressure, in pale blue, until it has a pattern of its own |

 Part of every law she rewrites stays in her (one ring costs 2% of that law, two cost 7%, three cost 24%), and the more she has spent, the further up her arm the ink stays lit. It never goes back, short of starting over. So far it only shows: it doesn't change what she can do.

**She draws what you draw.** Her left first finger follows your pen, and the sigil hangs in the air in front of her until it's cast.

**She lifts the law herself.** Raised: she scoops down and brings it up. Lowered: she scoops up and presses it down. Nothing changes in the valley until her arm has the weight, which takes about 2.7 seconds for three rings and less for fewer. She can't walk until it's done.

**She floats.** On the nape of her neck is a seal: Gravity, with the arrow that lowers it. While it's awake she glides 30 cm up at 5.2 m/s, over land or water, and falls softly. Over deep water it wakes by itself. It works on her alone.

## Controls

| Do this | It does |
|---|---|
| Draw in the circle | Writes the sigil |
| Space, or **Aim** | Folds the page away, so a click anywhere casts. Again to go back to drawing |
| Right-click | Casts there, even with the page open |
| W A S D or the arrows | Walk (1.7 m/s). Hold Shift to float (5.2 m/s) |
| Drag, scroll | Look round, move closer |
| Tab, or **Inspect** | All but stops the valley for a close look at Ravyn. Drag round her, scroll to come closer, right-drag to move the view. The seven laws light her ink |
| V, or **Ascend** | Opens the slider from human to ascended, and what she wears. It works in Inspect too |
| 1 to 7 | Take a page from the tome |
| Escape | Go back, or clear |

## Decisions that differ from the plan

- **WebGL 2, not WebGPU.** The whole simulation runs on the processor instead of the graphics card. It's fast enough for one valley, it gives the same answer every time, and it can be tested without a screen. WebGPU would be the way to more water or a bigger valley.
- **No Rapier.** I'd planned to keep it for solid things. Round bodies against land that changes shape every step turned out simpler to write than to rebuild its ground each time. It also let holes take solid things directly.
- **Stone and Void were rebuilt.** At first Stone was how tightly matter holds, and Void (then called Space) was how far apart places are. Both worked, and neither could be read: nobody would guess that Stone freezes a lake, or what a stretched mile looks like. Now the name tells you the effect. What was lost: water that sets hard in the air, and anything sealed in the ground.
- **Three symbols changed meaning.** The star was Water, the circle with a dot was Light, and the crossing line was Silk. None of them had a law here. Fire and Air still don't.
- **Islands** are their own pieces cut out of the land, so the ground can stay a simple grid.

## Checks

`node tests/run.js A`, `S`, `B` or `C`, `node tests/read.js` and `node tests/stress.js`. Every check draws a sigil, reads it with the same reader that reads a hand, casts it, and measures the valley.

| Check | Result |
|---|---|
| Thirty-one single laws and pairs, tuned against | 31 of 31 |
| The fight (`node tests/fight.js`): written before it was built. First run 13 of 16, kept in `tests/FIGHT_FIRST_RUN.txt`. Second set, for lightning and the fixes: first run 23 of 25. Third set, for "then" and direct hits: first run 31 of 33. Now, after tuning and correcting two expectations | 34 of 34 |
| **Third held-out set:** fourteen combinations of the new laws, written before they were built, run once | **13 of 14** |
| Second held-out set (the new Stone and Void), run once | 9 of 12 |
| First held-out set, run once | 12 of 14, honestly counted |
| The spent sets now | 14 of 14, 11 of 12, and 6 of the 6 that still apply |
| Random sigils of all eight laws cast on top of each other: crashes, bad numbers, stuck laws | None in 24 runs of six casts, now with Lightning (it found one crash, since fixed) |
| Built sigils read back, with every pairing and direction | 6,629 of 6,635 |
| Whole sigils drawn by a shaky simulated pointer, at three screen sizes | 104 of 105 |

The one miss in the third set was the check, not the engine. The Warden refused the blast, but the ground was blown out from under it, and the check measured its height above the ground. All of it is in `tests/HELD_OUT_RESULT.txt`.

One author wrote both the predictions and the engine, so this is weaker evidence than it looks. The real test is someone else saying what a sigil will do before they cast it.

## Limits

- **Not run on a real graphics card, an iPad or a phone.** It was checked in desktop Chrome with software rendering, where it's far too slow to judge speed. One step of the world, 30 times a second, has 33 ms. A three-ring law typically takes 4 to 16 ms of it on the test machine. Chaos is the heaviest. The moment something bursts can take 70 ms, and several three-ring laws at once can run over, which would show as a stutter. The picture gets coarser by itself if frames run slow.
- **The six misread sigils** are all Stone with Space inside a leaning square with three rings. The one misread hand-drawn one was a small Life taken for Fire at phone size.
- **Two cores have no law yet:** Fire and Air. Until Fire has one, a zigzag read as Fire counts as Lightning: `spell.js`, `sort`. The page says so.
- **You can't go through a tear,** and nothing lives on the other side but scenery. What you do to Before shows up here, but you can't aim at it through the tear.
- **Water isn't conserved any more,** on purpose: the old sea adds to it, and Chaos turns it to stone.
- **You can't stand on an island,** and water passes through them.
- **Water in the air is about 24,000 parcels** at most. More than that waits its turn on the ground.
- **At most 150 pieces of land** are in the air at once.
- Strengths and times are first guesses, set by eye.

## Files (`laws/`)

| File | Role |
|---|---|
| `law.js` | The law at a point, and the patches that change it |
| `land.js`, `flight.js`, `bodies.js` | Ground, lake, lava and life; matter in the air; torn land and dummies |
| `pressure.js`, `tear.js` | Eruptions, geysers and implosions; tears in time, and what ages leave |
| `world.js` | A sigil becomes patches; everything steps |
| `lightning.js`, `view/bolts.js`, `thunder.js` | Bolts: what they do, how they look, and how they sound. Thunder is worked out sample by sample while the page loads, and has its own way to the speakers, so nothing muffles it |
| `fight.js` | The brute's mind, how it hurts her, and every number to tune |
| `view/` | Light, valley, sky, water in the air, trees, holes, tears and the other ages |
| `view/ravyn.js`, `view/figure.js`, `ravyn/` | Ravyn: how she moves; how the valley lights her and pulls on her; her model, ink and bones |
| `marks.js`, `spell.js`, `flaws.js`, `plan.js`, `glyphs.js`, `drawings.js` | The reader, from `grammar/`. Only the ring count and the wording changed |
| `app.js`, `sound.js`, `index.html`, `style.css` | The page |
