# Laws

An engine whose physics can be broken, on the branch `architects-laws`, in the folder `laws/`. It starts from `architects-grammar`, which is untouched, like every earlier branch.

Play it: `cd laws && python3 -m http.server`, then open the address it prints. It loads three.js and one font from the web.

![Stone raised: a mountain behind the lake. Stone lowered: a crater. Space torn: a hole swallowing the lake. Two holes: the lake pouring out of the second. Space raised: the lake pushed apart. Gravity lowered: the lake rising. A forest with Gravity and Stone lowered behind it. Ravyn after too many laws](figures/laws.jpg)

## Why

Every earlier version cast spells *inside* physics. Gravity was 9.81, and a gravity spell was one more force in a room 14 metres across. The Architects shape physics. So here a sigil doesn't act on anything. **It changes the law of a place, and everything there obeys.**

## The rule

Every point in the valley has its own answer to four questions.

| Core | The question | Raised | Lowered (an arrow pointing in) |
|---|---|---|---|
| **Gravity** | Which way is down, and how strongly? | Three times the weight. Land packs down, flyers fall | Up is down. Water and loose earth rise |
| **Stone** | How high does the land stand? | A mountain grows, and throws off whatever stands on it | The ground falls away into a crater. Stone things come apart |
| **Life** | How readily does life spread? | Barren ground turns to forest | Forest and flesh turn to dust |
| **Space** | How close together are things? | Everything is pushed apart. Water parts | A hole opens and swallows what's near |

Stone and Life leave their mark: a mountain, a crater or a forest is still there when the law ends. Gravity and Space let go.

**A hole keeps what it takes.** When it closes, it throws everything back out. If a second hole opens while the first is still open, whatever the first takes comes out of the second. Ravyn herself is never taken.

| Rings | Mountain | Crater | Hole hangs at |
|---|---|---|---|
| One | 11 m high | 6 m deep | 4 m |
| Two | 27 m | 15 m | 10 m |
| Three | 58 m | 31 m | 24 m |

Those are full strength. A weak or shaky sigil does less.

What's written down is how each *material* answers each law. No spell is written down anywhere. `world.js` turns a sigil into patches of changed law, and that's the last anything hears of the sigil.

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
| Arrow in | The law goes down instead of up |
| Square | It stays until you let it go. Three at most. A mountain or crater keeps growing, slowly, to twice its size |
| Arrow out | The changed place travels to where you tap. With Stone it leaves a range of hills |
| Arrow out and a square | It stays with whatever is nearest |
| Long line | A road from you to where you tap. Space raised makes a dry road through water. Space torn makes two joined holes |
| Ticks, dots, bar, curl, line underneath, gap | Splits, repeats, a wall, lasts, waits, leaks |
| A lean | Down leans with it, twice as far |

**Tap something in the sky** and the law reaches up to it.

**Two cores** break both laws in the same place. Gravity and Stone, both lowered, tear up a hillside and leave it in the sky, because Stone comes back a moment before Gravity does.

## What nobody wrote

- **A lake hangs in the sky** at the top of a lowered-Gravity patch, because above the edge down is down again. So everything that rises comes to rest at the edge of the law.
- **Order matters.** Loosen Stone, then lower Gravity: if Stone ends first you get islands. If Gravity ends first it rains land.
- **Two lowered Gravities** together pull harder than bedrock holds, so the ground tears without touching Stone.
- **Loose land under a leaning Gravity** settles into a slope, exactly square to its new down.
- **Trees** remember which way was up while they grew. Torn land takes its trees with it.
- **A crater in the top of a mountain** is a volcano's shape: a peak with a bowl in it.
- **A mountain under a lake** comes up through it, and the water runs off. **A crater beside a lake** fills from it.
- **A mountain under a forest** carries the forest up.
- **Space raised in a hanging lake** opens it up, just as it does on the ground.
- **Roots hold.** What Life has rooted stays put under a hole. What isn't rooted goes in.
- **Raised Gravity slows a hole but doesn't stop it.** The lake heaps up underneath and about half still goes in. I'd predicted that none would.

## Combat

There's no damage number. The changed world does the harm: things are thrown and fall, are swallowed and spat out, are rooted, turn to dust, come apart, or are under a hillside when it comes down. The dummies differ only by what they're made of.

| Dummy | So |
|---|---|
| Walker | Flesh. Life roots it or turns it to dust. A mountain throws it, and the fall can break it |
| Brute | Stone. Slow to rise, and it comes apart where Stone is lowered |
| Flyer | Holds itself up against ordinary weight, and no more |
| Warden | Refuses whichever law presses on it hardest. It can refuse one, not two. It glows the colour of the one it's refusing |

