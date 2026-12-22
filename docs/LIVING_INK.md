# Living Ink

A second attempt at the drawn magic language, on the branch `living-ink`. It sits beside the Architect's Grammar and replaces nothing: `INSPIRATION.md`, `docs/SIGIL_SYSTEM.md` and `demo/` are untouched.

Play it: `cd living-ink && python3 -m http.server`, then open the address it prints. It loads three.js and one font from the web.

![Six casts: a teardrop, a whirl on water, a star, a net over moths, an invented ring of arrows, and an eye on paper](figures/living_ink_casts.jpg)

## Why the last version felt flat

In the Architect's Grammar, the heart of every sigil is one of seven glyphs, and each glyph names a substance. That puts a ceiling on emergence. A new sigil can only be a new mixture of seven known things, and a shape outside the list is a "stray mark" at half strength (§20).

The project's own test showed the ceiling. When nine compounds were held out, five of nine behaved as described, and random three-core mixtures came out as "generic sparkly mush" (`SIGIL_DEMO_SDS.md` §24.14). Better mixing rules wouldn't fix that, because the meaning was in the list of glyphs and not in the drawing.

## The idea

**A sigil is a verb. The world supplies the nouns.**

There are no element glyphs, no form marks and no recogniser. The reader measures shape, and eight laws turn shape into behaviour. All eight apply to every drawing, all the time. What a spell looks like depends on what is lying there: the same whirl is a waterspout over water and a ring of rock over stones.

| Law | What is measured | What it does |
|---|---|---|
| **A line carries** | Direction along each stroke | Sweeps things from pen-down to pen-up. A line growing out of a shape runs away from it. |
| **A point throws** | Angle of every corner, and how many lines meet there | Pushes outward, harder the sharper it is. If the points don't balance, the whole spell flies the way they lean. |
| **A turn whirls** | Total winding | Counter-clockwise lifts, clockwise presses, like a screw. |
| **A closed line holds** | Enclosed area, found by flood fill | Keeps and floats what is inside, and swells into a 3D body with the outline's own shape. An opening lets the contents out. |
| **A crossing binds** | Where strokes cross | Pins things, and stops the crossed lines from carrying. |
| **A dot gathers** | Very small strokes | Draws loose things in. |
| **A wavering line rocks** | Alternating bends | Lifts and drops things in travelling waves. |
| **A mark said again changes things** | Whether two marks are the same shape, and what turns one into the other | Carries things from the first to the second and applies the same change: larger, smaller, turned, mirrored. |

The last law is the one that makes this a language and not only a physics toy. The mark can be anything. Nobody has to define it, because its meaning is the *difference* between the two times you drew it. Players can coin words.

## Decisions, and where they leave the guide docs

1. **Dropped the seven cores and the category axis.** This is the biggest departure. The inspiration doc puts category first (§3), and room resources depend on it (§12).
2. **Meaning comes from marks people already read alike.** Research on diagrams finds that lines, boxes, blobs and arrows are understood from their shape and context ([Tversky, *Visualizing Thought*](https://www.tc.columbia.edu/faculty/bt2158/faculty-profile/files/2011_Tversky_VisualizingThoughts.pdf)). The link between spiky or round shapes and matching sounds held up across 25 languages ([Ćwiek et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC8591387)). That shared sense is what makes a new sigil's result *expected*. Applying it to spells is this project's guess, not something those papers tested.
3. **Carriers are derived, not drawn.** There is no barb for "projectile" or square for "ward". Unbalanced points fly, balanced points burst, closed lines hold. A teardrop is a projectile that carries its contents because of its shape.
4. **A closed line works like brackets.** A dart inside a ring pushes but can't leave. This gives the grammar nesting without a special rule. It was added because a relation test failed without it.
5. **No quality score.** With no ideal form there is no wrong drawing, only a different one. This drops the inspiration doc's Measure stage (§9) as a judge. A shaky hand still shows, as turbulence in the light. Pen speed and pressure set how long and how hard the spell acts.
6. **Direction is a screw, not outflow and inflow.** Everyone has undone a lid, so lift and press can be guessed. "Sunwise gives" has to be taught.
7. **You draw on the world.** The pad is gone. Ink goes straight onto the pool, then rises out of it. Colour shows which law each bit of ink is obeying, in the ink, the words and the light.
8. **The world stays changed.** Stones lie where a spell left them, so casts can build on each other. Clear resets the pool.
9. **Every sigil has a spoken name you can work out.** Each law has a consonant, hard for sharp and soft for round. The vowel opens as the law gets stronger, and saying a mark twice doubles a syllable. Sigils that behave alike sound alike.
10. **Kept from the guide docs:** a language and not a list, physics and not dice (the same drawing gives the same reading and the same movement of objects; only the sparks are random), flaws as information, the visible deformation of the sigil into the spell, and the plain-language readout.

## Testing emergence

Emergence here means: *a drawing nobody has tried can be interpreted, and does what you'd expect.* That can be tested, so the expectations were written and committed before the engine existed (`292d97c`). Every check measures how objects moved in the simulated world, not what the reader said.

| Test | Result |
|---|---|
| **Set A**, 12 drawings, may be tuned against | 9 of 12 on the first untuned run, 12 of 12 after fixes |
| **Relations**, 8 rules over random drawings | All 8 meet their pass marks on two separate batches of 40 |
| **Set B**, 14 held-out drawings, run once | **10 of 14** |

The relations are the strongest evidence, because they name no sigil. For any random drawing: turn it and the effect turns, mirror it and the whirl reverses, ring it and more stays in, net it and things move less, repeat it larger and things grow. The mirror test also caught a real cheat: dots had a built-in swirl that nothing in the drawing justified.

**What this doesn't show.** One author wrote both the expectations and the engine, so set B is a weaker test than it looks. The real one is a person who hasn't read this page saying what a drawing will do before casting it.

### The four misses, left as they are

| Drawing | Expected | What happened | Likely cause |
|---|---|---|---|
| Fish | Swims nose first | Drifts tail first | The two tail corners outweigh the nose |
| House | Stays, or rises toward the roof | Slides away from its roof | The eaves are sharper than the roof point |
| Spider's web | Stillest of all | Still, but not under the 40% limit | Some contents move before they are pinned |
| Scribble | Grips | Grips, but moves more than the limit | Loops and corners fight the crossings |

Fish and house share a cause: broad ends made of two corners count as two points. A rule for blunt ends would probably fix both, but set B would then be spent, so that needs new held-out drawings.

## Not here yet

- **Room resources.** The economy was keyed to elements. A version that fits would charge by law (motion, binding, change of size), or by what is moved.
- **Triggers, traps and links between sigils.** The repeat law could do links across a room, using the same matching.
- **Size and place.** Every cast rises to the same size, so drawing small or off-centre doesn't matter yet.
- **Tuning by feel.** The laws' strengths are first guesses. They have been checked for direction, not for fun.
- **A real device.** It was tested in desktop Chrome with software rendering, at desktop and phone sizes. It lowers its resolution when frames run slow, but it hasn't been run on an iPad or in VR.

## Files (`living-ink/`)

| File | Role |
|---|---|
| `reader.js` | Strokes to reading: the eight measurements |
| `world.js` | Reading to field, the simulation, and the measurements tests use |
| `words.js` | The sentence, the reasons and the spoken name |
| `stage.js` | The 3D scene, built from the reading |
| `app.js`, `index.html` | The page |
| `drawings.js` | Example and random drawings |
| `tests/` | `node tests/run.js` for set A and the relations (a few minutes), `node tests/run.js B` for set B |
