# Open Heart

The third attempt, on the branch `open-heart`. It goes back to the Architect's Grammar (`SIGIL_SYSTEM.md`) and changes one thing in it: the heart of a sigil can be **any** glyph, not one of seven. Nothing that was in the repo is altered. The second attempt stays on `living-ink`.

Play it: `cd open-heart && python3 -m http.server`, then open the address it prints. It loads three.js and one font from the web.

![Six casts: a tree of fire, streamers of stone, copper gates, a steel cage, a blaze of living wood, a copper sun on a beam](figures/open_heart_casts.jpg)

## What went wrong last time

| Complaint | Cause | Now |
|---|---|---|
| Most spells sprayed gold | Every corner fired the same amber jet, and most drawings have corners | Twelve kinds of thing, twelve materials and twelve motions, each built separately. Colour comes from the material |
| It didn't feel like a sigil | The ring, heart and rim were gone, leaving loose doodles | They are back, and the magic circle around them is written from the reading |
| The mediums were pointless | They stood in for variety and all moved the same way | Removed. The spell makes its own substance |

## How the heart is read

A glyph is measured for twelve **habits**, each a general property of shape. Their **rank** gives them jobs:

1. The strongest is the **body**: what appears.
2. The second is the **substance**: what it is made of.
3. The third is the **motion**: what it does.

| Shape | As body | As substance | As motion |
|---|---|---|---|
| Sharp peaks *(Ember)* | a blaze | fire | leaps and flickers |
| Lines crossing at one point *(Rime)* | a crystal | ice | clicks round in steps |
| A closed shape with corners *(Force)* | a tower | stone | lifts and slams |
| Smooth open curves *(Gale)* | streamers | water | sways and streams |
| Dots, rays, circles in circles *(Lumen)* | a sun | light | pulses |
| Lines that branch *(Bloom)* | a tree | living wood | keeps growing |
| Separate loops *(Span)* | linked gates | night sky | blinks about |
| A line that winds | a winding stair | old copper | turns |
| Many crossings | a woven cage | silk | tightens |
| The same line, side by side | a procession | ghost-glass | beats |
| A smooth closed line | a floating vessel | pearl film | drifts |
| A lone line or fine point | a crown of blades | steel | stabs |

## Decisions

1. **The seven cores are now examples, not a list.** Their glyphs are unchanged, and six keep the meaning they had. Gale moved from wind to water, because a smooth wave reads as water. They get their meanings from the same rules that read a glyph nobody has drawn.
2. **Rank, not blending.** The old compounds mixed two materials and often gave mush. Here each trait has its own job, so nothing is averaged. Order matters: branches with a small star is a tree of ice, and a big star with small branches is a crystal of living wood.
3. **The caster's own lines build the thing.** A tree divides at the glyph's angles, a tower is cut to its outline, a stair takes its turns and direction, a procession is the glyph itself standing up. Two trees from two glyphs are different trees.
4. **Size is emphasis.** Drawing a part bigger makes it lead. This is the old blend ratio (§10) with a clearer effect.
5. **Vessel and rim come from the original.** A ring releases, a gap sprays, tiers strengthen, an arrow throws, a long line beams, ticks split, dots repeat, and a line underneath waits. The square Seat now extends to any shape of three to eight corners, with one guard at each.
6. **An unknown mark on the rim is read like a glyph too**, and what it means comes along with the spell. That replaces "stray marks at half strength" (§20).
7. **A counter-clockwise ring** draws the spell inward and turns its colours over. This keeps Inflow (§7) and makes it visible.
8. **The circle is writing.** Its script repeats your glyph and the runes for body, substance and motion. Its star takes its points from your drawing. Once you know the runes, you can read someone else's circle.

## Tests

| Test | Result |
|---|---|
| Expectations written before the reader (12 runes, 13 unseen glyphs, 11 vessel and rim cases, 5 variety and steadiness checks) | 37 of 41 on the first full run, 41 of 41 after fixes |
| 12 fresh glyphs, written after tuning, run once | **11 of 12**: a trident read as a crystal |
| Variety over 400 invented sigils | All 12 bodies and all 12 substances appear, none in more than a fifth |
| The same sigil in a shakier hand | Same body more than 85% of the time |

The same author wrote the tests and the reader, and some tests accept more than one answer. The better test is someone else guessing before they cast.

## Known limits

- **Overlaps create traits.** Where two parts touch, the reader may see a branch or a crossing you didn't mean. Leave space between parts.
- **Trident-like glyphs** read as lines crossing at a point.
- **Not carried over yet:** room resources, creatures (Effigy), eye and pressure triggers, keys and links between sigils, and quality or flaws. There is no target to hit.
- **Hook, Thorn, Coil and Bolt** on the rim aren't recognised as their old modifiers. They are read as glyphs.
- **Checked only** in desktop Chrome with software rendering, at desktop and phone sizes. Not on an iPad or a real graphics card.

## Files (`open-heart/`)

| File | Role |
|---|---|
| `reader.js` | Vessel, heart, rim, sill, and the twelve habits |
| `measure.js` | Shape measurements it relies on, carried over from `living-ink` |
| `forge.js` | The twelve bodies |
| `substance.js` | The twelve substances, twelve motions, and what each sheds |
| `stage.js` | The cloister, the magic circle and the casting |
| `words.js`, `drawings.js`, `app.js`, `index.html` | Wording, runes and samples, the page |
| `tests/` | `node tests/run.js`, and `node tests/fresh.js` for the fresh glyphs |
