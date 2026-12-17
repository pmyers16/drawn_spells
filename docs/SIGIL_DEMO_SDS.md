# Sigil Demo v1 — Software Design Specification
### How the iPad demo turns ink into a reading of *The Architect's Grammar*

> **Status:** Describes the v1 demo as built (`demo/`, branch `fx_layer`): the reader (commit `610aa82`), plus the spellbook, plain-language reading and the effects page (SDS §24) added afterwards. Last updated 17 Dec 2026: effects scale with the screen, Draw it for me, lance sweep.
> **Relationship to the SRS:** [`SIGIL_SYSTEM.md`](SIGIL_SYSTEM.md) is the requirements document and the ground truth. This document records *how* the demo meets it, every decision made where the SRS was silent or ambiguous, and every place the demo deliberately does less. A plain section reference like **§12.3** points at the SRS; **SDS §7.2** points at a section of this document.
> **Audience:** whoever extends the demo next (v2: sills, the remaining rim marks) or ports the reader into the game engine.

---

## Contents

1. [Scope](#1-scope)
2. [Architecture](#2-architecture)
3. [Data model and coordinate frames](#3-data-model-and-coordinate-frames)
4. [The reading pipeline](#4-the-reading-pipeline)
5. [Stage 1 — Capture](#5-stage-1--capture)
6. [Stage 2 — Vessel detection](#6-stage-2--vessel-detection)
7. [Stage 3 — The whole-sigil frame](#7-stage-3--the-whole-sigil-frame)
8. [Stage 4 — Belonging](#8-stage-4--belonging)
9. [Stage 5 — The heart: segmentation and core recognition](#9-stage-5--the-heart-segmentation-and-core-recognition)
10. [Stage 6 — The rim](#10-stage-6--the-rim)
11. [Stage 7 — Measuring quality](#11-stage-7--measuring-quality)
12. [Stage 8 — The hand](#12-stage-8--the-hand)
13. [Stage 9 — Interpretation and budget](#13-stage-9--interpretation-and-budget)
14. [Stage 10 — Readout and outputs](#14-stage-10--readout-and-outputs)
15. [User interface](#15-user-interface)
16. [Practice aids, plain words and the spellbook](#16-practice-aids-plain-words-and-the-spellbook)
17. [Testing](#17-testing)
18. [Deployment](#18-deployment)
19. [Traceability: SRS section → implementation](#19-traceability-srs-section--implementation)
20. [Deviations and interpretations](#20-deviations-and-interpretations)
21. [Tuning constants](#21-tuning-constants)
22. [Known limitations and risks](#22-known-limitations-and-risks)
23. [Roadmap](#23-roadmap)
24. [Visual effects: procedural composition](#24-visual-effects-procedural-composition)

---

## 1. Scope

### 1.1 What v1 must do

From the request: on an iPad, **draw a sigil, have it recognised, and have it scored as the SRS describes**. No animation. Further requirements were added during design and after the first build:

| # | Requirement | Source |
|---|---|---|
| R1 | Draw with Apple Pencil or finger on an iPad. | Request |
| R2 | Recognise the drawing as a parse tree (§11.2) and interpret it (§11.3). | Request, SRS |
| R3 | Score it: residual → *q* → Q → stamp, power, efficiency, cost (§12, §14). | Request, SRS |
| R4 | An **ink on/off toggle**, so the Strike tap isn't read as ink. | User |
| R5 | **Seal by tapping the heart with ink off** (the Strike, §13). | User |
| R6 | A **practice-aids toggle** with two modes: craft a spell from attributes, or roll a random sigil, both limited to v1. | User |
| R7 | Committed to the `magic_system` branch and hostable live. | User |
| R8 | Access to a **spellbook** (§20.2, §13 Spellbook page). | User, after v1 |
| R9 | A **plain-language description** of the reading, if it doesn't weigh the demo down (left to the designer). | User, after v1 |

### 1.2 The v1 vocabulary (decision)

The full SRS vocabulary is about 30 distinct marks. Recognising all of them reliably in a first demo would spread the effort thin, so v1 was cut to the parts that exercise every *rule* of the grammar at least once:

| Layer | In v1 | Deferred |
|---|---|---|
| Vessel | Ring, Seat, 1–3 tiers, direction (Outflow / Inflow / Turning), gap, Mouth, no vessel (raw) | — |
| Heart | All 7 cores, two-core compounds, twin cores, raw blends (3+) | Stroke-order variants (§6) |
| Rim | Barb, Lance (form); Spoke, Bead, Bar (modifier) | Hook, Thorn, Coil, Bolt, Effigy |
| Sill | — | Everything in §9 |
| Other | Air/page anchor only | Conduits, keys, gates, rituals, counter-magic, strays as traits |

**Rationale.** The three v1 modifiers cover all three sector roles (fore / aft / flank) and the three kinds of behaviour (split power, repeat, reshape). Barb and Lance cover both form marks that aim. Every vessel rule (Laws II, IV, VII) is in. What's deferred is either a new subsystem (sills, links) or more of the same kind of rim mark.

---

## 2. Architecture

### 2.1 Platform decision

**A static web page**, not a native iPad app.

| Option | For | Against |
|---|---|---|
| **Web page (chosen)** | No install, no developer account; Safari exposes Apple Pencil pressure through Pointer Events; same code runs in Node for tests; one-line hosting. | No Pencil hover or roll angle; Safari gesture quirks to suppress. |
| Native Swift / PencilKit | Best latency and Pencil data. | Needs Xcode, signing and a device build; no test harness in the same language as the figure tools. |
| Game engine (Unity / Godot) | Closer to the eventual game. | Heavy for a demo whose job is to validate the grammar. |

No framework and no build step: plain ES modules. This keeps the reader portable. `engine.js` has no DOM dependencies and runs unchanged in Node and the browser.

### 2.2 Modules

```
demo/
├── index.html      layout, styles, panel markup
├── app.js          UI: canvas, pointer capture, ink toggle, Strike, panels, practice aids
├── engine.js       the reader: read(strokes) → parse tree, spell, readout, overlay parts
├── describe.js     words: plain-language reading, generated names, the discovery rule
├── book.js         spellbook pages: stored ink, cast from a page, trace guide from a parse
├── sigil.js        spec model + ideal geometry (port of tools/sigil_render.py), flaws, layout
├── tests/run.js    known-answer tests (node)
├── package.json    { "type": "module" } so Node loads the ES modules; no dependencies
└── README.md       how to use, run and test
```

Dependency direction: `app.js → book.js → describe.js`, `book.js → engine.js → sigil.js`; tests use everything except `app.js`. Nothing depends on `app.js`, and only `app.js` touches the DOM (`book.js` touches `localStorage`, guarded).

### 2.3 Key decision: one geometry source

`sigil.js` is a line-for-line port of `tools/sigil_render.py` (glyphs, rim marks, vessels, tiers, gaps, flaws), restricted to v1. That one module produces:

- the **templates** the engine fits against (cores and rim marks),
- the **guide** the player traces,
- the **synthetic drawings** the tests read back,
- the **target reading** shown in practice aids.

**Rationale.** The SRS says its figures are generated from the same rules it describes (header note), and suggests using them as known-answer tests (§24, next steps). Sharing the geometry means the shape a player is taught, the shape the engine expects, and the doc's figures can't drift apart.

---

## 3. Data model and coordinate frames

### 3.1 Input stroke (what the canvas records)

```js
{ pointerType: "pen" | "touch" | "mouse",
  pts: [{ x, y, t, p }] }   // CSS px (y down), ms timestamp, pressure 0..1
```

### 3.2 Four frames

Getting the frames right is most of the work. Each stage uses the frame where its question is simplest.

| Frame | Definition | Used for |
|---|---|---|
| **Screen** | CSS px, y down | Capture, drawing, overlay |
| **Y-up** | Screen with y negated | All maths (so counter-clockwise is positive, as in the renderer) |
| **L (normalised)** | `L = P⁻¹ (x − c)` where *c* is the outer vessel's centre and *P* the symmetric (stretch + shear) part of its affine fit | Belonging, heart segmentation, core recognition. Outer vessel ≈ unit circle; rotation not yet known. |
| **F (canonical)** | `F = W⁻¹ (x − c)`, `W = P · R(crown)` | Rim clock angles, sectors, gap position. Crown points up; outer vessel radius 1. |

Clock angles follow the SRS and the renderer: 0° = 12 o'clock, increasing clockwise.

### 3.3 Outputs

`read()` returns:

```js
{ ok, parse,      // §11.2-shaped parse tree
  spell,          // §23-shaped spell description + readout + parts
  readout,        // §11.4 line
  parts,          // fitted ideal shapes in screen coords, for the overlay
  heart,          // { c, r } screen circle: where a Strike must land
  frame, notes }  // whole-sigil transform; human-readable warnings
```

The parse tree keeps the SRS's field names (`vessel.tiers`, `direction`, `gap_deg`, `heart[].core/area/q/crown_deg`, `rim[].mark/clock/q`, `whole.shear_deg/stretch/rotation_deg/speed/pressure/hesitations`). Demo-specific additions are marked in place (`topology`, `topology_ok`, `confidence`, `runner_up`, `size_cm`, `pressure_source`).

---

## 4. The reading pipeline

The SRS pipeline (§5) has nine stages; §11.3 has ten interpretation steps. The demo's `read()` runs them in this order:

```
 raw strokes
   │ 1 Capture        y-up, resample 3 px, duration, pressure, hesitations, dot test
   │ 2 Vessel         arcs → rings (pen lifts OK); squares → seats; nesting → tiers
   │ 3 Whole frame    affine fit of outer vessel → P; normalise to L
   │ 4 Belonging      heart / rim candidates / strays   (§4 rules)
   │ 5 Heart          split into cores (draw order) → topology + template → crown
   │   (frame)        W = P·R(crown); canonical frame F
   │ 6 Rim            group touching strokes → classify → clock angle
   │ 7 Measure        residual ε → q per part → Q        (§12.3)
   │ 8 Hand           speed, pressure, hesitations, overshoot, tremor (§12.4)
   │ 9 Interpret      §11.3 steps 1–9: polarity, leak, compound, fore, carrier,
   │                  modifiers, aim/spin/stretch, Q caps, budget
   ▼10 Readout        §11.4 line, numbers, parse tree, overlay parts
```

**Decision: topology before templates (§5.1) for cores only.** The SRS asks for topology first because it survives skew. For cores this is what tells Force (one loop) from Ember (open), and Lumen (loop plus dot) from Force. Rim marks are small and few, so simple geometric rules in the radial frame work better than topology there (SDS §10).

**Decision: the reader is pure.** `read()` has no state and no side effects. The Strike runs it once over all strokes. The SRS's "nothing fires until Sealed" (§5.3) is enforced by the UI calling the reader only on Strike, not by the reader.

---

## 5. Stage 1 — Capture

| Decision | Detail | Rationale |
|---|---|---|
| Resample at 3 px | Uniform arc-length spacing; raw samples kept for timing. | Fits and nearest-point searches need even density; Pencil events arrive at uneven rates. |
| Coalesced events | `getCoalescedEvents()` on each `pointermove`. | The Pencil reports at about 240 Hz; frames arrive at 60–120 Hz. Without coalescing, fast strokes lose their corners. |
| Pressure | Pen: `e.pressure`. Touch and mouse: fixed **0.5**. | Fingers report no real pressure. 0.5 makes the §12.4 pressure factor (0.8 + 0.4 p) exactly 1, so finger drawings aren't penalised. The readout says which source was used. |
| Hesitation | Movement under 1.5 px for more than 150 ms mid-stroke counts once. | §12.4 defines a hesitation as a pause over 150 ms. 1.5 px allows for hand jitter during the pause. |
| Dot test, pass 1 | Bounding-box diagonal under 14 px **or** path length under 16 px. | Taps, before the sigil's size is known. |
| Dot test, pass 2 (after normalising) | Extent under 0.06 vessel radii; **or** extent under 0.13 with path length over 2.2 × extent, unless it's a clean closed loop. | People draw a dot as a tap *or* a little scribble. A diagonal spoke, a barb's arrowhead and Span's small loops are all compact too; "never a clean line or a clean loop" is what separates them (found by the tests, SDS §17). |

---

## 6. Stage 2 — Vessel detection

### 6.1 Rings from arcs

For every non-dot stroke over 60 px across:

1. **Kåsa circle fit** (algebraic least squares), giving centre, radius and relative residual.
2. **Angular coverage** around that centre: 360° minus the largest angular gap between samples.
3. If coverage exceeds 180°, also an **affine ellipse fit** (SDS §7.1) so stretched rings qualify.

A stroke is a ring **arc** if (Kåsa residual < 0.13 **or** ellipse residual < 0.06) **and** coverage ≥ 40° **and** its length is consistent with that coverage.

Arcs are then **grouped** when their centres lie within 0.2 R and their radii within 12%. A group whose combined coverage is at least 190° is a ring.

**Decision: allow pen lifts in the ring.** The SRS (§6) warns that "players lift the pen unpredictably". Grouping arcs by shared circle, not by stroke, means a ring drawn in two or three pieces is one vessel. The 12% radius tolerance sits below the ideal tier spacing (0.8, a 20% step), so tiers don't merge into one ring.

### 6.2 Seats

A stroke with **two or more sharp corners** (turn over 50° at a sample spacing of 0.08 R, with non-maximum suppression) and coverage over 180° is fitted as both a circle and a square (affine, SDS §7.1). It's a Seat if the square fits better. With exactly two corners, the square must win by 40%.

**Rationale.** A seat with a wide Mouth can lose two corners into its gap (found by the random tests), so "four corners" alone is too strict. Comparing fits instead of trusting a corner count also stops a wobbly ring with three kinks from becoming a seat. Seats must be a single stroke in v1 (SDS §22).

### 6.3 Choosing the vessel and its tiers

- **Outer vessel:** the largest candidate that **contains heart content**, meaning at least one non-dot stroke over 0.12 R across with its centroid inside 0.75 R. This stops a bare Lumen core (a circle with a dot in it) from being read as an empty vessel with a dot heart.
- **Tiers:** other candidates of the **same kind**, centred within 0.3 R, with radius ratio between 0.55 and 0.97, kept as a strictly nested chain. More than three is overload (§20.3).
- A core-sized loop (Lumen at about 0.29 R) falls below the 0.55 ratio and stays in the heart.

### 6.4 Direction and gap

Both are measured in the **canonical frame F**, so a gap's clock position is relative to the crown, as §7 implies ("in the plane of the sigil, in the direction of the gap").

- **Direction:** the summed signed sweep of clock angle along each tier's strokes, in drawing order. Positive means clockwise (Outflow).
- **Gap:** the largest angular gap among the tier's samples, minus the **device noise floor of 4°**. Sealed if under 3° (§7).
- **Overshoot:** total sweep beyond 360° (reported as stray sparks over 10°, §12.4).
- **Which gap leaks:** the **largest gap over all tiers** (SDS §20).

---

## 7. Stage 3 — The whole-sigil frame

### 7.1 Affine fit to an analytic ideal

The outer vessel is fitted by **ICP against an analytic curve**: unit circle (Ring) or square of half-side 0.9 (Seat, matching the renderer). The model is drawn ≈ A · ideal + c. Each iteration maps the drawn points back through A⁻¹, takes the nearest ideal point, and solves linear least squares for (A, c). Twenty-five iterations converge for any distortion within the SRS's caps.

**Rationale.** It works with gaps, needs no point correspondences, and gives the full 2 × 2 matrix the SRS's decomposition needs (§12.1).

### 7.2 Where rotation comes from (key decision)

A circle has no orientation. The ring's affine fit determines A only up to a rotation applied to the circle first. So:

1. **P = √(A Aᵀ)**, the symmetric (stretch + shear) part, is taken from the ring. For a Seat, A is kept whole and only its rotation is reduced mod 90°, since a square does show its orientation. The core's crown is then measured relative to the square, and a Lumen Seat spins with the square.
2. The **crown** comes from the **crown core** (§6, "The crown"): the largest core with the most orientation, ranked Ember / Bloom (unique), then Force, then Gale / Span (axis), then Rime (60°), then Lumen (none → world-up).
3. **W = P · R(crown)** is the whole-sigil transform, decomposed as **W = R(ρ) · [[a, b], [0, d]]**. That gives rotation ρ (clockwise positive), shear atan(b / a) (positive leans right), stretch (a, d) and aspect a / d. This is exactly the order of `Flaw.matrix()` in the renderer, so a 14° shear applied by the test tools reads back as 14° (SDS §17).

**Alternative considered:** a joint least-squares fit of one W over vessel plus cores plus rim, each part with its own position and scale. That's the purest reading of §5.2 ("one affine fit for the whole sigil"). It was set aside for v1 because it's slower (alternating ICP over every part) and harder to make converge when a core is badly drawn. The consequence is in SDS §20: when a ring and a core disagree, the core takes the blame.

### 7.3 No vessel (raw sigil)

With no vessel, the frame comes from a **full affine fit of the crown core** to its template, scaled so the glyph's radius maps to 0.416 (its size in a unit ring). Rim marks then have nothing to attach to and become strays.

---

## 8. Stage 4 — Belonging

Implemented per §4 in the normalised frame L, with radius measured relative to the vessel's boundary at that angle (1 for a ring; the square's boundary for a seat):

| Rule (SRS §4) | Implementation |
|---|---|
| Heart: centroid inside the innermost vessel | Centroid radius under **0.85 × the innermost tier's radius** |
| Rim: starts within 0.25 r of the outermost vessel, points away | Closest approach to the boundary between −0.25 and +0.30 (in r) = *anchored*; touching strokes are merged into one mark (SDS §10) |
| Sill | Not in v1. A non-anchored stroke well below the sigil is reported as `"below (sill: not in v1)"` |
| Stray | Anything else; listed in the parse tree's `strays` |

**Decision: the 0.85 margin.** Cores sit well inside (centroid at most about 0.35 r), so the margin only matters for marks drawn across the ring. Those are treated as rim candidates, which is the safer reading.

---

## 9. Stage 5 — The heart: segmentation and core recognition

### 9.1 Splitting the heart into cores

Compound cores overlap in the SRS's own figures (Shard Fan: centres 0.55 apart, radii adding to 0.61), so clustering by distance can't separate them.

**Decision: cores are contiguous in drawing order.** Players draw one core completely before starting the next. The heart's strokes, in order, are split into 1, 2 or 3 consecutive runs (three-way splits only up to 9 strokes). Each run is classified, and the split with the lowest

> score = mean(core score, weighted by stroke count) + **0.06 × (cores − 1)**

wins. The per-core penalty is an Occam term: it keeps a Bloom (stem + cup) from being read as two marks. Results are cached per run, so at most n(n + 1) / 2 classifications happen (36 for 8 strokes).

### 9.2 Topology (§6)

For each candidate run, in L units:

- **Dots:** strokes flagged by the dot test.
- **Free ends:** stroke endpoints not within 0.12 × glyph size of other ink (excluding the stroke's own neighbourhood within 0.25 × size). A near-miss is closed in the raster below, so a nearly-closed triangle still has a loop.
- **Holes (closed loops):** rasterise on a 44-cell grid, flood-fill the background from the border, and count the enclosed regions **larger than 4% of the glyph's box**.

**Decision: the 4% hole floor.** Without it, tremor makes tiny self-loops that count as holes and turn a shaky Ember into a Span (found by the tests). Real holes (a Force triangle, Span's loops, Lumen's ring) are always a sizeable share of the glyph.

**Decision: which topology features to use.** Holes and dots are reliable and decisive (they tell Force, Lumen and Span apart). Free ends are noisy (a stroke that ends near another reads as joined), so they carry a small weight. Crossings, T-junctions and corner counts from the §6 table are **not computed** in v1 (SDS §20): the template stage already separates the shapes they would separate.

| Expected | Ember | Rime | Force | Gale | Lumen | Bloom | Span |
|---|---|---|---|---|---|---|---|
| Holes | 0 | 0 | 1 | 0 | 1 | 0 | 2 |
| Dots | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| Free ends | 2 | 6 | 0 | 4 | 0 | 4 | 0 |

Mismatch penalty = 0.12 × |Δholes| + 0.15 × |Δdots| + 0.015 × |Δends|.

### 9.3 Template confirmation

Each of the 7 core templates (from `sigil.js`, normalised to max radius 1) is fitted to the run by **symmetric ICP with a similarity transform** (translation, uniform scale, rotation; Umeyama closed form). The pairs run drawn → template *and* template → drawn, so a partial drawing can't match a full template cheaply.

- **Rotation search:** several starts spread over the core's symmetry range (Ember / Bloom 12 starts, Gale / Span 6, Force 4, Rime 2, Lumen fixed at 0), then refinement of the best.
- **ε** = RMS of the symmetric distances ÷ fitted scale (that is, ÷ the component's radius, §12.3).
- **Core score** = ε + topology penalty. Lowest wins. A run with ε over 0.32 is rejected as an unrecognised heart mark.
- **Confidence** = 1 − best score ÷ runner-up score. The runner-up is shown in the panel, which helps when tuning on real hands.

**Why similarity, not affine, here:** in L, the whole sigil's stretch and shear have already been removed. What's left for a core is position, size and crown, which is exactly a similarity. A core's *own* extra shear is a flaw, measured separately (SDS §11.2).

### 9.4 Crown and symmetry

The fitted rotation is reduced to the copy nearest world-up for the core's symmetry:

| Core | Crown known up to | SRS |
|---|---|---|
| Ember, Bloom | unique | §6 ("obvious up") |
| Force | **120°** | §6 says Force has an obvious up (its apex). The glyph is an equilateral triangle, so the demo takes the apex nearest up (SDS §20). |
| Gale, Span | 180° | §6 |
| Rime | 60° (spin limited to ±30°) | §6 |
| Lumen | none: world-up, no spin | §6, §12.2 |

### 9.5 Blend

Each core's share is its **convex-hull area** in L over the sum, as §10 specifies ("the ratio of the two cores' drawn areas"). Hull area is robust to how densely the glyph was drawn.

---

## 10. Stage 6 — The rim

### 10.1 Grouping

Rim candidate strokes that **touch** (closer than 0.07 r) are merged into one mark, using union-find. A group counts only if at least one stroke is anchored at the vessel.

**Rationale.** A barb's arrowhead is often a separate stroke, and on a three-tier sigil it starts more than 0.25 r out, so it isn't anchored itself. Touching the stem is the reliable signal (found by the tests: without it, the arrowhead read as a Bar).

### 10.2 Classification in the radial frame

Each group is measured in a frame at its centroid's clock angle θ: *u* is the distance out from the vessel boundary, *w* is the clockwise tangential offset.

| Mark | Rule (in outer-vessel radii) |
|---|---|
| **Bead** | A dot between −0.05 and 0.5 outside the boundary |
| **Bar** | Tangential extent over 1.4 × radial extent, and radial extent under 0.14 |
| **Barb** | A **head at the tip**: ink within max(0.22, 0.3 × length) of the tip strays more than max(0.09, 0.2 × min(length, 0.5)) sideways from the stem's own direction (the principal axis of the inner 60%); length 0.15–1.3 |
| **Lance** | Straight, radial length ≥ **0.45** |
| **Spoke** | Straight, radial length 0.05–0.45 |
| stray | Anything else, or template ε over 0.45 |

**Decision: measure a barb's head at the tip, across the stem.** The first rule compared the head's width with the whole mark's length, so a long-stemmed barb, or a small one-sided head, read as a Lance (a field report from the iPad: an Ember barb at 1 o'clock became a beam). Measuring sideways spread near the tip, against the stem's own direction, ignores stem length and head style, and still rejects a Lance that leans off the radial or curves (it stays on its line). The barb's quality template is also built with the drawn stem length and an ideal head, since the SRS fixes no stem length.

**Decision: rules, not templates, for identity.** Spoke and Lance are both straight lines; only length tells them apart, and a similarity fit throws length away. The rules mirror the SRS's own descriptions ("short radial tick", "long straight line … no head", "line parallel to the rim"). Templates are still fitted (similarity ICP against `rimMark()` at that angle) to give each mark's **q** and the overlay.

The 0.45 Spoke / Lance threshold sits between the renderer's spoke (0.2) and its shortest lance in the figures (0.7 × length), and still holds on three-tier sigils, where marks shrink to 1 / 1.4 in outer-radius units.

### 10.3 Lance parameters

Length in vessel radii gives range = 6 m × length (§8.2). Bend is the mean tangential offset of the outer half relative to the base, divided by length. Over 0.08 is reported as a sweep toward that side.

---

## 11. Stage 7 — Measuring quality

### 11.1 Per-part residual and q (§12.3)

> *q* = 1 − smoothstep(0.03, 0.25, max(0, ε − noise ÷ component radius))

- **Noise floor:** 1.5 px, converted to the part's units. This is the SRS's "device noise floor", set for finger and Pencil on glass.
- **Component radius:** vessel = 1; core = its fitted scale; rim mark = half its ideal extent, at least 0.08 (otherwise a tiny spoke's q would be dominated by a pixel of wobble).

### 11.2 Inconsistent distortion (§12.2's "crucial design move")

A uniformly italic sigil must score clean; a ring that leans while its core doesn't must not. Because W comes from the ring (SDS §7.2), that inconsistency appears on the core:

- **Core:** fit the core again in the canonical frame F, first similarity then free affine. The **ellipse mismatch** of the normalised affine against a pure rotation (half the Frobenius distance between A Aᵀ and I) measures the core's own extra shear and stretch. ε += **0.4 ×** mismatch. Lumen is exempt (a circle plus a dot has no affine shape of its own worth judging).
- **Inner tiers:** each tier's own ellipse is compared with W's the same way. ε += **0.5 ×** mismatch.

**Calibration:** an 18° shear on the ring only (core upright) gives Q ≈ 0.9; the same 18° applied to everything gives Q = 1.0 with 16° read as aim. The weights were set below 1 because hand-drawn cores always differ a little in proportion from the templates, and §12.2 penalises *systematic* inconsistency, not freehand proportion. They're the first constants to revisit with real drawings (SDS §22).

### 11.3 Sigil quality

> Q = min( q_vessel , weighted mean(cores × 2, rim marks × 1) ) (§12.3, Law II)

`q_vessel` is the minimum over tiers. Caps: raw blend (3+ cores) 0.8 (§10); overload 0.5 and stamp *Unstable* (§11.3 conflict rules, §20.3). Stamps follow the §12.3 table exactly. Power = Q^1.5 (× 1.15 at Q ≥ 0.95); η = 0.5 + 0.5 Q; Q under 0.25 fizzles and drains nothing.

**Decision: follow the formula, not the figure captions.** Some flaw-gallery captions in the SRS (e.g. "Shaky hand … −18% power" for a renderer tremor of 0.011) imply a stricter curve than §12.3's formula gives: a 0.011 tremor is about a 1% residual, inside the 3% plateau. The demo implements the formula as written. If the captions are the intended feel, the fix belongs in the SRS's constants (plateau and zero), and the demo will follow (SDS §22).

---

## 12. Stage 8 — The hand

| §12.4 measurement | Implementation | Decision |
|---|---|---|
| Stroke speed of the vessel | Vessel path length in F (vessel radii) ÷ stroke time. **3 radii/s or less = cold (0), 12 or more = hot (1)**, linear between. h = 2 × speed − 1. | 3 and 12 bracket a slow 2 s ring and a quick 0.5 s ring. Size-normalised, as §12.4 asks. |
| Hot / cold effects | Launch ×(1 + 0.4 h) if hot, ×(1 + 0.3 h) if cold (0.7 to 1.4). Power +10% × h when hot; Ember doubles it; Bloom (without Ember) gets the bonus when cold instead. | Direct reading of §12.4 and the §6 temperament column. |
| Mean pressure of the heart | Cost × (0.8 + 0.4 p); strength the same, or (0.6 + 0.8 p) with Force (doubled strength part). | §12.4, §6. |
| Hesitations | Counted (SDS §5); reported as +0.1 s jitter each. | No timing simulation in v1. |
| Overshoot | Sweep beyond 360°; over 10° is reported as stray sparks. | Reported only. |
| Tremor | RMS distance from a 9-sample moving average ÷ R. | Reported only. Its effect on quality already arrives through the residual. |
| Strike force (§13) | Pen pressure on the Strike tap: launch × (1 + 0.1 × force). | §13: up to +10%. |

Pressure variation (pulsing) and tremor-driven weak spots are **not modelled** (no animation in v1).

---

## 13. Stage 9 — Interpretation and budget

`interpret(parse)` is a separate pure function over the parse tree, following §11.3 step by step, so the reading can be explained and tested without geometry.

| Step | Implementation notes |
|---|---|
| 1 Vessel | Release (Ring) / Hold (Seat). Polarity: all cw = Outflow, all ccw = Inflow, mixed = **Turning** (cost × 1.25). Leak L = min(1, g / 120); **halved for Rime** (§6 temperament); raw sigil L = 0.5. Mouth if g ≥ 60°. |
| 2 Heart | One core = its category. Two different = compound table (§10, all 21 pairs). Same core twice = twin (+30% power, +50% cost). Three or more = raw blend. |
| 3 Fore | The Barb / Lance nearest the crown, else the crown. Barb: curve = sin β, loft = max(0, −cos β). Lance: sweep = sin β (the fore lance only) plus ±1 for a bend over 0.08, clamped to ±1. ±10° counts as 12 o'clock (§8.1, §12.2). |
| 4 Carrier | §8.3 table: Ring → Burst / Projectile / Beam / Cone; Seat → Ward / Sentinel / Sustained beam / Fountain. Two form marks → two carriers, potency split evenly (§11.3 conflicts). |
| 5 Modifiers | Grouped by kind and sector (fore ±45°, aft beyond ±135°, flank between). Spoke: split / shatter / widen. Bead: echo / pulse / orbit. Bar: brace / stagger / wall. Fore-spoke spread = angle between the outermost spokes, including the form mark. Over 4 of one mark in a sector = overload. |
| 6 Trigger | None (v1). |
| 7 Anchor | Air / page facing the viewer, screen-up = world-up. |
| 8 Measure | Aim = 1.5 × shear (±2° dead zone, cap ±40°); spin = rotation (±10° dead zone; none for Lumen; Rime clamped ±30°); stretch dead zone 0.9–1.1, cap 0.5–2; core offset bias over 5% r (measured at the glyph's origin, not its bounding box). |
| 9 Budget | §14.2 exactly (next table). |

### 13.1 Budget

> Drain = Base × Size × 2^(t−1) × (1 + 0.15 × marks) × Pressure × Twin(1.5) × Turning(1.25) ÷ η
> Potency = Base × Size × 1.6^(t−1) × Q^1.5 (× 1.15) × (1 − L) × Strength × Twin(1.3) × Hand
> Spray = Potency-before-leak × L × 0.5

| Decision | Value | Rationale |
|---|---|---|
| Base costs | §14.1: projectile 20, beam 12, burst 30, ward 15 (+3/s), sentinel 15, sustained beam 8/s, cone = the carrier it leaks from | As written |
| **Fountain** (Seat + Mouth) | 15 to raise, +3/s | Not in §14.1. Treated as a held ward that sprays. |
| **Two form marks** | Base = the larger of the two | §11.3 says energy splits, but not how cost combines. The larger base avoids a free second carrier. |
| marks | Modifier marks only (each bead, spoke, bar counts) | §14.2; v1 has no trigger marks. |
| Size | (r ÷ 25 cm)^1.5, where **r = 25 cm when the vessel radius is ¼ of the canvas's short side** | No reach calibration on a tablet (§21 of the SRS calibrates in-game). A quarter of the short side is a comfortable "normal" sigil on an iPad. |
| Upkeep | Ward / Fountain 3/s, Sustained 8/s, × size × 2^(t−1) | §14.1, §18.4 ("upkeep scales with size and tiers only") |
| Compound drain split | By blend area | §10 |
| Room | Old Forge pools (§14.3), as "casts before empty" | Shows Law V without simulating recovery. |

**Cross-check against the SRS's worked examples:** Ember Dart (§15.1): size 0.83, drain 20 × 0.83 ÷ 0.94 ≈ 18 — matches. Shard Fan (§15.2): marks tax 1.30, three shots, 56° spread — matches.

---

## 14. Stage 10 — Readout and outputs

The readout follows §11.4's order and separators:

> **Shard** (Rime 77 / Force 23) · two-tier Ring, Outflow, sealed · **Projectile ×3** · fore Spoke×2: split into 3 (spread 55°) · aft Bead×1: pulses 1× (1 s apart) · aim +13° right (shear 8°) · Q 1.00 **Masterwork** · cost 46 Moisture + 14 Surge

Also produced: notes (leak direction, Rime viscosity, overload, weakest part on Rough and below, hesitations, overshoot); the §11.2 parse tree; the §23 spell description; and per-part fitted ideals for the overlay.

---

## 15. User interface

### 15.1 Layout

A full-bleed paper canvas (the doc's palette from `sigil_render.py`), a toolbar, and a side panel (landscape) or bottom panel (portrait, or under 820 px). The canvas never sits under the panel, so no drawing is hidden.

### 15.2 Ink toggle and the Strike (R4, R5)

| Decision | Detail | Rationale |
|---|---|---|
| **Ink toggle** | A big button; red when off. | The user's request: a Strike tap must never become a stroke. A gesture-based Strike (double tap, long press) would be ambiguous with dots and beads. |
| **Strike = tap with ink off** | Runs `read()` on all strokes, then accepts the Strike only if the tap lands within the heart circle (innermost tier radius × 0.95, plus 14 px). | §13: "tap the heart with the nib". A miss is reported, not cast. |
| Unsealing | Any new stroke, Undo or Clear clears the reading. | §13: a sigil is ink until sealed. |
| Sealed feedback | Ink glows in the main core's colour; a ripple at the tap; the fit overlay. | Readability without animation. |
| Palm rejection | Once the Pencil has been seen, `touch` pointers are ignored while inking (a hint explains why). Fingers can still Strike. | Resting a palm on an iPad otherwise draws. |
| Pencil line width | 1.4 + 4.6 × pressure px; fingers draw a fixed 3.2 px. | Makes pressure visible (Law VI) without affecting the reading. |
| Gesture suppression | `touch-action: none`, `preventDefault` on touch and gesture events, no user scaling, no text selection or callout on the canvas. | Safari would otherwise scroll, zoom or select while drawing. |
| Home Screen | `apple-mobile-web-app-capable` meta tags. | Full-screen use from Add to Home Screen. |
| Desktop keys | I ink, Z undo, C clear, D draw the crafted sigil, Space Strike at the heart. | Testing without an iPad. |

### 15.3 The reading panel

Stamp, readout, notes; a numbers table (payload verb, carrier, polarity, Q, power, η, potency and per shot, drain and upkeep, leak, aim, size, hand, pressure source, whole fit, Old Forge); quality bars per part with topology and runner-up; collapsible parse tree and spell JSON.

### 15.4 Fit overlay

A toggle (on by default) that draws each fitted ideal shape dashed over the ink, with its *q*. **Rationale:** it makes the measurement visible. The player sees *what the engine thought they drew*, which is how §11.4 intends players to learn.

---

## 16. Practice aids, plain words and the spellbook

### 16.1 Practice aids: crafted and random sigils

| Decision | Detail |
|---|---|
| One attribute model for both modes | `{ vessel, tiers, direction, gap, gapAt, core1, core2, blend, form, formAngle, mods{fore,aft,flank}{spoke,bead,bar} }`. Random mode fills the same form, so a rolled sigil can be inspected and edited. |
| `specFromAttributes` | Turns attributes into a renderer spec. Two cores are sized and offset from the blend (each between 0.55 and 1.0 × 0.85 scale), like the doc's compound figures. Gaps: Leak = 30°, Mouth = 110° (Hailmouth). |
| `layoutRim` | Places modifiers inside their sector: fore marks alternate around the form mark (step ≤ 26°, staying within ±42°); aft marks spread around 6; flank marks alternate right and left. Matches the doc's figures (Shard Fan spokes at ±28°). |
| Random distribution | Ring 70 / Seat 25 / none 5; tiers 1 / 2 / 3 = 60 / 30 / 10; Outflow 70%; gap none / leak / mouth = 70 / 15 / 15; second core 30%; Barb 50 / Lance 20 / none 30; 0–3 modifier marks. Weighted toward readable, common spells, with every feature reachable. |
| Guide drawing | The spec drawn faint (22% alpha, category colour) at Arm size in the canvas centre, with a direction arrow on the ring and a dot at each stroke's start. |
| **Target reading** | Computed by running the real engine on a perfect drawing of the spec, not by describing the spec. That way the target always uses the same wording and rules as the player's reading, and any engine misreading of an ideal shape shows up immediately. |
| Comparison | After a Strike: vessel, tiers, polarity, gap class, cores and rim marks, each ✓ / ✗ against the target. |
| **Draw it for me** (D) | Inks the crafted or rolled spec onto the canvas as real strokes (the same `toScreenStrokes` path as Surprise, at Arm size, speed 0.6, pressure 0.55), asks before replacing existing ink, and turns Ink off so one tap on the heart Strikes. The ink is perfect, so it always reads Masterwork. For trying ideas without drawing them by hand; the guide stays the way to practise. |
| Fore at labels | The list's labels follow the form: "curve right / lobbed" for a barb, "sweeps right / left" for a lance (§8.1). |

### 16.2 Plain-language reading (R9)

**Decision: include it, kept small and separate.** The SRS says the readout is "how players learn the language from their own experiments" (§11.4), but the readout is dense notation. A plain paragraph costs one pure module (`describe.js`, ~140 lines, no geometry) and one line in the reading card, so it doesn't weigh the demo down. It isn't a second interpreter: it only re-words `interpret()`'s output, so it can never disagree with the reading.

| Decision | Detail |
|---|---|
| Sentence order | Substance (compound or Inflow meaning, only when there's something to explain) → delivery (carrier, count, fan, curve, range) → modifiers → aim and shape → leak → quality → hand → cost. The same inside-out order as the readout. |
| Vocabulary | Cores as plain substances (fire, frost, force, wind, light, living growth, space); Inflow as what it *does* (§6 table: "a siphon that harms the target and heals you"); compounds use the §10 table's own description. |
| Numbers kept | Only ones a player acts on: shot count, fan angle, beam length, burst size (≈ 10 r, §12.6), leak percentage, cost. Q and internal factors stay in the Numbers table. |
| Fizzle | One fixed sentence naming the weakest part, and that nothing was spent (§12.3). |
| Book casts | Worded the same way, from the locked parse. |

### 16.3 Generated names (§20.2)

The SRS gives one example ("Clinging Steam-Shot"): modifier adjective + payload + carrier noun. The demo builds names as:

> [tier word] [strongest modifier] [curve] [polarity] **Payload-Carrier**

| Part | Words |
|---|---|
| Tier | 2 → Greater, 3 → Grand |
| Modifier (highest count) | split Forked, shatter Shattering, widen Wide, echo Echoing, pulse Pulsing, orbit Orbiting, brace Braced, stagger Staggering, wall Walled |
| Curve | Curving (barb off-crown), Lobbed (loft > 0.5) |
| Polarity | Inflow → Hollow, Turning → Turning |
| Payload | Core or compound name; raw blend → Wild |
| Carrier | Shot, Beam, Burst, Spray (cone), Ward, Sentinel, Turret (sustained beam), Fountain; two carriers joined with a hyphen |

Examples: *Ember-Shot*, *Greater Forked Shard-Shot*, *Greater Walled Force-Ward*, *Pulsing Hollow Bloom-Beam*. Names are deterministic, so the same spell always reads the same way, and a renamed page still shows what it "reads as".

### 16.4 Spellbook (R8)

| Decision | Detail | Rationale |
|---|---|---|
| **What is recorded by itself** | A Strike that meets §20.2's rule: **Q ≥ 0.5 and at least one compound, modifier or stray**. | The SRS's discovery rule, verbatim. A plain Ember Dart isn't a discovery. |
| **Manual Inscribe** | Any sealed, non-fizzled reading. | Players will want to keep basics too; the book is also the demo's test-corpus collector. |
| **One page per spell** | Pages are keyed by a structural **signature**: vessel, tiers, polarity, Mouth, cores, carriers (kind, count, curve side, lob) and modifier behaviours with counts. Striking the same spell again bumps its cast count; if the new drawing has a higher Q, its ink and parse replace the page's (the name stays). | The book should list *spells*, not every drawing. "Better ink replaces worse" means drilling improves the page. |
| What a page stores | Name, generated name, discovery flag, cast count, Q, stamp, readout, the full parse tree, and the **ink**: every sample as (x, y, Δt, p), relative to the sigil's centre and in units of its outer vessel radius, to 3 decimals. | Normalised ink redraws the same on any screen. The parse is what a book cast reads (below). Timing and pressure are kept so the hand can be re-read, and so exported pages are usable as a tuning corpus (SDS §23). |
| **Cast** | `castFromPage`: run `interpret()` again on the stored parse with size forced to 25 cm. | §13: "Quality locked at inscription. Pages cast as Arm class whatever their drawn size." Re-reading the ink would unlock quality. |
| **Trace** | `specFromParse`: rebuild an ideal spec from the stored parse (vessel, tiers, per-tier directions, gap, cores with the blend layout, rim marks at their clock angles, lance length and bend) and show it as the practice guide, with a "Tracing" banner in place of the craft form. | §21's drills (trace → recall). The guide is the *ideal* of your spell, not your own ink, so tracing it teaches the clean form. Tested to read back as the same spell (SDS §17). |
| **Ink** | Put the page's own strokes back on the canvas at Arm size, unsealed. | Re-inscribing or tweaking a stored drawing. |
| Rename / Delete | `prompt` / `confirm`. | Native dialogs work on iPad Safari and in Home Screen mode, and need no extra UI. |
| Storage | `localStorage` key `inkbinder.spellbook.v1`; falls back to memory if storage is unavailable, with a warning. | No server, no account. Per device. |
| Export / Import | JSON `{ format: "inkbinder-spellbook", version: 1, pages }`; import merges by page id. | Moving a book between devices, backups, and collecting real drawings for tuning. |
| Clear | **Clear spellbook** removes every page after a confirm; **Clear unlabelled** (shown when the book has labelled drawings) removes only the rest. | Clearing play pages before a drawing session for the tuning corpus (SDS §23 item 1). |
| Not in v1 | Flick release (§13), sharing (§22 of the SRS), drill stages beyond trace (fade, recall, freehand, pressure). | |

### 16.5 Labelled drawings (test cases)

For the v1.1 tuning pass (SDS §23 item 1), each real drawing needs a record of what the person meant to draw, kept as it was drawn.

| Decision | Detail | Why |
|---|---|---|
| An intent, set before drawing | A text field above the reading (kept on the device, so it survives a reload). **Use practice target** fills it with the target's generated name and stores the target's signature. Editing the text drops the signature. | One label covers a run of attempts at the same spell. Typed intents cover things the craft form can't express ("freehand", "drawn fast", "left-handed"). |
| Saved by hand, one page each | After each Strike, **Save labelled drawing** stores it as its own page: `labelled: true`, `intent`, `intentSig`, `asIntended`. Labelled pages are never merged with any other page, and ordinary pages ignore them when deduplicating. | The spellbook normally keeps one page per spell, with its best ink. That would silently throw away test drawings, including the bad ones that matter most. |
| Unread drawings are kept | If the reader fails, the button reads **Save unread drawing**: the page has `parse: null`, stamp `Unread`, the reason as its readout, and ink framed on its bounding box. It can be Inked back, labelled, renamed or deleted, but not cast or traced. The keyboard Strike (Space) now goes through the same path. | Failures to read are the most useful test cases. |
| A verdict where it's knowable | `asIntended` = the reading's signature equals the target's; unread drawings with a target are ✗. Typed intents have no verdict (`null`). The page shows ✓ / ✗. | Free text can't be checked automatically; a target signature can. |
| No auto-discoveries while labelling | Discoveries aren't recorded automatically while an intent is set. | Keeps the test corpus separate from play, which was the clutter problem. |
| Export | Unchanged: labelled pages carry their full ink (positions, timing, pressure) and fields in the same JSON. | A replay script can filter `labelled` pages and re-read them as regression tests. |

---

## 17. Testing

### 17.1 Strategy

The SRS's suggested next step is to treat its figures as known-answer tests ("a 14° shear should measure as 14°"). `tests/run.js` does that: it renders specs through `sigil.js`, optionally applies the renderer's own distortions (`applyFlaws`: shear, stretch, rotate, tremor, wobble), converts them to timed pen strokes, reads them back, and compares.

| Group | Cases |
|---|---|
| SRS worked examples (v1 parts) | Ember Dart, Shard Fan, Bulwark, Siphon, Hailmouth, a Lantern Shot variant |
| Every core alone | 7, plus raw Ember and a three-tier barb |
| Measuring (§12) | 14° shear → 14° ± 1.5; 25° rotation → spin; stretch 1.3 × 0.8 → aspect 1.625; ring-only shear lowers Q; heavy tremor lowers Q; 30° gap at 7 → L ≈ 0.22; barb at 3 curves; barb at 6 lobs; lance at 3 sweeps right, at 10:30 sweeps left (−0.71), at 12 holds straight; rotated and sheared Rime keeps its identity; Palm size |
| Real-hand traits | The §12 measure-figure distortion (shear, stretch, rotate, wobble); a ring drawn in two strokes **with the core drawn first** |
| Round-trip | 24 seeded random crafted sigils |
| Spellbook | For four sigils: stored ink, redrawn at a different screen size, reads as the same spell; the trace guide rebuilt from the parse reads the same; a book cast is Arm class with Q unchanged. Labelled drawings: the intent is kept, a target match is ✓ and a different spell ✗, a typed intent has no verdict, an unread drawing keeps its reason and its ink round-trips |
| Rim marks as drawn | Long-stemmed and one-armed barbs read as barbs; leaning, curved and shaky lances stay lances |
| Words | Plain text and names for 40 random sigils (no gaps or undefined parts); §20.2 rule (plain dart no, Shard Fan yes); the generated name of a two-tier Shard Fan |

**Result:** 80 of 80 pass (and 58 of 58 in `tests/chemistry.js`). Most sigils read in 70–300 ms in Node; two-core compounds take up to about 1.2 s (heart segmentation dominates).

### 17.2 Bugs the tests found

The first run passed 35 of 49. Each fix is now a design rule above:

1. Dots drawn as small circles weren't dots → the two-pass dot test (SDS §5).
2. Strongly stretched rings weren't vessels → the ellipse fallback (SDS §6.1).
3. Seats with a Mouth lost their corners → the fit comparison with two corners (SDS §6.2).
4. Ring-only shear didn't cost quality → the core inconsistency term (SDS §11.2).
5. The compact-dot rule swallowed spokes, arrowheads and Span loops → "never a clean line or a clean loop" (SDS §5).
6. Tremor self-loops counted as holes → the 4% hole floor (SDS §9.2).
7. Barb arrowheads split from their stems on three tiers → touching-stroke grouping (SDS §10.1).
8. A centred Ember reported a bias → offset measured at the glyph origin (SDS §13).

### 17.3 UI checks

A headless Chrome script (`/tmp`, not committed) loaded the page at iPad landscape (1180 × 820) and portrait (820 × 1180), drew sigils with synthetic Pencil pointer events, Struck the heart, and took screenshots. It found one real bug: `setPointerCapture` throwing on synthetic pointers aborted the stroke. It's now wrapped in try/catch.

A later check (17 Dec 2026) loaded `/fx` at phone (390 × 844), iPad (1024 × 768) and desktop (1920 × 1080) sizes, used Draw it for me and Struck: no errors, and the effect fills the same share of the ring at every size (SDS §24.12, "Decision: effects scale with the stage").

### 17.4 Not yet tested

**Real hands on a real iPad.** The synthetic drawings are the ideal shapes plus mathematical distortion; people deviate in proportion, stroke order and closure in ways the tests don't model. SDS §22 lists what to watch.

---

## 18. Deployment

| Decision | Detail |
|---|---|
| Host | Vercel, project `drawn_spells` (Patrick Myers Team), root directory **`demo/`**, no framework, no build command. |
| Live URL | `https://drawnspells.vercel.app` (production) and `/fx`, deployed from `fx_layer`. |
| Branch | The repo's `main` has no `demo/`, and Vercel's production branch is still `main`. Pushes to `fx_layer` build login-protected previews; production is updated by redeploying a preview to production by hand. To make it automatic, set Settings → Environments → Production → Branch Tracking to `fx_layer`, or merge `fx_layer` into `main`. |
| No build step | Plain ES modules served as-is; `package.json` exists only so Node treats the files as modules. |

---

## 19. Traceability: SRS section → implementation

| SRS | Requirement | Where | Status |
|---|---|---|---|
| §1 | Inside-out reading: heart, vessel, rim, sill | `read()` stages 2–6 | ✓ (no sill) |
| §2 Law I | Systematic distortion steers | `decompose()`, `interpret()` step 8 | ✓ |
| §2 Law II | Vessel caps Q | `interpret()` Q | ✓ |
| §2 Law III | Marks cost; modifiers divide | budget, `perShot` | ✓ |
| §2 Law IV | Gap → leak g / 120 | `measureGap()`, `interpret()` | ✓ |
| §2 Law V | Like drinks like | `RESOURCE`, drain split | ✓ |
| §2 Law VI | The hand | Stage 8 | Partial (SDS §12) |
| §2 Law VII | cw = Outflow, ccw = Inflow | `measureGap().dir` | ✓ |
| §4 | Belonging rules | Stage 4 | ✓ (sill → stray) |
| §5.1 | Topology before templates | `topology()` then `icpSimilarity()` | ✓ holes / dots / ends |
| §5.2 | Whole-sigil fit + per-component fits relative to it | Stage 3, SDS §11.2 | ✓ (vessel-plus-crown approximation) |
| §5.3 | Nothing fires until Sealed | UI Strike | ✓ |
| §6 | Seven cores, unique topologies, crown rules | Stage 5 | ✓ |
| §6 | Stroke-order bonus and variants | — | ✗ v2 |
| §7 | Ring / Seat / Mouth / tiers / raw; polarity; Turning; gaps | Stages 2, 9 | ✓ |
| §7 | Tier spacing and off-centre affect stability | parse tree `spacing`, `tier_offset` | Reported only |
| §8.1 | Compass sectors; barb curve and loft | `interpret()` steps 3, 5 | ✓ |
| §8.2 | Barb, Lance, Spoke, Bead, Bar | Stage 6 | ✓ |
| §8.2 | Hook, Thorn, Coil, Bolt, Effigy | — | ✗ v2 |
| §8.3 | Carrier table | `interpret()` step 4 | ✓ (no Effigy, Span-displacement wording) |
| §9 | Sill and triggers | — | ✗ v2 |
| §10 | Compounds, blend, twin, raw blend | Stage 5, `COMPOUNDS` | ✓ (no authored 3-core recipes) |
| §11.2 | Parse tree | `buildParse()` | ✓ |
| §11.3 | Interpretation order and conflict rules | `interpret()` | ✓ (v1 marks) |
| §11.4 | Readout | `interpret()` readout | ✓ |
| §12.1–12.3 | Affine decomposition, steering table, q / Q / stamps | Stages 3, 7, 9 | ✓ |
| §12.4 | Hand table | Stage 8 | Partial |
| §12.6 | Size classes | budget | ✓ (screen calibration) |
| §13 | Anchors | — | Air / page only |
| §13 | Spellbook page: quality locked, Arm class | `castFromPage()` | ✓ (no flick release) |
| §13 | Strike, tap force | UI, `strikeForce` | ✓ |
| §14.1–14.2 | Base costs, drain, potency | budget | ✓ |
| §14.3–14.6 | Pools, recovery, sputter, residue, threads | Old Forge display only | ✗ (no simulation) |
| §15 | Worked examples | tests | ✓ v1 ones |
| §16–§19 | Links, rituals, summoning, counter-magic | — | ✗ |
| §20 | Strays as traits | listed in parse tree | Partial (no traits) |
| §20.2 | Discovery: record, generated name, rename, re-inscribe, drill, share | `isDiscovery()`, `spellName()`, `book.js`, spellbook panel | ✓ except sharing (export file only) |
| §21 | Drills (trace → fade → recall → freehand → pressure) | Practice aids, Trace from a page | Partial (trace only) |
| §11.4 | Players learn from the readout | `plainText()` | ✓ (plain-language version added) |
| §24 | Tuning constants | `TUNE` | ✓ |

---

## 20. Deviations and interpretations

Every place the demo had to choose, collected in one list:

1. **Whole-sigil transform = vessel shape + crown-core rotation**, not a joint fit over all parts (SDS §7.2). When ring and core disagree, the core is penalised.
2. **Inconsistency weights** (0.4 core, 0.5 tier) are demo choices; the SRS gives no number (SDS §11.2).
3. **Force crown up to 120°.** The SRS lists Force among cores with an obvious up; the equilateral glyph doesn't have one, so the apex nearest up is used.
4. **Topology uses holes, dots and free ends only**; crossings, T-junctions and corners aren't computed (SDS §9.2).
5. **Cores are contiguous in drawing order** (SDS §9.1). Interleaving two cores' strokes isn't supported.
6. **The largest gap over all tiers leaks.** The SRS doesn't say which tier's gap counts.
7. **Rime's halved leak** applies whenever a Rime core is present, compounds included.
8. **Fountain cost** (15 + 3/s) and **two-form-mark cost** (the larger base) are not in the SRS (SDS §13.1).
9. **Size calibration:** ¼ of the short side = 25 cm (SDS §13.1).
10. **Finger pressure = 0.5** (SDS §5).
11. **Device noise floors:** 4° on closure gaps, 1.5 px on residuals.
12. **Quality curve follows §12.3's formula**, not the flaw-gallery captions (SDS §11.3).
13. **No-vessel frame from the crown core's affine fit**; rim marks on a raw sigil are strays.
14. **Seats must be one stroke**; rings may be several.
15. **Core offset** is measured at the template origin. On Seats with a wide Mouth, the fitted centre shifts slightly toward the closed side, which can report a small bias.
16. **The heart for a Strike** is the innermost tier circle (× 0.95, + 14 px), even for Seats.
17. **Generated names** follow a fixed word scheme (SDS §16.3) extrapolated from the SRS's single example.
18. **One spellbook page per spell signature**, with better ink replacing worse; the SRS doesn't say whether repeats are recorded.
19. **Book casts use the stored parse**, not the stored ink, so quality stays locked (§13).

---

## 21. Tuning constants

All in `TUNE` (or beside it) in `engine.js`. SRS values are unchanged; demo values are marked.

| Constant | Value | Source |
|---|---|---|
| Closure-gap noise floor | **4°** | Demo |
| Residual noise floor | **1.5 px** | Demo |
| Arm calibration | vessel radius = **0.25 × short side** → 25 cm | Demo |
| Sealed below / leak / mouth | 3° / g ÷ 120 / ≥ 60° | §7 |
| q plateau / zero | 0.03 / 0.25 | §12.3 |
| Fizzle / Masterwork | 0.25 / 0.95 | §12.3 |
| Tier ceiling / cost / max | 1.6 / 2 / 3 | §7 |
| Raw leak, spray efficiency | 0.5, 0.5 | §7 |
| Complexity tax, max per sector | 0.15, 4 | §8.2, §14.2 |
| Shear gain / dead / cap | 1.5 / 2° / 40° | §12.2 |
| Rotation dead zone | 10° | §12.2 |
| Stretch dead / cap | 0.9–1.1 / 0.5–2 | §12.2 |
| Core offset dead zone | 5% r | §12.2 |
| Dot thresholds | 14 px / 0.06 r / 0.13 r with path > 2.2 × extent | Demo |
| Ring arc acceptance | Kåsa residual < 0.13 or ellipse < 0.06; coverage ≥ 40°, group ≥ 190° | Demo |
| Arc grouping | centre < 0.2 R, radius ± 12% | Demo |
| Seat corner turn | > 50° | Demo |
| Tier nesting | centre < 0.3 R, ratio 0.55–0.97 | Demo |
| Heart margin | centroid < 0.85 × inner radius | Demo |
| Rim anchoring / touching | −0.25 … 0.30 r / < 0.07 r | Demo (§4 says 0.25) |
| Core rejection | ε > 0.32 | Demo |
| Extra-core penalty | 0.06 | Demo |
| Topology penalties | holes 0.12, dots 0.15, ends 0.015; hole floor 4% | Demo |
| Spoke / Lance split | 0.45 r | Demo |
| Speed map | 3 → 12 radii/s | Demo |
| Inconsistency weights | core 0.4, tier 0.5 | Demo |

---

## 22. Known limitations and risks

| Risk | Why it matters | What to do |
|---|---|---|
| **Real drawings differ from the templates in proportion.** | Template ε plus the inconsistency term could mark honest freehand cores as Rough, or pick the wrong core. | Collect drawings on the iPad. Watch the runner-up and confidence in the panel. Tune the inconsistency weights and the 0.32 rejection threshold first. Consider per-core proportion tolerance. |
| **The quality curve may feel too lenient.** | Masterwork is easy for neat drawings (SDS §11.3). | Decide in the SRS whether the plateau and zero should change; the demo will follow. |
| **Compound segmentation assumes draw order.** | Going back to touch up the first core after drawing the second breaks the split. | v2: allow non-contiguous splits with a cost, or cluster on topology. |
| **Single-stroke seats.** | A square drawn as four lines isn't a seat. | Extend arc grouping to straight segments forming a polygon. |
| **Reading time for compounds** (≈ 1 s in Node, possibly longer on an older iPad). | A delay between Strike and reading. | Downsample templates further; cache rotation searches; move `read()` to a Web Worker. |
| **Production branch.** | Pushes to `fx_layer` don't update the live URL by themselves. | Switch production branch, or merge into `main` (SDS §18). |
| **Spellbook lives in the browser.** | Safari may clear a website's storage after about a week without visits; clearing site data erases it. Home Screen web apps keep their own storage. | Add to Home Screen; Export regularly. A server-side book is v2 work. |
| **Generated names can collide in feel.** | Different spells can share a name when they differ only in things the name doesn't say (e.g. modifier counts). | Pages are keyed by signature, not name, so nothing is lost; names can be renamed. |

---

## 23. Roadmap

1. **v1.1 tuning pass** with real iPad drawings: Inscribe drawings, Export the spellbook (it carries full ink with timing and pressure), and re-run the reader over the corpus as regression tests.
2. **v2 Sill** (§9): the sill line by the §4 rule; Ticks (count, spacing variation), Eye (width, pupil, lid gap), Press (dot pressure), tie arcs (AND), groups (OR); Arm-on-sill-completion Seal; the Trap carrier.
3. **v2 rim marks:** Hook, Thorn, Coil, Bolt (topology works well for these: curl, crossbar, spiral, zigzag), then Effigy (§18).
4. **Stroke order** (§6): canonical order +5%, reverse-order variants.
5. **Joint whole-sigil fit** to replace SDS §20 item 1.
6. **Strays as traits** (§20 of the SRS) using the descriptors already computed.
7. **Animation**: procedural effects composed from the §23 spell description. Design in SDS §24; a web prototype is built (SDS §24.12), with its open work in SDS §24.12 ("Not in the prototype") and §24.14.

---

## 24. Visual effects: procedural composition

> **Status:** design, with a web prototype built on the `fx_layer` branch as a second page of the demo (`/fx`). As-built notes are in SDS §24.12; the catalogue of every effect and its tuning numbers is SDS §24.13.

### 24.1 The problem

Emergent spells rule out authoring an animation per spell. With 7 cores, 21 compounds, both polarities, 8 carriers, 9 modifier behaviours in 3 sectors with counts, tiers, gaps and the hand, the space of readable spells runs into the millions. Most combinations will never have been seen by a designer, but every one must still look like *itself*.

### 24.2 Principle

> **effect = compose(spell description, world state, seed)**

Nothing is authored per spell. The interpreter's spell description (SRS §23; `interpret()` already emits it) is the sole input describing the spell. A small library of authored building blocks is assembled by rules, exactly as the sigil grammar assembles a spell from parts. Because the effect grammar has the same structure as the sigil grammar, a player who can read a sigil can read its effect, and the reverse.

**Rationale.** The hard part of procedural effects is a compositional description of *what* to show. The SRS already provides one; the effect system only has to map it to visuals.

### 24.3 Two kinds of physics

| | Gameplay physics | Visual physics |
|---|---|---|
| Purpose | What the spell *does*: trajectories, hits, areas, status changes | What the spell *looks like* |
| Model | Deterministic rules over material properties (temperature, wetness, flammability, conductivity, mass), in the spirit of the SRS's *Breath of the Wild* "chemistry" note (§3). The room pools of §14 are room-wide fields of the same properties. | Cheap, convincing fakes: particles, curl noise, flow maps, shader distortion, decals, lights |
| Determinism | Required (duels, mirror sigils, replays) | Not required; seeded for consistency (SDS §24.8) |
| Direction of data | Writes world state | Reads world state; never writes it |

**Decision: no real fluid or rigid-body simulation in gameplay.** It's expensive, hard to make deterministic, and the SRS's rules (leak cones, burst radius ≈ 10 r, chain distance 4 m) are already simple geometry. Visual simulation can be as rich as the budget allows because nothing depends on it.

### 24.4 The layers

The effect grammar mirrors the sigil's inside-out reading.

**Heart → substance.** *(Revised: the first prototype gave each core a material preset and blended two presets for a compound. Averaging two looks doesn't make a compound: Ember + Rime averaged to dim, greyish fire, not steam, and every compound that should look like itself needed an authored override. The revision below replaces presets with substance and laws.)*

A core is not a look. It is a vector over seven **channels**, one per room resource (SRS §14.3), and polarity is the sign (Law VII):

| Core | Outflow: adds to the world | Inflow: drains from the world (a *sink*) |
|---|---|---|
| Ember | heat +3 | heat (Quench) |
| Rime | water +1, heat −0.35 | water (Desiccate) |
| Force | mass +1 | mass (Crush) |
| Gale | air +1 | air (Vacuum) |
| Lumen | light +1 | light (Darkness) |
| Bloom | life +1, heat +0.5 (living things are warm) | life (Siphon) |
| Span | space +1 | space (Recall) |

A rig emits particles of each core in the ratio of the drawn areas. A compound is nothing more than those particles in the same place. The particles meet in a coarse **field** (20 px cells) that every particle deposits its channels into each frame, and eight **laws** act on whatever meets there:

| Law | Rule over channels | Compounds it produces (SRS §10) |
|---|---|---|
| **Mixing** | Heat flows to the mean of everything that can hold it (water holds most; light, space and mass hold none). A gas (Ember, Gale, and vapour) takes up the water around it. Water's state follows its heat: vapour above 0.1, ice below −0.25, liquid between. Liquid carried by a gas, or in a place that is mostly gas, stays aloft as mist; on its own it falls as drops. A dry gas above incandescence radiates. | Steam, Shard, Prism, Rain; hot steam ↔ cold fog |
| **Combustion** | Heat above ignition (0.8) burns life: the life becomes heat and soot, and the ash keeps a seed in the field that sprouts when the place cools. Moving air feeds fire (it cools slower, burns faster); a vacuum starves it. | Cinderseed |
| **Expansion** | Heat (above 0.6) or vapour held in by mass bursts out: a flash or a steam jet, rings, and a radial kick; the heat spent becomes motion. | Blast; Geyser with no recipe |
| **Advection** | Moving air carries every other particle along its flow (mass resists). | (meant for Wildfire, Blizzard, Spore, Shockwave; see §24.14) |
| **Refraction** | Light bends where the medium is dense, and splits into colour in proportion to the density: index = ice 1, liquid 0.5, vapour 0.25, moving air 0.35. | Prism (ice: rainbows), Mirage (air: pale ghost copies) |
| **Rigidity** | Matter takes on the mass of its cell. (The looks then harden it.) | Shard, Hardlight, Thornroot, Blast debris |
| **Growth** | Cool life multiplies where there is liquid water or light. | Rain (heals), Sunbloom |
| **Transport** | Neighbours take on space and hop with it. Space folds toward mass (a well everything falls into). Space keeps the time of what is in it: cold slows the clock (things stop), heat hurries it. | Gravity well, Stasis, Hearthgate |
| **Sink** | An Inflow particle drains its channel from what is around it. | Quench, Siphon, Darkness, Desiccate |

**Looks are composed, channel by channel.** *(v2. The first version had named looks for some pairs: light with mass was "hardlight", life with mass "thorn", and so on. Those were a pair table in disguise and are gone.)* Each channel contributes one motif with a weight equal to its amount, and the particle's colour, size, opacity, drag, turbulence and buoyancy are the weighted mix (forces add):

| Channel | Motif |
|---|---|
| heat | black-body glow (only above incandescence, 0.7), rising, flicker |
| water | its phase: vapour (white, rising, opaque), mist (pale, hanging), drops (blue streaks, falling), ice (crystals) |
| mass | hardness: it turns whatever else the particle holds into a hard, long shard that keeps its momentum and ignores eddies; on its own, a ring of impulse |
| air | streaks along the motion, strong turbulence |
| light | emissive: it brightens and enlarges whatever carries it |
| life | the leaf form |
| space | violet, and motion in hops |
| negative channels | spent colours: cold, dust, crush, still, darkness (it also dims nearby glow), withered, recall |

So "hardlight" is light that has taken on mass, "thorn" is life that has, and a Blast's debris is heat that has. No rule mentions any of them.

**Polarity → sign.** Inflow particles are sinks. They are drawn toward the sigil as before, but they also *change on the way*: each starts looking like the world's own stuff and ends spent (heat → cold blue, light → darkness, life → withered, water → dust), and in the field they drain their channel from whatever they pass, so Quench cast into a fire puts it out and it smokes. An Inflow sigil's cores are all sinks, so they drain the world rather than reacting with each other. Turning alternates the sign at the doc's pulse rhythm.

**Decisions.**

- **Heterogeneous particles, not a pre-mixed one.** Each particle is one core's substance and the mixture happens where they meet. This shows the reaction (fire hitting water and steaming off) and uses the same code path when two different spells meet: Ember fired into a standing fog boils it.
- **The field is visual physics only** (SDS §24.3). It never writes gameplay state. Gameplay can adopt the same laws later at spell resolution, not per particle.
- **The engine predicts the laws too.** `predictLaws()` works out the mixture's temperature and channels without simulating, and the readout lists the laws a compound sets off. The chemistry tests check that the simulation agrees with every prediction.
- **Compound names stay as labels.** `COMPOUNDS` in `engine.js` still names the 21 pairs for the readout and the spellbook, but no behaviour or look depends on it.

**Vessel and form → carrier rig.** One authored rig per carrier (§8.3), taking a material and parameters:

| Rig | Parameters from the reading |
|---|---|
| Projectile | count, spread, speed (temperament, brace), curve and loft (barb angle), spin, stretch (crescent / long), size |
| Beam | range (lance length), sweep (lance bend and position, §8.1), width, 1.5 s duration |
| Burst | radius ≈ 10 r, ellipse from stretch, bias toward core offset |
| Cone | gap clock angle and width (+20°), leak fraction |
| Ward / Field | size, tier count (shell layers), persistence |
| Sentinel | ward core + projectile rig every 2 beats |
| Sustained beam | beam rig held while paid |
| Fountain | cone rig held while paid |
| (Creature, later) | body built from the material, per SRS §18 |

**Rim → operators on the rig.** Modifiers don't have effects of their own; they transform a rig (§8.2):

| Behaviour | Operator |
|---|---|
| Split | n + 1 rig instances across the spread |
| Shatter | n + 1 fragment instances spawned forward at impact |
| Widen | width / area × (1 + 0.3 n) |
| Echo | repeat the cast n times, 0.4 s apart, intensity × 0.7 each |
| Pulse | re-trigger the impact n times, 1 s apart |
| Orbit | n child motes circling the carrier |
| Brace | slower, thicker, heavier impact |
| Stagger | shockwave ring at impact |
| Wall | stretch the shape sideways: a burst becomes a line, a ward a wall |

**Leak → spray emitter.** A fraction L of the particles leave from the gap's direction at half intensity (Law IV, §7), forward for Outflow and back toward the caster for Inflow. Raw sigils spray in every direction.

**Quality and the hand → noise.**

| Input | Visual |
|---|---|
| Q | Jitter, flicker and desaturation rise as Q falls; Unstable wobbles visibly |
| Masterwork | Gold edge sparks (§12.3: "gold-edged ink") |
| Fizzle | One effect: grey ink spatter at the heart, nothing else |
| Temperament | Hot: faster, brighter, longer trails. Cold: slower, heavier, denser |
| Tremor, hesitations | Trail wobble; a visible stutter before release |

**The ink → the charge.** Before release, the player's own strokes light up in the order they were drawn, in the material's colour. Every cast is unique at no authoring cost, and it shows the Seal happening.

### 24.5 The fallback chain

Pure procedural output risks looking generic. The design is a hybrid, using the same idea as the SRS's authored recipes for three-core blends (§10):

1. **Hero effect** for an exact spell, if one is authored (signature spells, tutorial spells).
2. **Override** for a compound or a compound × carrier pair, only where the laws fall short.
3. **Procedural composition** (SDS §24.4).

The first match wins. Artists polish what players see most; the long tail of emergent spells still works and looks consistent. With substance and laws, the prototype needs no overrides: the two it had (Steam and Hardlight) now emerge and were removed. Heroes remain the place for signature and tutorial spells.

### 24.6 Readability rules

The visual language must stay as readable as the sigil language:

- Substance is always colour and material; carrier is always shape; modifiers each have one motif and never borrow another's.
- Polarity is always direction of flow.
- Quality never changes *what* a spell is, only how steady it looks.
- Spray is always visibly weaker (half intensity) than the main effect.

### 24.7 Budgets

Splits, echoes, orbits, chains and (later) swarms multiply. Every cast gets a particle budget, split across rig instances; emission rates scale down when instances multiply, so a five-way split costs the same as a single shot. Long-lived effects (wards, fountains) have a lower per-second budget than bursts. Detail degrades with count, not with spell power.

### 24.8 Determinism

The visual random seed comes from the spell signature (SDS §16.4) and the cast index, so the same drawing looks the same each time, and an echo or a replay matches the original.

### 24.9 Testing at scale

The SRS's automated stress test (§20.3) extends naturally: generate random parse trees (the demo's random-sigil generator already does), render each effect to a frame strip, and review contact sheets in bulk. Check for budget overruns, unreadable combinations, and modifiers that visually collide.

### 24.10 Tooling for the full game

Engine particle systems are built around exposed parameters, which is the shape of the spell description: Unreal Niagara (strongest data-driven control), Unity VFX Graph, Godot GPU particles. The composer is code that maps the description to those parameters. AI-generated effects aren't practical in real time today; they may help offline with textures and flipbooks.

### 24.11 Web prototype plan

Before committing to an engine, validate the visual grammar in the demo:

- A **second page** (`/fx`) of the same site, so `/` stays the plain drawing demo.
- A **WebGL particle layer** over the canvas, driven only by the spell description the demo already produces, with a **Canvas 2D fallback** where WebGL isn't available.
- A top-down "stage" reading of the effect: fore is up the screen from the sigil.
- All 7 materials, the 8 carriers, the 9 operators, polarity, leak spray, quality noise, the ink charge, and at least one override to exercise the fallback chain.
- A **Replay** button, and a **Surprise** button that casts random sigils without drawing, as a manual contact sheet.

### 24.12 Web prototype as built

**Files and routing.** `demo/fx.js` is the whole effects layer (~700 lines, no dependencies; the chemistry is in `demo/substance.js`). The `/fx` page is the same `index.html` and `app.js`: `demo/vercel.json` rewrites `/fx` to `index.html`, and `app.js` switches the layer on when the path is `/fx` (or `?fx` locally) and loads `fx.js` with a dynamic import. The plain page never downloads it. The only change to the plain page is a header link to `/fx`.

**Decision: one app, two modes.** A second copy of the page would drift. A route plus a flag keeps one codebase, and the effects layer can't break the drawing demo because the plain page never loads it.

**Hook.** `app.js` calls `fx.play(result, strokes, { origin, R })` after a successful Strike and after a spellbook Cast. `fx.js` reads only the reading (`parse`, `spell`) and the strokes. It never writes to them (SDS §24.3).

**Device support.**

| Renderer | When | Particle cap |
|---|---|---|
| WebGL 1 point sprites, two passes (alpha for smoke and ink, additive for light) | Any browser with WebGL: every current iPad, iPhone, Android, Mac and PC browser | 6,000 (2,500 with *reduce motion*) |
| Canvas 2D | No WebGL (very old or locked-down devices), or `?fx&canvas2d` to test | 1,500 (700 with *reduce motion*) |

WebGL 1 was chosen over WebGL 2 for the widest support; nothing in the prototype needs WebGL 2. Simulation runs on the CPU (plain arrays), which comfortably handles these counts on a tablet. GPU simulation is the engine's job, not the prototype's.

**What's implemented, against SDS §24.4.**

| Layer | As built |
|---|---|
| Substance | `demo/substance.js`: the seven core vectors, the eight laws over a 20 px field, and the look-from-state function. Rigs emit one core per particle in the drawn ratio; compounds, three-core blends and spell-on-spell meetings all come from the laws. |
| Fallback chain | No overrides or hero effects: every look is procedural. |
| Carrier rigs | Projectile (count, spread, speed, curve, lob, stretch), beam (range, sweep, 1.5 s), sustained beam (3.5 s), burst (radius, wall stretch, core-offset bias), cone and fountain (from the gap's clock angle and width), ward (one shell per tier, wall stretch, 4 s), sentinel (small ward + three shots). |
| Operators | Split, shatter, widen, echo, pulse, orbit, brace, stagger (shockwave rings), wall. |
| Polarity | Inflow particles are steered toward the sigil (beams drain back, impacts and bursts implode, cones pull in through the mouth). Turning flips the sign every half second. |
| Leak | Spray from the gap at half intensity; Inflow spray heads back toward the caster (below the sigil); raw sigils spray all round. |
| Spin (SRS §12.2) | From the reading's spin (rotation past the ±10° dead zone; none for Lumen; Rime ±30°). Projectiles: a two-strand corkscrew trail and a twisting head, winding faster with more spin. Beams: sweep at 2ρ °/s. Bursts and impacts: particles curl as streaks into a pinwheel. Wards: turn faster in the spin's direction. Spin is visual only, as in the SRS: it never changes where a spell goes. |
| Quality and hand | Jitter and flicker grow as Q falls; Masterwork trails throw gold sparks; Fizzle is a grey ink spatter only. Hot casts are brighter (and faster, through the launch speed); cold ones dimmer. |
| Ink charge | The drawn strokes light up in drawing order for 0.5 s before release. |
| Determinism | Seeded from cores, carriers, behaviours and Q. |
| Budget | Emission thins as the pool passes 60% of the cap, so many instances degrade detail instead of overflowing. |

**Decision: dim the room during a cast.** Additive light is nearly invisible on cream paper. While anything is playing, the layer fades a dark wash over the page (to 66%), then fades it out. It reads as the room's light being drawn into the spell.

**Decision: effects scale with the stage.** Every number in `FX_TUNE` and `LAW_TUNE` was tuned on a phone, where a sigil at Arm size has R ≈ 95 px. Sizes and speeds were absolute pixels, so on a monitor the sigil grew with the screen but the effect didn't, and looked small. The layer now simulates in *tuning px* and the renderer scales by k = stage short side ÷ `stage.refShortSide` (380): about 1 on a phone, 1.5 on an iPad, 2.3 on a 1080p monitor. Positions, speeds, sizes, the chemistry field's cells and the turbulence all scale together, so an effect fills the same share of the screen everywhere, and particle counts stay the same. The canvas's resolution is capped so the largest sprite (`stage.maxSpritePx` × k) stays under the GPU's point-size limit. k follows the stage, not the drawn sigil, so a small sigil on a phone still gets a phone-sized effect. The contact sheets pin k = 1 (`createFx(stage, { scale: 1 })`) so they stay comparable.

**Decision: a top-down stage.** In the game the spell leaves the page toward the target. The prototype shows it from above: fore is up the screen from the sigil, turned by the shear-based aim. Curves bend sideways; a lob grows in size as it rises toward the viewer; a sweeping beam starts up the screen and eases toward its side, up to `beam.lanceSweepDeg` (60°). (Until 17 Dec 2026 the reading's sweep never reached the layer: `spell.carriers` dropped it, so bent lances didn't sweep either.)

**Tools for review.** **Replay** (R) replays the last cast with the same seed. **Surprise** rolls a random v1 sigil, draws it as ink and Strikes it, as a manual version of the contact-sheet review in SDS §24.9.

**Checked** in headless Chrome (software WebGL and Canvas 2D) on: Ember Dart, Shard Fan with aft spoke (split + shatter), Steam (override), Siphon (Inflow beam), Hailmouth (cone from a mouth), Bulwark (walled ward), curving Lumen shot with flank beads (curve + orbit), and a Span shot with a leak (hops + spray). Not yet checked on a real iPad for frame rate.

**Chemistry, as built.** The laws run on the CPU once per frame before the particles move: deposit, then per-cell laws (Expansion, gravity wells), then per-particle laws, then the persistent field (seeds). At the 6,000-particle cap this costs about 6 ms a frame on a desktop CPU in node; not yet measured on an iPad. `node demo/tests/chemistry.js` simulates every pair in both polarities without a browser, checks that each law `predictLaws()` names fires, and checks 25 promises from the doc: Steam is vapour, a big Rime makes cold fog instead, Blast and Geyser expand, Cinderseed sprouts after it burns, Quench ends cold, Quench into fire puts it out, Ember into fog boils it, and so on. `python3 tools/fx_frames.py scenarios.json sheet.jpg` renders contact sheets in headless Chrome with a stepped clock (SDS §24.9); `tools/fx_scenarios.json` holds the scenarios below.

![Contact sheet: Ember, hot steam, cold fog, Quench, Geyser and Blast, four moments each](figures/fx_sheet_mixtures.jpg)

![Contact sheet: an Ember dart into a fog ward, Cinderseed, Shard fan, Rain, Prism beam, Siphon, Wildfire and a gravity well](figures/fx_sheet_compounds.jpg)

**Not in the prototype:** decals (scorch, frost), screen-space distortion, lights, sound, Bloom's growing vines, residue, and the game's 3D framing. Each is a later step of SDS §24.4.

### 24.13 Effect catalogue and tuning reference

Every number an effect uses lives in one of four tables: three in `demo/fx.js`, one in `demo/substance.js`:

| Table | What it holds |
|---|---|
| `FX_TUNE` | Timings, rates, speeds, sizes and gains for every rig and operator, grouped by effect (keys below) |
| `CORES` (substance.js) | Each core's channel vector, launch speed and spark chance |
| `LAW_TUNE` (substance.js) | Every threshold and rate the eight laws use |
| `KINDS` (substance.js) | The look of each state a particle can be in (flame, vapour, ice, shard, …) |

**Conventions.** Distances are tuning px (CSS px on a phone; scaled by k on larger stages, SDS §24.12) unless marked **R** (the sigil's outer vessel radius). A pair written `[a, b]` under "rate" or "count" means *a + b × intensity*, where intensity = √(potency ÷ 18), clamped 0.55–1.8 (`FX_TUNE.intensity`). Other pairs are a random range `[min, max]`. Rates are particles per second; gains multiply brightness and particle count.

**How to tune.**
1. Run locally (`cd demo && python3 -m http.server`) and open `index.html?fx`, or edit and deploy.
2. Draw the spell once, or press **🎲 Surprise** until one comes up, then press **↻ Replay** (R) after each edit and reload. Replay reuses the same seed, so only your change differs.
3. Check the fallback with `?fx&canvas2d`, and the budget with the device's *reduce motion* setting on.

#### Effects by trigger

| Effect | Plays when the reading has | Function in `fx.js` | `FX_TUNE` keys | Notes |
|---|---|---|---|---|
| Stage dim | any cast | `loop` | `stage.dim`, `dimIn`, `dimOut` | Dark wash so light reads on paper |
| Screen scale | always | `resize`, `run` | `stage.refShortSide`, `maxSpritePx` | Simulate in tuning px; draw × (short side ÷ 380) |
| Charge | any cast (not a Fizzle) | `charge` | `charge.*` | Your ink lights up in drawing order, then release |
| Projectile | carrier `projectile` (Ring + Barb) | `projectiles`, `projectileActor` | `projectile.*`, `stage.reachMin`, `reachMaxFrac` | Count and fan from the split; speed × launch speed × material `speed`; curve and lob from the barb's angle |
| Impact | a projectile or beam ending | `impact` | `impact.*` | Outward burst, or an implosion for Inflow; smoke if the material has it |
| Beam | carrier `beam` (Ring + Lance) | `beam` | `beam.*` (`dur`) | Length from the lance (6 m = full reach); lance bend and an off-crown lance sweep it toward that side (`beam.lanceSweepDeg` at full strength) |
| Sustained beam | carrier `sustained` (Seat + Lance) | `beam` | `beam.sustainedDur` | The same rig, held |
| Burst | carrier `burst` (Ring, no form) | `burst` | `burst.*` | Radius in R; ellipse from stretch; stronger toward the core's offset |
| Cone | carrier `cone` (Ring + Mouth) | `cone` | `cone.*` (`dur`) | Out of the gap's clock angle, width = gap + `extraWidthDeg` |
| Fountain | carrier `fountain` (Seat + Mouth) | `cone` | `cone.fountainDur` | The cone, held |
| Ward | carrier `ward` (Seat, no form) | `ward` | `ward.*` | One shell per tier, at `shell[0] + shell[1] × tier` R |
| Sentinel | carrier `sentinel` (Seat + Barb) | `carrier` → `ward` + `projectiles` | `sentinel.*` | Small ward plus `shots` single projectiles |
| Leak spray | gap leak L > 0 (or a raw sigil) | `spray` | `spray.*` | Rate × L; half intensity; Inflow heads back to the caster, `casterDist` R below |
| Split | fore Spoke | `projectiles` | — | Count and spread come straight from the reading |
| Shatter | aft Spoke | `impact` | `shatter.*` | n + 1 small projectiles fanned ±`fan` rad |
| Widen | flank Spoke | everywhere | `modifiers.widen` | Width and area × (1 + widen × n) |
| Echo | fore Bead | `compose` | `echo.*` | The whole cast again, `interval` s apart, × `falloff` each |
| Pulse | aft Bead | `impact`, `burst` | `pulse.*` | Impact again, `interval` s apart |
| Orbit | flank Bead | `orbit` | `orbit.*` | Motes circling the sigil |
| Brace | fore Bar | `projectileActor`, `impact` | `modifiers.brace`, `projectile.braceHead`, `impact.braceSpeed` | Slower (× brace per bar), bigger head, harder impact |
| Stagger | aft Bar | `shockwave` | `shockwave.*` | Expanding rings, larger per bar |
| Wall | flank Bar | `burst`, `ward` | `burst.wallStretch`, `ward.wallStretch` | Stretched sideways across fore |
| Spin | rotation past the dead zone | `projectileActor`, `beam`, `burst`, `impact`, `ward` | `spin.*` | Corkscrew trail, beam sweep at 2ρ °/s, pinwheel bursts, faster wards |
| Inflow | ccw vessel | all rigs (`toward`) | — | Particles steered back to the sigil |
| Turning | mixed directions | all rigs (`sign`) | — | Flips direction every half second |
| Quality noise | Q < 1 | `compose` | `quality.*` | Jitter (px) and flicker × (1 − Q) |
| Masterwork | Q ≥ 0.95 | `projectileActor` | `projectile.masterworkSparks` | Gold sparks on the trail |
| Hand | hot / cold temperament | `compose` | `hand.*` | Brightness ×; speed already comes from the reading |
| Sparks | a core's `spark` > 0 | `projectileActor` | `sparks.*` | Chance per frame of a small bright spark |
| Smoke | fire that cools, or is put out | `look` (kind `smoke`) | `KINDS.smoke` | No longer emitted on purpose: it is what burnt particles become |
| Law products | the laws (substance.js) | `product` | `products.*`, `LAW_TUNE.*` | Expansion flashes, steam jets and rings; refraction rays and ghosts; sprouts; wind-spread fire |
| Fizzle | Q < 0.25 | `fizzle` | `fizzle.*` | Grey ink spatter only; nothing else plays |
| Budget | always | `spawn` | `stage.max*`, `thinFrom` | Emission thins past `thinFrom` × cap |

#### Core vectors (`CORES`)

| Core | Channels (Outflow; Inflow negates them) | Speed | Spark |
|---|---|---|---|
| Ember | heat 3 | 1.0 | 0.2 |
| Rime | water 1, heat −0.35 | 0.8 | 0 |
| Force | mass 1 | 1.35 | 0.3 |
| Gale | air 1 | 1.15 | 0 |
| Lumen | light 1 | 1.2 | 0.15 |
| Bloom | life 1, heat 0.5 | 0.75 | 0 |
| Span | space 1 | 1.1 | 0.1 |

Bloom's vector is now life 1, heat 0.5. Heat capacity (how much a particle sets its cell's temperature) is 0.5·min(1, |heat|) + 1.5·|water| + |life| + 0.3·|air|. Light, space and mass have none, so they take a mixture's temperature without changing it. That is why a big Ember and a small Rime boil (mixture ≈ +0.6) while a small Ember and a big Rime don't (≈ −0.1, fog).

#### Laws (`LAW_TUNE`)

| Key | Meaning |
|---|---|
| `cell` | Field cell size, px |
| `phase.vapour`, `phase.ice`, `phase.wet` | Heat above which water is vapour, below which it is ice; water above `wet` counts |
| `conduct`, `mixWater` | Mixing: how fast heat moves to the cell's mean; how fast a gas takes up the water around it |
| `cool`, `glow` | Heat a dry hot gas radiates per s; heat above which it is incandescent |
| `sink` | How fast an Inflow particle drains its channel nearby |
| `bind` | How fast matter takes on the mass (or space) of its cell |
| `combustion.ignite`, `.rate`, `.sparks`, `.airFeeds`, `.vacuum` | Cell heat that burns life; burn rate; sparks; how much moving air feeds fire and a vacuum starves it |
| `expansion.threshold`, `.minHeat`, `.vapourK` | Pressure needed: (heat − minHeat) × mass + vapourK × vapour × mass |
| `expansion.radius`, `.kick`, `.cooldown`, `.spend` | Reach a + b√P px; kick speed; cooldown s; share of heat spent as motion |
| `advection.k`, `.full` | Pull toward the flow; air amount for full strength |
| `refraction.rate`, `.index`, `.bend`, `.disperse` | Image rate; each medium's index; bend angle; colour split per unit of index |
| `growth.rate`, `.maxGen`, `.sproutLife`, `.cool` | Growth chance; generations; sprout lifetime; heat above which life won't grow |
| `seed.cool`, `.rate`, `.decay`, `.perSprout` | Field heat below which ash sprouts; rate; decay; seed spent per sprout |
| `transport.clock`, `.minClock`, `.maxClock`, `.still` | Space's clock = 1 + clock × heat, clamped; how hard a slow clock stops motion |
| `transport.gravity`, `.gravityR`, `.gravityMin` | Well strength, reach, and space × mass needed |

#### Motifs (`MOTIFS`)

One entry per channel motif (and per spent motif): `c` (birth and death colour; heat uses black-body instead), `emit` (glows if true, opaque if false), `alpha`, `size` `[birth, death]`, `drag`, `turb`, `buoy` (px/s², negative rises), `flicker`, and optionally `shape` (0 glow · 1 shard · 2 ring · 3 streak · 4 leaf) and `stretch`. `compose()` mixes them by weight; the heaviest motif's shape wins unless mass has hardened the particle.

To change how something looks, change its channel's motif. To change how things combine, change a law. Neither is ever keyed to a compound or a pair.

### 24.14 Emergence test (held-out compounds)

**Question.** Are the compounds emergent, or were all 21 pairs worked out by hand? v1 had about 12 interaction rules and 6 named looks for 21 pairs, all written with the compound table in view, so it was mostly the table reorganised by channel.

**Method.** Nine compounds were held out: Hardlight, Thornroot, Blizzard, Mirage, Sunbloom, Spore, Shockwave, Stasis and Wildfire. Their checks (`demo/tests/heldout.js`) turn each one-line description from SRS §10 into a measurement that names no look or law: shapes, brightness, spread and speed, compared with each core on its own. The checks were committed (`1c0beae`) before the v2 redesign. v2 was then tuned only on the other compounds (`demo/tests/chemistry.js`) and committed (`053cd52`). The held-out checks were run once after that, and nothing has been tuned against them since.

**Result: 5 of 9 pass.**

| Held out | Result | Measured |
|---|---|---|
| Hardlight | pass | 100% of light particles hard |
| Thornroot | pass | 95% of life particles hard |
| Mirage | pass | 48 bent light images |
| Sunbloom | pass | life 1.43× brighter, 2.9× more of it |
| Stasis | pass | speed 0.03×, ageing 0.17× of Rime alone |
| Blizzard | **fail** | ice 40%, but only 9% streaked, and spread 0.67× of Rime alone |
| Spore | **fail** | life spread 0.94× of Bloom alone |
| Shockwave | **fail** | mass spread 0.98× of Force alone |
| Wildfire | **fail** | fire spread 1.06× of Ember alone |

**Reading the result honestly.**

- *Strongest evidence:* Hardlight and Thornroot. They come from one rule (mass hardens what it holds), which was tuned only on Shard.
- *Weaker evidence:* Mirage, Sunbloom and Stasis pass, but the rules behind them (refraction through a medium, growth in light, space's clock) were written by someone who knew those compounds from the doc, so they aren't blind predictions.
- *Leaks during the run:* one consistency test printed the looks of a held-out pair (Force + Bloom) once before that output was removed. And because ice counts as hard, the "mass-made shards are long" stretch was limited to mass so that ice alone wouldn't pass Blizzard's streak check without wind.
- *All four failures are about air.* In this model, Gale is only a gas that moves with the burst. It has no property that makes it a carrier, so in a burst it moves things no further than they would go on their own. The checks also fire every spell as a windless burst, where "downwind" has no direction. Air needs a real property (sustained flow, momentum that outlasts the burst) rather than per-compound fixes.
- *Next round:* fixing air would make these four training cases, so a real test then needs new held-out cases, for example the doc's three-core and Inflow variants (Spore's poison) and spell-on-spell meetings.

The contact sheet of random three-core mixtures (`tools/fx_scenarios_random.json`) also shows a readability problem: several mixtures come out as generic sparkly mush. Composing every motif at once is honest, but it doesn't make one effect dominant.

![Contact sheet: six random three-core mixtures and four held-out compounds](figures/fx_sheet_random.jpg)