They don't fight back yet.

**Time slows to about a twentieth** while there's ink in the circle, and never stops. Ravyn is a master. The slowness is for the player. A page from the tome casts at full speed.

## Ravyn

Her dress, hair and sleeves follow the law where she stands, so a change of gravity shows in her outline. A part of every law she rewrites stays in her: one ring costs 2% of that law, two cost 7%, three cost 24%.

| Law | What it does to her |
|---|---|
| Gravity | Nothing on her hangs any more. Her feet leave the ground |
| Stone | Her skin splits into facets along the tattoos, with light in the seams |
| Life | Things grow from her that aren't hers |
| Space | Parts of her no longer line up |

Her tattoos spread with all of it. It never comes back, short of starting over. So far it only shows: it doesn't change what she can do.

## Decisions that differ from the plan

- **WebGL 2, not WebGPU.** The whole simulation runs on the processor instead of the graphics card. It's fast enough for one valley, it gives the same answer every time, and it can be tested without a screen. WebGPU would be the way to more water or a bigger valley.
- **No Rapier.** I'd planned to keep it for solid things. Round bodies against land that changes shape every step turned out simpler to write than to rebuild its ground each time. It also let holes take solid things directly.
- **Stone and Space were rebuilt.** At first Stone was how tightly matter holds, and Space was how far apart places are. Both worked, and neither could be read: nobody would guess that Stone freezes a lake, or what a stretched mile looks like. Now the name tells you the effect. What was lost: water that sets hard in the air, and anything sealed in the ground.
- **Islands** are their own pieces cut out of the land, so the ground can stay a simple grid.

## Checks

`node tests/run.js A`, `S` or `B`, `node tests/read.js` and `node tests/stress.js`. Every check draws a sigil, reads it with the same reader that reads a hand, casts it, and measures the valley.

| Check | Result |
|---|---|
| Fourteen single laws, tuned against | 14 of 14 |
| **Second held-out set:** twelve combinations with the new Stone and Space, written before they were built, run once | **9 of 12** |
| The same twelve after two fixes and one longer check | 11 of 12 |
| First held-out set, from before the rebuild, run once | 12 of 14, honestly counted |
| The six of those that still apply | 6 of 6 |
| Random sigils cast on top of each other: crashes, bad numbers, lost water, stuck laws | None in 28 runs of six casts |
| Built sigils read back | 1,152 of 1,158 |
| Whole sigils drawn by a shaky simulated pointer, at three screen sizes | 48 of 48 |

The three misses, in `tests/HELD_OUT_RESULT.txt`:

- **A two-ring hole over the lake took almost nothing.** A fault. The lake piled up over the hole and drowned it. Fixed.
- **Space raised under a hanging lake didn't reach it.** A fault. The law's ceiling was lower than the lake. Fixed: a law cast at something in the sky reaches it.
- **A walker thrown by a mountain** was still falling when the check stopped looking. It does break when it lands. The check now waits two seconds longer.

The one still marked as a miss is a prediction that was wrong, not a fault: raised Gravity doesn't stop a hole.

One author wrote both the predictions and the engine, so this is weaker evidence than it looks. The real test is someone else saying what a sigil will do before they cast it.

## Limits

- **Not run on a real graphics card, an iPad or a phone.** It was checked in desktop Chrome with software rendering, where it's far too slow to judge speed. One step of the world, 30 times a second, typically takes 5 to 13 ms on the test machine. The heaviest pile of random three-ring casts took about 20 ms typically and 75 ms at worst, which would show as a stutter. The picture gets coarser by itself if frames run slow.
- **The six misread sigils** are all Stone with Space inside a leaning square with three rings.
- **Six cores have no law yet:** Fire, Water, Air, Lightning, Light and Silk. The page says so.
- **You can't stand on an island,** and water passes through them.
- **Water in the air is about 24,000 parcels** at most. More than that waits its turn on the ground.
- **At most 150 pieces of land** are in the air at once.
- Strengths and times are first guesses, set by eye.

## Files (`laws/`)

| File | Role |
|---|---|
| `law.js` | The law at a point, and the patches that change it |
| `land.js`, `flight.js`, `bodies.js` | Ground, lake and life; matter in the air; torn land and dummies |
| `world.js` | A sigil becomes patches; everything steps |
| `view/` | Light, valley, sky, water in the air, trees, holes, Ravyn |
| `marks.js`, `spell.js`, `flaws.js`, `plan.js`, `glyphs.js`, `drawings.js` | The reader, from `grammar/`. Only the ring count and the wording changed |
| `app.js`, `sound.js`, `index.html`, `style.css` | The page |
