# Laws

An engine whose physics can be broken, on the branch `architects-laws`, in the folder `laws/`. It starts from `architects-grammar`, which is untouched, like every earlier branch.

Play it: `cd laws && python3 -m http.server`, then open the address it prints. It loads three.js and one font from the web.

![Aiming a three-ring sigil; the lake rising; the lake set hard in the sky; a waterfall out of a tear; land torn up through a forest; Ravyn after too many laws](figures/laws.jpg)

## Why

Every earlier version cast spells *inside* physics. Gravity was 9.81, and a gravity spell was one more force in a room 14 metres across. The Architects shape physics. So here a sigil doesn't act on anything. **It changes the law of a place, and everything there obeys.**

## The rule

Every point in the valley has its own answer to four questions.

| Core | The question | Raised | Lowered (an arrow pointing in) |
|---|---|---|---|
| **Gravity** | Which way is down, and how strongly? | Three times the weight. Land packs down, flyers fall | Up is down. Water and loose earth rise |
| **Stone** | How tightly does matter hold? | Water sets hard, on the ground or in the air | Bedrock flows. When it ends, loose land sets where it is |
| **Life** | How readily does life spread? | Barren ground turns to forest | Forest and flesh turn to dust |
| **Space** | How far apart are places? | A step becomes a mile | Two places touch: a tear |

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
| Square | It stays until you let it go. Three at most |
| Arrow out | The changed place travels to where you tap |
| Arrow out and a square | It stays with whatever is nearest |
| Long line | A road from you to where you tap |
| Ticks, dots, bar, curl, line underneath, gap | Splits, repeats, a wall, lasts, waits, leaks |
| A lean | Down leans with it, twice as far |

**Two cores** break both laws in the same place. Gravity and Stone, both lowered, tear up a hillside and leave it in the sky, because Stone comes back a moment before Gravity does.

## What nobody wrote

- **A lake hangs in the sky** at the top of a lowered-Gravity patch, because above the edge down is down again. So everything that rises comes to rest at the edge of the law.
- **Order matters.** Loosen Stone, then lower Gravity: if Stone ends first you get islands. If Gravity ends first it rains land.
- **Two lowered Gravities** together pull harder than bedrock holds, so the ground tears without touching Stone.
- **Loose land under a leaning Gravity** settles into a slope, exactly square to its new down.
- **Trees** remember which way was up while they grew. Torn land takes its trees with it.
- **A tear does nothing** where Gravity is lowered. Nothing falls in.

## Combat

There's no damage number. The changed world does the harm: things fall, sink, are sealed in, are rooted, turn to dust, or are under a hillside when it comes down. The dummies differ only by what they're made of.

| Dummy | So |
|---|---|
| Walker | Flesh. Life roots it or turns it to dust. It floats at the waist in loose ground |
| Brute | Stone. Slow to rise, quick to sink, and it comes apart if Stone goes low enough |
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
- **No Rapier.** I'd planned to keep it for solid things. Round bodies against land that changes shape every step turned out simpler to write than to rebuild its ground each time. It also let stretched space and tears apply to solid things directly.
- **Islands** are their own pieces cut out of the land, so the ground can stay a simple grid.

## Checks

`node tests/run.js A` and `node tests/read.js`. Every check draws a sigil, reads it with the same reader that reads a hand, casts it, and measures the valley.

| Check | Result |
|---|---|
| Twelve single laws, tuned against | 12 of 12 |
| Fourteen combinations, written before the engine, run once | 13 of 14 on paper, **12 of 14** honestly. See `tests/HELD_OUT_RESULT.txt` |
| The same fourteen after fixing the one bug that caused it | 14 of 14 |
| Built sigils read back | 1,152 of 1,158 |
| Whole sigils drawn by a shaky simulated pointer, at three screen sizes | 48 of 48 |

One author wrote both the predictions and the engine, so this is weaker evidence than it looks. The real test is someone else saying what a sigil will do before they cast it.

## Limits

- **Not run on a real graphics card, an iPad or a phone.** It was checked in desktop Chrome with software rendering, where it's far too slow to judge speed. One step of the world takes 6 to 13 ms on the test machine, 30 times a second, and up to 37 ms at worst. The picture gets coarser by itself if frames run slow.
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
| `view/` | Light, valley, sky, water in the air, trees, tears, Ravyn |
| `marks.js`, `spell.js`, `flaws.js`, `plan.js`, `glyphs.js`, `drawings.js` | The reader, from `grammar/`. Only the ring count and the wording changed |
| `app.js`, `sound.js`, `index.html`, `style.css` | The page |
