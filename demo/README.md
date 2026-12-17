# Sigil demo (v1)

A drawing pad for the iPad that reads a sigil and scores it, following
[`docs/SIGIL_SYSTEM.md`](../docs/SIGIL_SYSTEM.md). No animations: you draw, Strike, and get
the reading (§11.4) with a plain-language version, the parse tree (§11.2) and the numbers
(§12, §14). Sigils you keep go into a spellbook (§20.2).

Live: <https://drawnspells.vercel.app> (drawing demo) · <https://drawnspells.vercel.app/fx> (with effects) ·
Design notes: [`docs/SIGIL_DEMO_SDS.md`](../docs/SIGIL_DEMO_SDS.md)

## The effects page (`/fx`)

The same demo with a procedural particle layer (SDS §24): every Strike and every spellbook
Cast plays an effect composed from the reading (material from the heart, rig from the vessel
and form, operators from the modifiers, direction from polarity, spray from the gap, noise
from quality). **↻ Replay** (R) plays the last cast again; **🎲 Surprise** draws and casts a
random sigil. Uses WebGL where available and falls back to Canvas 2D (force it with
`?fx&canvas2d`). Locally, open `index.html?fx`.

Effects keep their size relative to the sigil on any screen: the numbers in `FX_TUNE` are in
"tuning pixels" (a phone, short side `refShortSide` = 380 px), the effect is simulated in those
units, and the renderer scales it up by the stage's short side ÷ 380, so on a monitor sizes,
speeds and distances all grow with the sigil.

To fine-tune the effects, rig and operator numbers are in `FX_TUNE` at the top of `fx.js`; what
the cores are made of, the eight laws that combine them and the looks of each state are in
`CORES`, `LAW_TUNE` and `KINDS` in `substance.js`. The catalogue is SDS §24.13.

## Using it

1. **Ink on** (default): draw with the Apple Pencil or a finger. Once the Pencil has touched
   the screen, finger touches are ignored while inking (palm rejection).
2. **Ink off**, then **tap the heart** (inside the innermost ring) to **Strike** (§13). A tap
   outside the heart doesn't seal. Pencil pressure on the tap adds up to +10% launch speed.
3. Any new stroke, Undo or Clear unseals the sigil.
4. **Fit overlay** shows the ideal shapes the engine fitted to your ink, with each part's *q*.
5. **Practice aids** opens a faint guide sigil (dots mark where each stroke starts; the arrow is
   the ring's direction):
   - **Craft a spell**: pick v1 attributes and the guide redraws.
   - **Random sigil**: roll a random v1 sigil.
   - **✍︎ Draw it for me** (`D`): inks the crafted or rolled sigil onto the canvas, drawn
     perfectly at Arm size, and turns Ink off so one tap on the heart Strikes it.
   After a Strike, the panel compares your reading with the target.
6. **Spellbook**: a working sigil with a compound or a modifier is a **discovery** (§20.2) and
   is recorded by itself under a generated name ("Greater Forked Shard-Shot"). **Inscribe**
   keeps any other sealed sigil. Each page can be:
   - **Cast**: read again as a book page (§13: quality locked at inscription, Arm class),
   - **Traced**: drawn as the practice guide, to drill it,
   - **Inked**: your own strokes put back on the canvas,
   - **Renamed** or **deleted**.
   Pages are kept on this device; **Export** / **Import** move them as a JSON file.
   **Clear spellbook** tears out every page; **Clear unlabelled** (shown once you have labelled
   drawings) keeps only those.
7. **Label drawings (test cases)**, above the reading: type what you mean to draw, or press
   **Use practice target** to take the crafted or rolled target's name. While an intent is set,
   Strike as usual and press **Save labelled drawing**: each drawing becomes its own page (never
   merged with another), even when the reader can't read it, with your intent beside what it read.
   Intents taken from the target are checked: ✓ as intended or ✗ not as intended. Discoveries aren't
   recorded automatically while labelling. **✕** stops labelling. Export the book to collect them.

Desktop keys: `I` toggles ink, `Z` undoes, `C` clears, `D` draws the crafted sigil, `Space` strikes the heart.

## v1 vocabulary

| Layer | In v1 | Later |
|---|---|---|
| Vessel | Ring, Seat, 1–3 tiers, cw/ccw (Outflow/Inflow/Turning), gaps, Mouth | — |
| Heart | All 7 cores, two-core compounds (§10), twin cores, raw blends | stroke-order variants |
| Rim | Barb, Lance, Spoke, Bead, Bar, by fore / aft / flank sector | Hook, Thorn, Coil, Bolt, Effigy |
| Sill | — | all triggers, ties, keys |

## How it reads a drawing

`engine.js` follows §5 and §11.3:

1. **Vessel**: arcs that share a centre and radius are grouped into rings (so a pen lift mid-ring
   is fine); squares are seats. Tiers are nested vessels of the same kind.
2. **Whole-sigil fit**: an affine fit of the outer vessel gives shear and stretch; the crown
   core gives rotation (§6, "the crown"). Every part is then measured in that frame, so a
   uniformly italic sigil is clean, angled aim (§12.2).
3. **Heart**: strokes are split into cores (contiguous in drawing order). Each candidate is
   checked by topology (loops, dots, free ends) and confirmed by a template fit, which
   gives its residual ε.
4. **Rim**: marks are classified by shape, placed by clock angle, and assigned fore / aft / flank
   around the barb or lance (§8.1).
5. **Measure**: *q* = 1 − smoothstep(0.03, 0.25, ε); Q = min(vessel, weighted mean of the
   rest); stamps, power, η and drain exactly as §12.3 and §14.2.

The guide sigils, the random sigils and the tests all come from `sigil.js`, a port of
`tools/sigil_render.py`, so the guide is the same geometry as the doc's figures.

## Demo assumptions

- Anchor: the page faces you, and screen-up is world-up.
- Size: a vessel radius of ¼ of the canvas's short side = 25 cm (Arm class).
- Room: costs are shown against the Old Forge (§14.3); nothing drains or recovers.
- Finger input has no pressure, so it reads as 0.5.
- Device noise floor: 4° of closure gap and 1.5 px of residual (`TUNE` in `engine.js`).

## Tests

```
cd demo && node tests/run.js && node tests/chemistry.js
node tests/heldout.js   # the held-out compounds: a report, currently 5 of 9 (SDS §24.14)
```

Known-answer tests: the doc's worked examples, every core, the §12 distortions (a 14° shear
must measure as 14°), pen lifts, random crafted sigils, spellbook round-trips, and words
for every random sigil.

## Files

| File | Role |
|---|---|
| `index.html`, `app.js` | The page: canvas, ink toggle, Strike, panels |
| `engine.js` | The reader: strokes → parse tree → spell, readout |
| `describe.js` | Plain-language reading, generated names, the discovery rule |
| `book.js` | Spellbook pages: storing ink, casting from a page, trace guides |
| `fx.js` | The effects layer (loaded only on `/fx`) |
| `substance.js` | What the cores are made of and the laws that combine them (used by `fx.js` and the readout) |
| `vercel.json` | Serves `/fx` from the same `index.html` |
| `sigil.js` | Ideal geometry (port of `tools/sigil_render.py`) for templates, guides and tests |
| `tests/run.js` | Known-answer tests |
| `tests/chemistry.js` | Every mixture and polarity simulated without a browser; the training compounds |
| `tests/heldout.js` | Nine compounds the laws were not tuned on (SDS §24.14) |
| `tests/sim.js` | The headless simulation both use |
| `tests/fx_frames.html` | Contact sheets with a stepped clock (driven by `tools/fx_frames.py`) |

## Running locally

Any static file server, e.g. `cd demo && python3 -m http.server`, then open it from the iPad on
the same network. ES modules need http, not `file://`.
