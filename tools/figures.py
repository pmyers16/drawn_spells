"""
figures.py — generates every illustration in docs/SIGIL_SYSTEM.md.

    python3 tools/figures.py            # writes docs/figures/*.svg

All sigils come from specs (see sigil_render.Spec); flawed variants are the
same spec drawn through a Flaw, so the pictures follow the rules in the doc.
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from sigil_render import *  # noqa

OUT = os.path.join(os.path.dirname(__file__), "..", "docs", "figures")
os.makedirs(OUT, exist_ok=True)
FIGS = {}


def fig(name):
    def deco(fn):
        FIGS[name] = fn
        return fn
    return deco


def caption(f, x, y, s, size=13, **kw):
    f.text(x, y, s, size=size, weight="bold", **kw)


def sub(f, x, y, s, size=11.5, **kw):
    f.text(x, y, s, size=size, color=INK_SOFT, italic=True, **kw)


# ---------------------------------------------------------------------------
# common specs
# ---------------------------------------------------------------------------
EMBER_DART = Spec(cores=[("ember",)], rim=[("barb", 0)])


# ---------------------------------------------------------------------------
@fig("hero")
def hero():
    f = Fig(960, 470)
    spec = Spec(tiers=3, cores=[("ember", 0.8, (-0.17, 0.06)), ("force", 0.62, (0.2, -0.08))],
                rim=[("barb", 0), ("spoke", -30), ("spoke", 30), ("bar", 90), ("bar", 270), ("coil", 180),
                     ("bead", 140), ("bead", 220)],
                sill=[[("eye",), ("tick",), ("tick",)], [("key", "moth")]])
    draw_sigil(f, spec, 480, 175, 78, glow_width=8)
    # two small flanking sigils
    draw_sigil(f, Spec(cores=[("rime",)], rim=[("lance", 0)]), 150, 230, 52)
    draw_sigil(f, Spec(vessel="seat", cores=[("bloom",)], direction="ccw", show_dir=True,
                       sill=[[("press",)]]), 810, 215, 52)
    sub(f, 150, 395, "Rime beam")
    sub(f, 480, 458, "Ember–Force blast, triple-tier, proximity + 1 s delay, keyed")
    sub(f, 810, 395, "Bloom ward (inflow), contact trigger")
    return f


# ---------------------------------------------------------------------------
@fig("anatomy")
def anatomy():
    f = Fig(960, 640)
    cx, cy, sc = 380, 270, 105
    spec = Spec(tiers=2, cores=[("ember", 0.85, (-0.17, 0.06)), ("force", 0.65, (0.21, -0.08))],
                rim=[("barb", 0), ("spoke", -30), ("spoke", 30), ("bar", 90), ("coil", 180)],
                sill=[[("eye",), ("tick",), ("tick",)], [("key", "moth")]], show_dir=True)
    # sectors
    T = to_screen_fn(cx, cy, sc)
    f.wedge((cx, cy), 1.25 * sc, 1.95 * sc, -45, 45, CAT["ember"], 0.07)
    f.wedge((cx, cy), 1.25 * sc, 1.95 * sc, 135, 225, CAT["force"], 0.07)
    f.wedge((cx, cy), 1.25 * sc, 1.95 * sc, 45, 135, CAT["gale"], 0.06)
    f.wedge((cx, cy), 1.25 * sc, 1.95 * sc, 225, 315, CAT["gale"], 0.06)
    f.text(*T(clock(0, 1.88)), "FORE", size=11, color=INK_SOFT, family=SANS)
    f.text(*T(clock(90, 1.82) + np.array([0, -0.05])), "FLANK", size=11, color=INK_SOFT, family=SANS)
    f.text(*T(clock(270, 1.82) + np.array([0, -0.05])), "FLANK", size=11, color=INK_SOFT, family=SANS)
    draw_sigil(f, spec, cx, cy, sc)

    L = 700
    f.callout(T((-0.17, 0.25)), (L, 70), "Heart: core glyphs", sub="what the spell is made of (category)")
    f.callout(T((0.21, -0.2)), (L, 128), "Second core = compound", sub="Ember + Force → Blast; size sets the blend")
    f.callout(T(clock(60, 1.0)), (L, 186), "Vessel ring (tier 1)", sub="power ceiling, stability, polarity")
    f.callout(T(clock(70, 1.2)), (L, 244), "Nested ring (tier 2)", sub="×1.6 ceiling, ×2 cost, harder")
    f.callout(T(clock(135, 1.2) + np.array([0.06, 0.1])), (L, 302), "Direction of the ring stroke",
              sub="clockwise = Outflow, counter = Inflow")
    f.callout(T(clock(90, 1.36)), (L, 360), "Flank mark (Bar)", sub="shapes spread / steadiness")
    f.callout(T(clock(180, 1.45) + np.array([0.1, 0])), (L, 418), "Aft mark (Coil)", sub="acts on arrival: linger")
    f.callout(T((1.2, -2.28)), (L, 476), "Sill: the trigger line", sub="a sigil with a sill waits")
    f.callout(T((-0.3, -1.71)), (L, 534), "Tie = AND", sub="eye + two ticks: seen, then 1 s")
    f.callout(T((0.9, -1.95)), (L, 592), "Key cartouche", sub="links this sigil to its twin")
    f.callout(T(clock(0, 1.55)), (215, 40), "Barb (form mark)",
              sub=["projectile; its position", "defines Fore"])
    f.callout(T(clock(-30, 1.33)), (160, 150), "Fore spokes", sub=["split into n+1", "shots in flight"])
    return f


# ---------------------------------------------------------------------------
@fig("pipeline")
def pipeline():
    f = Fig(960, 330)
    stages = [
        ("1 Capture", "nib samples: pos, rot,", "time, pressure, contact"),
        ("2 Clean", "1€ filter, resample", "by arc length"),
        ("3 Anchor", "air · surface · object", "· page → local frame"),
        ("4 Parse", "topology first, then", "templates → parse tree"),
        ("5 Measure", "affine fit per part:", "steer vs. sloppiness"),
        ("6 Interpret", "laws + grammar →", "carrier, payload, mods"),
        ("7 Seal", "Strike = fire now", "Sill = arm and wait"),
        ("8 Draw fuel", "room pools by category", "(traps: at trigger)"),
        ("9 Aftermath", "residue on targets,", "room depleted"),
    ]
    bw, bh = 168, 74
    xs = [30 + i * 186 for i in range(5)]
    pos = [(xs[i], 40) for i in range(5)] + [(xs[4 - i] , 210) for i in range(4)]
    for i, ((t, a, b), (x, y)) in enumerate(zip(stages, pos)):
        col = PAPER_DARK if i not in (3, 4, 5) else "#f1dcc9"
        f.rect(x, y, bw, bh, fill=col, stroke=INK, width=1.2)
        f.text(x + bw / 2, y + 24, t, size=15, weight="bold")
        f.text(x + bw / 2, y + 45, a, size=11.5, color=INK_SOFT)
        f.text(x + bw / 2, y + 61, b, size=11.5, color=INK_SOFT)
    for i in range(4):
        f.arrow((pos[i][0] + bw + 2, 77), (pos[i + 1][0] - 4, 77))
    f.arrow((xs[4] + bw / 2, 40 + bh + 2), (xs[4] + bw / 2, 206))
    for i in range(5, 8):
        f.arrow((pos[i][0] - 2, 247), (pos[i + 1][0] + bw + 4, 247))
    f.text(xs[3] + bw / 2 - 93, 140, "the logic engine (stages 4–6)", size=12, italic=True, color=INK_SOFT)
    f.poly([(xs[3] - 6, 128), (xs[3] - 6, 122), (xs[4] + bw + 6, 122), (xs[4] + bw + 6, 128)], stroke=RULE, width=1)
    f.text(480, 315, "Parsing is generous (did you mean a ring?) — measuring is strict (how good a ring was it?)",
           size=12.5, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
def stroke_order_marks(f, strokes, cx, cy, sc, color):
    T = to_screen_fn(cx, cy, sc)
    k = 0
    for st in strokes:
        if st.kind == "dot":
            k += 1
            p = T(st.pts[0])
            f.text(p[0] + 9, p[1] - 6, str(k), size=10, color=color, weight="bold", family=SANS)
            continue
        k += 1
        p0 = np.array(T(st.pts[0]))
        f.circle(p0, 8, fill=PAPER, stroke=color, width=1.2)
        f.text(p0[0], p0[1] + 3.5, str(k), size=9.5, color=color, weight="bold", family=SANS)
        # direction arrowhead mid-stroke
        m = len(st.pts) // 2
        a = np.array(T(st.pts[max(0, m - 1)]))
        b = np.array(T(st.pts[min(len(st.pts) - 1, m + 1)]))
        if np.linalg.norm(b - a) < 1e-3:
            continue
        d = (b - a) / np.linalg.norm(b - a)
        n = np.array([-d[1], d[0]])
        mid = np.array(T(st.pts[m])) if len(st.pts) > 2 else (a + b) / 2
        f.poly([mid - d * 7 + n * 4.5, mid, mid - d * 7 - n * 4.5], stroke=color, width=1.6)


@fig("cores")
def cores():
    f = Fig(960, 360)
    info = [
        ("ember", "Ember", "fire", "Heat", "1 stroke · open", "5 corners"),
        ("rime", "Rime", "frost · water", "Moisture", "3 strokes", "1 crossing · 6 ends"),
        ("force", "Force", "force · earth", "Surge (ground)", "1 stroke · closed", "1 loop · 3 corners"),
        ("gale", "Gale", "air · wind", "Moving air", "2 strokes · open", "4 ends · smooth"),
        ("lumen", "Lumen", "light", "Light", "loop + point", "1 loop · 1 dot"),
        ("bloom", "Bloom", "life", "Living growth", "2 strokes", "1 T-junction · 4 ends"),
        ("span", "Span", "space", "Ley lines", "3 strokes", "2 loops · 1 bridge"),
    ]
    for i, (k, name, cat, res, a, b) in enumerate(info):
        x = 70 + i * 137
        f.circle((x, 115), 64, fill=CAT[k], opacity=0.08)
        st = glyph(k)
        draw_strokes(f, st, x, 115, 135, width=3)
        stroke_order_marks(f, st, x, 115, 135, CAT[k])
        f.text(x, 215, name, size=18, weight="bold")
        f.text(x, 234, cat, size=12, color=INK_SOFT, italic=True)
        f.rect(x - 58, 246, 116, 22, fill=CAT[k], stroke="none", opacity=0.16, rx=11)
        f.text(x, 262, res, size=12, family=SANS)
        f.text(x, 292, a, size=11, color=INK_SOFT, family=SANS)
        f.text(x, 308, b, size=11, color=INK_SOFT, family=SANS)
    f.text(480, 344, "Numbers show canonical stroke order; arrowheads show canonical direction. "
                     "Bottom lines are each glyph's topology signature.", size=12, italic=True, color=INK_SOFT)
    return f


@fig("topology")
def topology():
    f = Fig(960, 270)
    # left: alchemy triangles problem
    x0 = 140
    tri = Spec(vessel="none", cores=[("force",)])
    draw_sigil(f, tri, x0 - 60, 110, 120, glow=False)
    draw_sigil(f, tri, x0 + 70, 110, 120, flaw=Flaw(rotate=180), glow=False)
    f.arrow((x0 - 20, 60), (x0 + 30, 60), curve=(0, -22), color=INK_SOFT)
    f.text(x0, 34, "rotate 180°", size=11, italic=True, color=INK_SOFT)
    caption(f, x0, 200, "Alchemy's △ fire / ▽ water")
    sub(f, x0, 220, "differ only by rotation — but rotation")
    sub(f, x0, 236, "is a spell parameter here. Rejected.")
    # right: skewed rime keeps topology
    x1 = 520
    r = Spec(vessel="none", cores=[("rime",)])
    draw_sigil(f, r, x1 - 120, 110, 125)
    draw_sigil(f, r, x1, 110, 125, flaw=Flaw(shear=22, stretch=(1.25, 0.85), seed=3, tremor=0.006))
    draw_sigil(f, r, x1 + 120, 110, 125, flaw=Flaw(rotate=35, stretch=(0.8, 1.1), wobble=0.01, seed=5))
    caption(f, x1, 200, "Topology survives distortion")
    sub(f, x1, 220, "skewed, stretched, rotated: still 3 strokes,")
    sub(f, x1, 236, "1 crossing, 6 free ends → always Rime")
    # far right: the rule
    x2 = 830
    f.rect(x2 - 110, 50, 220, 150, fill=PAPER_DARK, stroke=RULE)
    f.lines(x2, 78, ["Design rule for the", "vocabulary:", "", "no two glyphs may share a", "topology signature, and none", "may be a rotation or mirror", "of another."],
            size=12.5)
    return f


# ---------------------------------------------------------------------------
@fig("vessels")
def vessels():
    f = Fig(960, 300)
    items = [
        (Spec(cores=[("ember",)], show_dir=True), "Ring", "Release — fires once"),
        (Spec(vessel="seat", cores=[("ember",)], show_dir=True), "Seat", "Hold — persists while fed"),
        (Spec(cores=[("ember",)], gap=(0, 120)), "Mouth", "a ring with a wide gap: cone"),
        (Spec(tiers=2, cores=[("ember",)]), "Two tiers", "×1.6 ceiling · ×2 cost"),
        (Spec(tiers=3, cores=[("ember",)]), "Three tiers", "×2.56 ceiling · ×4 cost"),
        (Spec(vessel="none", cores=[("ember",)]), "No vessel", "Raw — casts, leaks 50%"),
    ]
    for i, (s, n, d) in enumerate(items):
        x = 80 + i * 160
        draw_sigil(f, s, x, 125, 52 if s.tiers < 3 else 44)
        caption(f, x, 228, n, size=15)
        sub(f, x, 248, d)
    f.text(480, 286, "The arrowhead on Ring and Seat shows the stroke direction: clockwise here = Outflow.",
           size=12, italic=True, color=INK_SOFT)
    return f


@fig("polarity")
def polarity():
    f = Fig(960, 250)
    rows = [("ember", "scorch", "draw heat out: chill, quench"),
            ("force", "push", "pull"),
            ("bloom", "mend / grow", "siphon life to caster"),
            ("lumen", "flare", "swallow light: darkness"),
            ("span", "send", "summon / recall")]
    for i, (k, out, inn) in enumerate(rows):
        x = 96 + i * 192
        draw_sigil(f, Spec(cores=[(k,)], show_dir=True), x - 42, 95, 34)
        draw_sigil(f, Spec(cores=[(k,)], direction="ccw", show_dir=True), x + 42, 95, 34)
        f.text(x - 42, 158, "Outflow", size=12, weight="bold")
        f.text(x + 42, 158, "Inflow", size=12, weight="bold")
        f.lines(x - 42, 178, wrap(out, 14), size=11, color=INK_SOFT, italic=True)
        f.lines(x + 42, 178, wrap(inn, 14), size=11, color=INK_SOFT, italic=True)
    f.text(480, 236, "Deosil (sunwise) pushes the work out into the world; widdershins pulls it back toward the sigil.",
           size=12.5, italic=True, color=INK_SOFT)
    return f


def wrap(s, n):
    words, lines, cur = s.split(), [], ""
    for w in words:
        if len(cur) + len(w) + 1 > n and cur:
            lines.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    lines.append(cur)
    return lines


# ---------------------------------------------------------------------------
@fig("gaps")
def gaps():
    f = Fig(960, 300)
    items = [(0, "Sealed", "0° · no leak"), (12, "Weep", "12° · 10% sprays out"),
             (40, "Leak", "40° · 33% sprays out"), (90, "Mouth", "90° · 75% → cone"),
             (150, "Wide mouth", "150° · all → wide cone")]
    for i, (g, n, d) in enumerate(items):
        x, y, sc = 96 + i * 192, 140, 46
        L = min(1, g / 120)
        if g:
            f.wedge((x, y), sc * 1.05, sc * (1.25 + 0.9 * L), -g / 2 - 10, g / 2 + 10, CAT["ember"], 0.12 + 0.25 * L)
        draw_sigil(f, Spec(cores=[("ember",)], gap=(0, g) if g else None), x, y, sc)
        caption(f, x, 238, n, size=15)
        sub(f, x, 256, d)
    f.text(480, 286, "Leak fraction L = gap ÷ 120°, capped at 1. Escaping energy always leaves through the gap, "
                     "at half efficiency.", size=12, italic=True, color=INK_SOFT)
    return f


@fig("backfire")
def backfire():
    f = Fig(960, 290)

    def frame(x, title, d1):
        f.rect(x - 140, 20, 280, 215, fill=PAPER_DARK, stroke=RULE, rx=8)
        caption(f, x, 260, title)
        sub(f, x, 278, d1)

    # (a) air sigil, gap at 3 o'clock, top-down view
    x = 160
    frame(x, "Air sigil, gap at 3 o'clock", "spray leaves right-and-forward")
    f.circle((x, 205), 8, fill=INK)
    f.text(x, 228, "caster (top-down)", size=10, color=INK_SOFT, family=SANS)
    f.poly([(x - 30, 160), (x + 30, 160)], stroke=INK, width=4)
    f.text(x - 36, 164, "sigil", size=10, color=INK_SOFT, family=SANS, anchor="end")
    f.arrow((x, 155), (x, 50), color=CAT["ember"], width=2.2)
    f.wedge((x + 28, 160), 8, 90, 25, 65, CAT["ember"], 0.35)
    f.circle((x + 95, 70), 7, fill="none", stroke=INK, width=1.4)
    f.text(x + 95, 56, "ally?", size=10, color=INK_SOFT, family=SANS)
    # (b) inflow sigil with gap: spray tilts back at caster
    x = 480
    frame(x, "Inflow ring with a gap", "energy runs inward, so the spray tilts back: backfire")
    f.circle((x, 205), 8, fill=INK)
    f.text(x, 228, "caster (top-down)", size=10, color=INK_SOFT, family=SANS)
    f.poly([(x - 30, 140), (x + 30, 140)], stroke=INK, width=4)
    f.arrow((x, 60), (x, 130), color=CAT["force"], width=2.2)
    f.text(x + 8, 80, "pull", size=10, color=INK_SOFT, family=SANS, anchor="start")
    f.wedge((x + 10, 140), 8, 85, 150, 200, CAT["ember"], 0.35)
    # (c) floor trap: aim the leak
    x = 800
    frame(x, "Floor trap, gap facing the door", "technique: the leak becomes a directed fan")
    f.rect(x - 140, 20, 280, 26, fill=INK_SOFT, stroke="none", rx=0, opacity=0.25)
    f.text(x, 38, "doorway", size=10.5, color=INK, family=SANS)
    draw_sigil(f, Spec(cores=[("ember",)], gap=(0, 50), sill=[[("eye",)]]), x, 150, 28, glow_width=4)
    f.wedge((x, 150), 30, 100, -35, 35, CAT["ember"], 0.3)
    return f


# ---------------------------------------------------------------------------
@fig("compass")
def compass():
    f = Fig(960, 360)
    def comp(cx, cy, sc, barb, title, note):
        for a0, a1, c, op in [(-45, 45, CAT["ember"], 0.12), (135, 225, CAT["force"], 0.12),
                              (45, 135, CAT["gale"], 0.10), (225, 315, CAT["gale"], 0.10)]:
            f.wedge((cx, cy), 1.1 * sc, 1.9 * sc, a0 + barb, a1 + barb, c, op)
        T = to_screen_fn(cx, cy, sc)
        draw_sigil(f, Spec(cores=[("ember",)], rim=[("barb", barb)]), cx, cy, sc)
        f.text(*T(clock(barb, 1.55) + clock(barb + 90, 0.35)), "FORE", size=12, family=SANS, weight="bold")
        f.text(*T(clock(barb + 180, 1.6)), "AFT", size=12, family=SANS, weight="bold")
        f.text(*T(clock(barb + 90, 1.55)), "FLANK", size=11, family=SANS)
        f.text(*T(clock(barb + 270, 1.55)), "FLANK", size=11, family=SANS)
        caption(f, cx, cy + 2.25 * sc, title)
        sub(f, cx, cy + 2.25 * sc + 18, note)
    comp(170, 150, 62, 0, "Barb at 12: straight shot", "Fore = the barb's side")
    comp(480, 150, 62, 90, "Barb at 3: curves right", "the compass turns with the barb")
    comp(790, 150, 62, 180, "Barb at 6: lobbed arc", "rises, then drops onto the target")
    return f


@fig("rim_marks")
def rim_marks():
    f = Fig(960, 230)
    marks = [("barb", "Barb", "projectile"), ("lance", "Lance", "beam"), ("spoke", "Spoke", "split / shatter"),
             ("bead", "Bead", "echo (repeat)"), ("hook", "Hook", "seek / cling"), ("thorn", "Thorn", "pierce / rend"),
             ("coil", "Coil", "spiral / linger"), ("bolt", "Bolt", "chain / arc"), ("bar", "Bar", "brace / heavy")]
    for i, (k, n, d) in enumerate(marks):
        x = 58 + i * 105
        y = 250
        sc = 120
        T = to_screen_fn(x, y, sc)
        pts = [T(p) for p in arc(1.0, -16, 16, 1)]
        f.poly(pts, stroke=INK_SOFT, width=2.2, opacity=0.6)
        st = rim_mark(k, 0, 1.04, color=CAT["ember"], length=0.6 if k == "lance" else 1.0)
        draw_strokes(f, st, x, y, sc, width=2.6)
        caption(f, x, 158, n, size=15)
        sub(f, x, 175, d)
    f.text(480, 24, "Rim marks sit outside the outermost ring. Form marks (Barb, Lance) choose the carrier; "
                    "the rest modify it.", size=12.5, italic=True, color=INK_SOFT)
    f.poly([(203, 190), (203, 198), (950, 198), (950, 190)], stroke=RULE, width=1)
    f.text(576, 214, "modifiers: count = magnitude · sector (fore / aft / flank) = when it applies", size=11.5,
           color=INK_SOFT, family=SANS)
    f.poly([(10, 190), (10, 198), (190, 198), (190, 190)], stroke=RULE, width=1)
    f.text(100, 214, "form marks", size=11.5, color=INK_SOFT, family=SANS)
    return f


# ---------------------------------------------------------------------------
@fig("forms")
def forms():
    f = Fig(960, 420)
    col = CAT["ember"]

    def panel(x, y, spec, title, note, effect):
        f.rect(x - 150, y - 90, 300, 190, fill=PAPER_DARK, stroke=RULE, rx=8, opacity=0.6)
        draw_sigil(f, spec, x - 80, y - 5, 30, glow_width=5)
        effect(x + 55, y - 5)
        caption(f, x, y + 72, title)
        sub(f, x, y + 89, note)

    def proj(x, y):
        f.circle((x - 30, y + 30), 6, fill=INK)
        f.arrow((x - 30, y + 20), (x + 55, y - 55), color=col, width=2.5)
        f.circle((x + 25, y - 30), 7, fill=col, opacity=0.8)

    def beam(x, y):
        f.circle((x - 30, y + 30), 6, fill=INK)
        f.poly([(x - 26, y + 24), (x + 60, y - 60)], stroke=col, width=7, opacity=0.5)
        f.poly([(x - 26, y + 24), (x + 60, y - 60)], stroke=col, width=2)

    def burst(x, y):
        for r, o in [(50, 0.12), (34, 0.2), (18, 0.35)]:
            f.circle((x, y), r, fill=col, opacity=o)
        for a in range(0, 360, 45):
            f.arrow(np.array((x, y)) + np.array([math.sin(math.radians(a)), -math.cos(math.radians(a))]) * 22,
                    np.array((x, y)) + np.array([math.sin(math.radians(a)), -math.cos(math.radians(a))]) * 48,
                    color=col, head=5, width=1.3)

    def ward(x, y):
        f.circle((x - 45, y + 35), 6, fill=INK)
        f.poly([(x - 30, y - 50), (x + 40, y + 10)], stroke=col, width=9, opacity=0.35)
        f.poly([(x - 30, y - 50), (x + 40, y + 10)], stroke=col, width=2)
        f.arrow((x + 60, y - 60), (x + 18, y - 22), color=INK_SOFT, head=6)
        f.text(x + 50, y + 38, "held", size=11, italic=True, color=INK_SOFT)

    def sentinel(x, y):
        f.rect(x - 40, y - 8, 16, 16, fill=col, stroke="none", opacity=0.6, rx=2)
        for k in range(3):
            f.arrow((x - 18 + k * 2, y - k * 2), (x + 55, y - 30 - k * 14), color=col, head=5, width=1.4,
                    dash="4,3" if k else None)
        f.text(x + 10, y + 40, "fires each beat", size=11, italic=True, color=INK_SOFT)

    def cone(x, y):
        f.circle((x - 40, y + 30), 6, fill=INK)
        f.wedge((x - 40, y + 30), 10, 95, 15, 75, col, 0.3)

    panel(165, 110, Spec(cores=[("ember",)], rim=[("barb", 0)]), "Ring + Barb → Projectile", "launches along the sigil's facing", proj)
    panel(480, 110, Spec(cores=[("ember",)], rim=[("lance", 0, {"length": 0.7})]), "Ring + Lance → Beam", "lance length = range", beam)
    panel(795, 110, Spec(cores=[("ember",)]), "Ring alone → Burst", "centred on the sigil itself!", burst)
    panel(165, 320, Spec(vessel="seat", cores=[("ember",)]), "Seat alone → Ward / Field", "persists while the room pays", ward)
    panel(480, 320, Spec(vessel="seat", cores=[("ember",)], rim=[("barb", 0)]), "Seat + Barb → Sentinel", "a held vessel that keeps firing", sentinel)
    panel(795, 320, Spec(cores=[("ember",)], gap=(0, 120)), "Mouth → Cone", "spray from the gap", cone)
    return f


# ---------------------------------------------------------------------------
@fig("sill")
def sill():
    f = Fig(960, 470)
    items = [
        ([[("tick",), ("tick",), ("tick",)]], "Ticks: Timer", "3 ticks = 3 beats (1.5 s)"),
        ([[("eye",)]], "Eye: Proximity", "eye width → detection radius"),
        ([[("eye", "blind")]], "Open eye: blind spot", "gap in the lid = unseen side"),
        ([[("press",)]], "Press: Contact", "heavier dot = heavier step"),
        ([[("key", "moth")]], "Cartouche: Key", "fires with its twin"),
        ([[("sign",)]], "Signature: Command", "caster's own mark, from range"),
        ([[("cond", "ember")]], "Core glyph: Condition", "\"when fire is cast near me\""),
        ([[("cond", "force")]], "Force on sill", "\"when this surface is struck\""),
    ]
    for i, (sl, n, d) in enumerate(items):
        x = 120 + (i % 4) * 240
        y = 105 + (i // 4) * 190
        draw_sigil(f, Spec(cores=[("ember",)], sill=sl), x, y - 10, 42)
        caption(f, x, y + 95, n, size=14)
        sub(f, x, y + 113, d)
    return f


@fig("sill_logic")
def sill_logic():
    f = Fig(960, 300)
    ex = [
        ([[("eye",), ("tick",), ("tick",)]], "Tied: Eye AND 2 beats", "seen, then fires 1 s later"),
        ([[("eye",)], [("press",)]], "Untied: Eye OR Press", "whichever happens first"),
        ([[("eye",), ("press",)], [("sign",)]], "(Eye AND Press) OR Sign", "or the caster fires it by command"),
    ]
    for i, (sl, n, d) in enumerate(ex):
        x = 160 + i * 320
        draw_sigil(f, Spec(cores=[("ember",)], sill=sl), x, 115, 62)
        caption(f, x, 255, n, size=14)
        sub(f, x, 274, d)
    return f


# ---------------------------------------------------------------------------
COMPOUNDS = {
    ("ember", "rime"): "Steam", ("ember", "force"): "Blast", ("ember", "gale"): "Wildfire",
    ("ember", "lumen"): "Flare", ("ember", "bloom"): "Cinderseed", ("ember", "span"): "Hearthgate",
    ("rime", "force"): "Shard", ("rime", "gale"): "Blizzard", ("rime", "lumen"): "Prism",
    ("rime", "bloom"): "Rain", ("rime", "span"): "Stasis",
    ("force", "gale"): "Shockwave", ("force", "lumen"): "Hardlight", ("force", "bloom"): "Thornroot",
    ("force", "span"): "Gravity well",
    ("gale", "lumen"): "Mirage", ("gale", "bloom"): "Spore", ("gale", "span"): "Slipstream",
    ("lumen", "bloom"): "Sunbloom", ("lumen", "span"): "Window",
    ("bloom", "span"): "Graft",
}
ORDER = ["ember", "rime", "force", "gale", "lumen", "bloom", "span"]


def mix(c1, c2, t=0.5):
    a = np.array([int(c1[i:i + 2], 16) for i in (1, 3, 5)])
    b = np.array([int(c2[i:i + 2], 16) for i in (1, 3, 5)])
    m = (a * (1 - t) + b * t).astype(int)
    return "#" + "".join(f"{v:02x}" for v in m)


@fig("compounds")
def compounds():
    f = Fig(960, 560)
    x0, y0, cw, ch = 175, 70, 108, 62
    for i, k in enumerate(ORDER):
        # column headers
        x = x0 + i * cw + cw / 2
        draw_strokes(f, glyph(k), x - 26, 36, 46, width=1.8, glow=False)
        f.text(x + 8, 41, CAT_NAME[k], size=13, weight="bold", anchor="start")
        # row headers
        y = y0 + i * ch + ch / 2
        draw_strokes(f, glyph(k), 40, y, 46, width=1.8, glow=False)
        f.text(62, y + 5, CAT_NAME[k], size=13, weight="bold", anchor="start")
    for i, a in enumerate(ORDER):
        for j, b in enumerate(ORDER):
            x = x0 + j * cw
            y = y0 + i * ch
            if i == j:
                f.rect(x + 2, y + 2, cw - 4, ch - 4, fill=CAT[a], stroke="none", opacity=0.22, rx=6)
                f.text(x + cw / 2, y + ch / 2 + 4, "Twin: ×1.3, +stable", size=10.5, color=INK_SOFT, italic=True)
            elif j > i:
                name = COMPOUNDS[(a, b)]
                f.rect(x + 2, y + 2, cw - 4, ch - 4, fill=mix(CAT[a], CAT[b]), stroke="none", opacity=0.2, rx=6)
                f.rect(x + 2, y + ch - 8, (cw - 4) / 2, 6, fill=CAT[a], stroke="none", opacity=0.8, rx=2)
                f.rect(x + 2 + (cw - 4) / 2, y + ch - 8, (cw - 4) / 2, 6, fill=CAT[b], stroke="none", opacity=0.8, rx=2)
                f.text(x + cw / 2, y + ch / 2 + 2, name, size=13.5, weight="bold")
            else:
                f.rect(x + 2, y + 2, cw - 4, ch - 4, fill="none", stroke=RULE, width=0.8, rx=6, dash="3,3")
    f.text(480, 530, "Every pair has a named compound (upper triangle; order doesn't matter). "
                     "Three or more cores make a raw blend unless a recipe is known.",
           size=12.5, italic=True, color=INK_SOFT)
    return f


@fig("blend")
def blend():
    f = Fig(960, 300)
    items = [((0.75, 0.48), "Scalding steam", "70 : 30 → hot, damaging"),
             ((0.6, 0.6), "Steam", "50 : 50 → cloud that scalds"),
             ((0.48, 0.75), "Cold fog", "30 : 70 → blinding, chilling")]
    for i, ((a, b), n, d) in enumerate(items):
        x = 160 + i * 320
        draw_sigil(f, Spec(cores=[("ember", a, (-0.3 * a / 0.6 + 0.02, 0.02)), ("rime", b, (0.3 * b / 0.6 - 0.02, -0.02))]),
                   x, 120, 70)
        wa = a * a / (a * a + b * b)
        f.rect(x - 90, 218, 180 * wa, 10, fill=CAT["ember"], stroke="none", rx=2)
        f.rect(x - 90 + 180 * wa, 218, 180 * (1 - wa), 10, fill=CAT["rime"], stroke="none", rx=2)
        caption(f, x, 252, n, size=14)
        sub(f, x, 270, d)
    f.text(480, 292, "Blend ratio = ratio of the cores' drawn areas. It also splits the cost between their two resources.",
           size=12, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
@fig("measure")
def measure():
    f = Fig(960, 380)
    spec = Spec(cores=[("ember",)], rim=[("barb", 0)])
    # big overlay
    fl = Flaw(shear=14, stretch=(1.12, 0.94), rotate=8, tremor=0.005, wobble=0.03, seed=7)
    cx, cy = 150, 170
    draw_sigil(f, spec, cx + 8, cy - 4, 62, glow=False, ink=CAT["force"], width=1.4)
    draw_sigil(f, spec, cx, cy, 62, flaw=fl)
    caption(f, cx, 300, "Ideal (blue) vs. drawn (ink)")
    sub(f, cx, 318, "best-fit affine transform A + offset t")
    f.arrow((285, 170), (325, 170), color=INK_SOFT)
    parts = [
        ("Translation", Flaw(), (0.25, 0.1), "where it starts"),
        ("Rotation 8°", Flaw(rotate=8), None, "spin / sweep"),
        ("Scale 1.0", Flaw(stretch=(1.0, 1.0)), None, "size class"),
        ("Stretch 1.12 : 0.94", Flaw(stretch=(1.12, 0.94)), None, "wide vs. long"),
        ("Shear 14°", Flaw(shear=14), None, "aim offset"),
        ("Residual 4.1%", Flaw(tremor=0.005, wobble=0.03, seed=7), None, "quality → power"),
    ]
    for i, (n, fw, off, d) in enumerate(parts):
        x = 395 + (i % 3) * 200
        y = 105 + (i // 3) * 155
        draw_sigil(f, spec, x, y, 34, glow=False, ink=CAT["force"], width=1.1)
        if off:
            draw_sigil(f, spec, x + off[0] * 34, y - off[1] * 34, 34, glow=False)
        else:
            draw_sigil(f, spec, x, y, 34, flaw=fw, glow=False)
        caption(f, x, y + 70, n, size=13)
        sub(f, x, y + 86, d)
    f.text(560, 365, "Systematic parts of the error (the transform) steer. What's left over (the residual) weakens.",
           size=12.5, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
@fig("flaws")
def flaws():
    f = Fig(960, 600)
    spec = EMBER_DART

    def traj(x, y, kind):
        """top-down trajectory sketch: caster at bottom."""
        f.rect(x - 70, y, 140, 130, fill=PAPER_DARK, stroke=RULE, rx=6, opacity=0.7)
        c = np.array([x, y + 115])
        f.circle(c, 5, fill=INK)
        col = CAT["ember"]
        if kind == "ideal":
            f.arrow(c - [0, 10], (x, y + 15), color=col, width=2.2)
        elif kind == "lean":
            f.poly([c - [0, 10], (x, y + 15)], stroke=INK_SOFT, width=1, dash="3,3")
            f.arrow(c - [0, 10], (x + 38, y + 15), color=col, width=2.2)
            f.text(x + 30, y + 75, "21°", size=11, family=SANS, color=INK_SOFT)
        elif kind == "wide":
            f.arrow(c - [0, 10], (x, y + 30), color=col, width=2.2)
            f.poly([(x - 30, y + 30), (x, y + 18), (x + 30, y + 30)], stroke=col, width=4, opacity=0.6)
        elif kind == "rot":
            pts = [(x + 6 * math.sin(t * 14), y + 105 - t * 90) for t in np.linspace(0, 1, 60)]
            f.poly(pts, stroke=col, width=2)
            f.text(x + 20, y + 40, "spin", size=11, family=SANS, color=INK_SOFT, anchor="start")
        elif kind == "gap":
            f.arrow(c - [0, 10], (x, y + 15), color=col, width=1.6)
            f.wedge(c - [0, 22], 4, 50, 285, 325, col, 0.35)
            f.text(x - 36, y + 36, "spray", size=10, family=SANS, color=INK_SOFT)
        elif kind == "tremor":
            pts = [(x + 5 * math.sin(t * 40) * t, y + 105 - t * 90) for t in np.linspace(0, 1, 90)]
            f.poly(pts, stroke=col, width=1.6)
        elif kind == "inflow":
            f.circle((x, y + 25), 7, fill="none", stroke=INK, width=1.4)
            f.arrow((x, y + 40), (x, y + 95), color=col, width=2.2)
            f.text(x + 12, y + 70, "pulls", size=11, family=SANS, color=INK_SOFT, anchor="start")
        elif kind == "curve":
            pts = [(x + 45 * t * t, y + 105 - t * 90) for t in np.linspace(0, 1, 40)]
            f.poly(pts, stroke=col, width=2.2)
            f.poly([(x + 10, y + 15), (x + 10, y + 40)], stroke=INK, width=5)  # cover
            f.text(x - 12, y + 30, "cover", size=10, family=SANS, color=INK_SOFT, anchor="end")

    panels = [
        (spec, None, "Ideal", "Clean · straight", "ideal"),
        (spec, Flaw(shear=14), "Leans right (shear 14°)", "fires 21° right", "lean"),
        (spec, Flaw(stretch=(1.35, 0.8)), "Stretched wide", "a flat crescent, wider hit", "wide"),
        (spec, Flaw(rotate=30), "Rotated 30°", "spins in flight", "rot"),
        (Spec(cores=[("ember",)], rim=[("barb", 0)], gap=(215, 30)), None, "Gap at 7 o'clock", "25% sprays down-left, wasted",
         "gap"),
        (spec, Flaw(tremor=0.011, seed=4), "Shaky hand", "wobbles, −18% power", "tremor"),
        (Spec(cores=[("ember",)], rim=[("barb", 0)], direction="ccw", show_dir=True), None, "Ring drawn backwards",
         "Inflow: draws heat out", "inflow"),
        (Spec(cores=[("ember",)], rim=[("barb", 60)]), None, "Barb at 2 o'clock", "technique: curves round cover",
         "curve"),
    ]
    for i, (s, fw, n, d, k) in enumerate(panels):
        x = 120 + (i % 4) * 240
        y = 20 + (i // 4) * 290
        draw_sigil(f, s, x, y + 62, 36, flaw=fw)
        traj(x, y + 120, k)
        caption(f, x, y + 268, n, size=13.5)
        sub(f, x, y + 284, d)
    return f


# ---------------------------------------------------------------------------
def axes(f, x, y, w, h, xr, yr, xt, yt, xticks, yticks, xfmt="{:g}", yfmt="{:g}"):
    X = lambda v: x + (v - xr[0]) / (xr[1] - xr[0]) * w
    Y = lambda v: y + h - (v - yr[0]) / (yr[1] - yr[0]) * h
    for t in yticks:
        f.poly([(x, Y(t)), (x + w, Y(t))], stroke=RULE, width=0.7, opacity=0.6)
        f.text(x - 6, Y(t) + 4, yfmt.format(t), size=10.5, anchor="end", color=INK_SOFT, family=SANS)
    for t in xticks:
        f.text(X(t), y + h + 16, xfmt.format(t), size=10.5, color=INK_SOFT, family=SANS)
    f.poly([(x, y + h), (x + w, y + h)], stroke=INK_SOFT, width=1)
    f.text(x + w / 2, y + h + 34, xt, size=12, color=INK, family=SANS)
    f.text(x - 40, y - 12, yt, size=12, color=INK, family=SANS, anchor="start")
    return X, Y


def smoothstep(e0, e1, x):
    t = min(1, max(0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def quality(eps):
    return 1 - smoothstep(0.03, 0.25, eps)


@fig("quality")
def quality_fig():
    f = Fig(960, 340)
    X, Y = axes(f, 70, 40, 380, 230, (0, 0.3), (0, 1), "residual ε (RMS error ÷ component radius)",
                "component quality q", [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3], [0, 0.25, 0.5, 0.8, 0.95, 1],
                xfmt="{:.2f}")
    bands = [(0.95, 1.0, "Masterwork", CAT["lumen"]), (0.8, 0.95, "Clean", CAT["bloom"]), (0.5, 0.8, "Rough", CAT["gale"]),
             (0.25, 0.5, "Unstable", CAT["ember"]), (0, 0.25, "Fizzle", "#7a6a5a")]
    for lo, hi, n, c in bands:
        f.rect(70, Y(hi), 380, Y(lo) - Y(hi), fill=c, stroke="none", opacity=0.1, rx=0)
        f.text(446, (Y(lo) + Y(hi)) / 2 + 4, n, size=11, anchor="end", color=INK_SOFT, family=SANS)
    pts = [(X(e), Y(quality(e))) for e in np.linspace(0, 0.3, 120)]
    f.poly(pts, stroke=INK, width=2)
    f.poly([(X(0.03), Y(0)), (X(0.03), Y(1))], stroke=INK_SOFT, width=1, dash="3,3")
    f.text(X(0.03) + 4, Y(0.08), "plateau ends", size=10.5, anchor="start", color=INK_SOFT, family=SANS)
    # right chart: power & efficiency vs Q
    X2, Y2 = axes(f, 560, 40, 360, 230, (0, 1), (0, 1.3), "sigil quality Q", "multiplier",
                  [0, 0.25, 0.5, 0.75, 1], [0, 0.5, 1.0, 1.25])
    pw = [(X2(q), Y2(0 if q < 0.25 else (q ** 1.5 if q < 0.95 else 1.15))) for q in np.linspace(0, 1, 200)]
    ef = [(X2(q), Y2(0.5 + 0.5 * q)) for q in np.linspace(0, 1, 100)]
    f.poly(pw, stroke=CAT["ember"], width=2)
    f.poly(ef, stroke=CAT["rime"], width=2)
    f.text(X2(0.62), Y2(0.36), "power = Q^1.5", size=12, color=INK, family=SANS, anchor="start")
    f.poly([(X2(0.6), Y2(0.33)), (X2(0.55), Y2(0.55 ** 1.5))], stroke=CAT["ember"], width=1)
    f.text(X2(0.35), Y2(0.95), "efficiency η = 0.5 + 0.5·Q", size=12, color=INK, family=SANS, anchor="start")
    f.text(X2(0.97), Y2(1.2), "masterwork +15%", size=11, color=INK_SOFT, family=SANS, anchor="end")
    f.text(X2(0.12), Y2(0.08), "fizzle", size=11, color=INK_SOFT, family=SANS)
    f.text(480, 330, "Smooth curves, a perfect plateau, and one cliff (fizzle below Q = 0.25). Tunable data, not code.",
           size=12, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
@fig("sizes")
def sizes():
    f = Fig(960, 320)
    items = [("Palm", "< 15 cm", 12, 95, ["quick, cheap, weak;", "objects only through gates"], "area ≈ 1 m"),
             ("Arm", "15–40 cm", 32, 270, ["the combat default"], "area ≈ 2.5 m"),
             ("Body", "40–90 cm", 62, 480, ["surface or book only;", "gates carry people"], "area ≈ 5 m"),
             ("Grand", "> 90 cm", 100, 770, ["floor only: rituals"], "the whole room")]
    for n, r, px, cx, d, a in items:
        f.circle((cx, 150), px, fill=CAT["ember"], fill_opacity=0.08, stroke=INK, width=1.8)
        draw_strokes(f, glyph("ember", px / 75), cx, 150, 75, glow=False, width=1.6)
        caption(f, cx, 272, f"{n} · {r}", size=13.5)
        for i, line in enumerate(d):
            sub(f, cx, 290 + i * 14, line)
        f.text(cx, 40, a, size=11.5, color=INK_SOFT, family=SANS)
    f.text(480, 18, "Size class = outer vessel radius, normalised to the player's calibrated reach. Labels: typical burst radius.",
           size=12, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
@fig("anchors")
def anchors():
    f = Fig(960, 300)
    col = CAT["ember"]
    # air
    x = 100
    f.circle((x - 55, 150), 12, fill="none", stroke=INK, width=1.5)
    f.text(x - 55, 185, "caster", size=10, color=INK_SOFT, family=SANS)
    f.poly([(x - 5, 95), (x + 5, 115), (x + 5, 195), (x - 5, 175), (x - 5, 95)], stroke=INK_SOFT, width=1.2, closed=True)
    f.circle((x, 145), 18, fill="none", stroke=col, width=2)
    f.arrow((x + 8, 145), (x + 85, 145), color=col, width=2.2)
    caption(f, x + 10, 240, "Air")
    sub(f, x + 10, 257, "launches through the window")
    # wall
    x = 290
    f.rect(x - 60, 80, 22, 130, fill=PAPER_DARK, stroke=INK_SOFT, rx=0)
    f.poly([(x - 38, 125), (x - 38, 165)], stroke=col, width=4)
    f.arrow((x - 34, 145), (x + 50, 145), color=col, width=2.2)
    caption(f, x - 10, 240, "Wall")
    sub(f, x - 10, 257, "fires along the wall's facing")
    # floor
    x = 470
    f.poly([(x - 80, 200), (x + 70, 200)], stroke=INK_SOFT, width=3)
    f.poly([(x - 25, 197), (x + 15, 197)], stroke=col, width=5)
    for dx in (-18, -5, 8):
        f.arrow((x + dx, 190), (x + dx, 110), color=col, width=1.8, head=6)
    caption(f, x - 5, 240, "Floor")
    sub(f, x - 5, 257, "erupts upward")
    # object
    x = 650
    f.poly([(x - 70, 190), (x + 30, 100)], stroke=INK, width=5)
    f.poly([(x - 80, 178), (x - 58, 200)], stroke=INK, width=5)
    f.circle((x - 12, 147), 9, fill="none", stroke=col, width=2)
    for k in range(4):
        f.poly([(x - 40 + k * 18, 160 - k * 16), (x - 30 + k * 18, 140 - k * 16)], stroke=col, width=3, opacity=0.5)
    caption(f, x - 20, 240, "Object")
    sub(f, x - 20, 257, "enchants it; moves with it")
    # book
    x = 840
    f.poly([(x - 60, 120), (x, 135), (x + 60, 120), (x + 60, 190), (x, 205), (x - 60, 190), (x - 60, 120)],
           stroke=INK, width=1.5, closed=True, fill=PAPER_DARK)
    f.poly([(x, 135), (x, 205)], stroke=INK, width=1.2)
    f.circle((x + 30, 165), 14, fill="none", stroke=col, width=1.8)
    f.arrow((x + 40, 120), (x + 85, 80), color=col, width=2, curve=(-8, -10))
    f.text(x + 60, 75, "tear & flick", size=10.5, color=INK_SOFT, family=SANS, anchor="end")
    caption(f, x, 240, "Spellbook page")
    sub(f, x, 257, "drawn at rest, quality locked")
    return f


# ---------------------------------------------------------------------------
@fig("gate")
def gate():
    f = Fig(960, 420)
    gate_s = Spec(vessel="seat", cores=[("span",)], sill=[[("key", "moth")]])
    door_s = Spec(cores=[("span",)], direction="ccw", sill=[[("key", "moth")]], show_dir=True)
    draw_sigil(f, gate_s, 150, 120, 50)
    draw_sigil(f, door_s, 420, 120, 50)
    caption(f, 150, 232, "Gate (destination)")
    sub(f, 150, 250, "Seat + Span, Outflow: 'arrive here'")
    caption(f, 420, 232, "Door (activation)")
    sub(f, 420, 250, "Ring + Span, Inflow: 'take me'")
    f.arrow((380, 40), (200, 40), curve=(0, -30), color=CAT["span"], dash="5,4", width=1.8)
    f.text(285, 20, "same key → linked", size=11.5, italic=True, color=INK_SOFT)
    # key match panel
    x0 = 610
    f.rect(x0, 20, 330, 250, fill=PAPER_DARK, stroke=RULE, rx=8, opacity=0.7)
    caption(f, x0 + 165, 44, "Key match decides the arrival")
    for i, (kname, label, d) in enumerate([("moth", "match 0.96", "on target"), ("moth_bad", "match 0.71", "≈1.4 m off, tilted")]):
        y = 110 + i * 92
        draw_strokes(f, doodle("moth", (0, 0), 1.0), x0 + 50, y, 26, glow=False, width=1.6)
        draw_strokes(f, doodle(kname, (0, 0), 1.0), x0 + 120, y, 26, glow=False, width=1.6,
                     ink=CAT["span"] if i else INK)
        draw_strokes(f, doodle("moth", (0, 0), 1.0), x0 + 120, y, 26, glow=False, width=0.8, ink=CAT["rime"])
        f.text(x0 + 165, y - 4, label, size=12.5, weight="bold", anchor="start")
        f.text(x0 + 165, y + 14, d, size=11.5, italic=True, color=INK_SOFT, anchor="start")
    f.text(x0 + 165, 262, "blue = the Gate's key over the Door's key", size=10.5, color=INK_SOFT, family=SANS)
    # arrival offset diagram
    y = 345
    f.poly([(60, y + 40), (900, y + 40)], stroke=INK_SOFT, width=1)
    f.rect(140, y - 30, 70, 70, fill=CAT["span"], stroke="none", opacity=0.15, rx=4)
    f.text(175, y + 60, "gate", size=11, family=SANS, color=INK_SOFT)
    for i, (dx, lab) in enumerate([(0, "match ≥ 0.92: exact"), (110, "0.65–0.92: offset along the mismatch"),
                                   (330, "< 0.65: link fails, ink smokes")]):
        cx = 175 + dx
        if i < 2:
            f.circle((cx, y + 5), 10, fill=INK if i == 0 else "none", stroke=INK, width=1.6)
        else:
            f.text(cx + 60, y + 10, "✕", size=22, color=CAT["ember"])
        f.text(cx + (60 if i == 2 else 0) + (0 if i == 0 else 0), y - 42 + (i == 1) * -0, lab, size=11.5,
               color=INK, family=SANS, anchor="start" if i else "middle")
    return f


# ---------------------------------------------------------------------------
@fig("conduit")
def conduit():
    f = Fig(960, 320)
    a = Spec(cores=[("ember",)], rim=[("barb", 90)])
    b = Spec(cores=[("ember",)], sill=[[("eye",)]])
    draw_sigil(f, a, 140, 130, 50)
    draw_sigil(f, b, 420, 130, 50)
    # conduit line from a's left/aft rim to b
    pts = [(140 + 50 * 0.7, 130 + 50 * 0.72), (280, 205), (420 - 50 * 0.72, 130 + 50 * 0.72)]
    f.poly(pts, stroke=INK, width=2.4)
    f.poly(pts, stroke=CAT["ember"], width=7, opacity=0.25)
    for t in (0.35, 0.7):
        p = np.array(pts[0]) * (1 - t) + np.array(pts[-1]) * t
    f.arrow((240, 200), (262, 204), head=7)
    f.arrow((300, 202), (322, 197), head=7)
    caption(f, 280, 245, "Conduit: drawn from A to B")
    sub(f, 280, 263, "A's carrier ferries B's imprint")
    caption(f, 140, 40, "A: projectile")
    caption(f, 420, 40, "B: proximity burst")
    # result
    x = 720
    f.rect(x - 170, 40, 340, 240, fill=PAPER_DARK, stroke=RULE, rx=8, opacity=0.7)
    f.circle((x - 120, 240), 7, fill=INK)
    f.arrow((x - 112, 232), (x + 70, 110), color=CAT["ember"], width=2.2, curve=(-10, -40))
    f.poly([(x + 60, 90), (x + 140, 90)], stroke=INK_SOFT, width=4)
    f.circle((x + 85, 92), 12, fill="none", stroke=CAT["ember"], width=2)
    f.circle((x + 85, 92), 45, fill=CAT["ember"], fill_opacity=0.08, dash="4,3", stroke=CAT["ember"], width=1)
    f.text(x + 30, 158, "lands → becomes a", size=11.5, italic=True, color=INK_SOFT)
    f.text(x + 30, 174, "proximity trap there", size=11.5, italic=True, color=INK_SOFT)
    caption(f, x, 300, "Result: a mine you can throw")
    return f


# ---------------------------------------------------------------------------
@fig("ritual")
def ritual():
    f = Fig(960, 760)
    cx, cy, R = 480, 330, 230
    # grand circle (double)
    for r in (R, R + 14):
        f.poly([(cx + r * math.sin(math.radians(a)), cy - r * math.cos(math.radians(a))) for a in np.linspace(0, 360, 300)],
               stroke=INK, width=2.4)
    f.poly([(cx + R * math.sin(math.radians(a)), cy - R * math.cos(math.radians(a))) for a in np.linspace(0, 360, 300)],
           stroke=CAT["span"], width=10, opacity=0.15)
    # conduits inner square connecting stations
    st_angles = [0, 90, 180, 270]
    sp = [np.array([cx + (R - 95) * math.sin(math.radians(a)), cy - (R - 95) * math.cos(math.radians(a))]) for a in st_angles]
    stations = [
        (Spec(cores=[("ember",)], direction="ccw", show_dir=True), "Ember · Inflow", "draws heat in"),
        (Spec(cores=[("force",)], vessel="seat"), "Force · Seat", "holds the work"),
        (Spec(cores=[("rime",)], show_dir=True), "Rime · Outflow", "releases moisture"),
        (Spec(cores=[("force",)], vessel="seat"), "Force · Seat", "holds the work"),
    ]
    for p, (s, n, d), a in zip(sp, stations, st_angles):
        draw_sigil(f, s, p[0], p[1], 34)
        lab = np.array([cx + (R + 60) * math.sin(math.radians(a)), cy - (R + 60) * math.cos(math.radians(a))])
        f.text(lab[0], lab[1] + (0 if a in (90, 270) else (8 if a == 180 else -6)), n, size=13, weight="bold",
               anchor="start" if a == 90 else ("end" if a == 270 else "middle"))
        f.text(lab[0], lab[1] + 16 + (8 if a == 180 else (-6 if a == 0 else 0)), d, size=11.5, italic=True,
               color=INK_SOFT, anchor="start" if a == 90 else ("end" if a == 270 else "middle"))
    # conduit arcs from ember station to rime station via both force stations
    for i in range(4):
        a0, a1 = st_angles[i] + 18, st_angles[i] + 72
        pts = [(cx + (R - 95) * math.sin(math.radians(a)), cy - (R - 95) * math.cos(math.radians(a))) for a in np.linspace(a0, a1, 30)]
        f.poly(pts, stroke=INK, width=1.8)
        m = pts[15]
        d = np.array(pts[16]) - np.array(pts[14])
        if i in (2, 3):
            d = -d
            pts = pts[::-1]
        f.arrow(pts[12], pts[17], head=8, width=1.6)
    # centre glyph pair: ember -> rime
    draw_strokes(f, glyph("ember", 0.9, (-0.32, 0)) + glyph("rime", 0.9, (0.32, 0)), cx, cy, 80)
    f.arrow((cx - 6, cy + 0), (cx + 6, cy), head=7, color=INK_SOFT)
    # station marks on circle (ticks)
    for a in range(0, 360, 30):
        p0 = (cx + (R - 6) * math.sin(math.radians(a)), cy - (R - 6) * math.cos(math.radians(a)))
        p1 = (cx + (R + 20) * math.sin(math.radians(a)), cy - (R + 20) * math.cos(math.radians(a)))
        f.poly([p0, p1], stroke=INK, width=1.4)
    caption(f, cx, 690, "Grand Circle: Transmutation — Heat into Moisture", size=15)
    sub(f, cx, 712, "conduits flow from the Ember station, round both Seats, into the Rime station. "
                    "Room heat → room moisture at 60%.")
    sub(f, cx, 730, "Rituals take 20–60 s to draw and charge. Every station is measured; the weakest one sets the rate.")
    return f


# ---------------------------------------------------------------------------
@fig("counter")
def counter():
    f = Fig(960, 330)
    s = Spec(cores=[("ember",)], rim=[("barb", 60)])
    # mirror
    draw_sigil(f, s, 90, 120, 42)
    draw_sigil(f, s, 230, 120, 42, flaw=Flaw(mirror=True))
    f.text(160, 126, "⇄", size=24, color=INK_SOFT)
    caption(f, 160, 225, "Mirror sigil")
    sub(f, 160, 243, "a mirrored copy cancels the original")
    sub(f, 160, 259, "power-for-power where they meet")
    # void slash
    x = 480
    extra = [S([(-1.4, -1.25), (1.4, 1.25)], color="#555", role="unknown", weight=1.2)]
    draw_sigil(f, Spec(cores=[("ember",)], sill=[[("eye",)]], extra=extra), x, 110, 46)
    caption(f, x, 225, "Void stroke")
    sub(f, x, 243, "one line through the heart of a surface")
    sub(f, x, 259, "sigil, rim to rim, disarms it (touch only)")
    # scuffed
    x = 790
    spec = Spec(cores=[("ember",)], sill=[[("eye", "blind")]], gap=(110, 35))
    draw_sigil(f, spec, x, 110, 46, flaw=Flaw(tremor=0.01, seed=9))
    f.wedge((x, 110), 30, 100, 80, 140, "#8a7a66", 0.18)
    caption(f, x, 225, "Scuffed trap")
    sub(f, x, 243, "a boot dragged across: the ring gapes,")
    sub(f, x, 259, "the eye goes blind on that side. Re-read live.")
    f.text(480, 310, "Damage changes the drawing, and the engine simply re-measures it. Nothing is special-cased.",
           size=12.5, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
UNKNOWN = {
    "spiky": [[(0, 0), (0.08, 0.12), (0.12, 0.0), (0.2, 0.14), (0.24, 0.0), (0.32, 0.13), (0.36, 0)]],
    "loop": [[(0.18 + 0.12 * math.cos(t), 0.0 + 0.1 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 30)]],
    "spiral": [[(0.18 + 0.15 * (t / 12) * math.cos(t), 0.15 * (t / 12) * math.sin(t)) for t in np.linspace(0, 12, 60)]],
    "radiate": [[(0.15, 0), (0.15 + 0.16 * math.cos(a), 0.16 * math.sin(a))] for a in np.linspace(-1.2, 1.2, 5)],
    "zigzag": [[(0, 0.08), (0.08, -0.08), (0.16, 0.08), (0.24, -0.08), (0.32, 0.08)]],
    "open": [[(0.3 * math.cos(t) * 0.5 + 0.12, 0.15 * math.sin(t)) for t in np.linspace(0.6, 5.6, 30)]],
}


@fig("unknown")
def unknown():
    f = Fig(960, 290)
    rows = [("spiky", "Sharp, angular", "→ +pierce, faster"), ("loop", "Round, closed", "→ +stability, linger"),
            ("spiral", "Spiral", "→ vortex pull, delay"), ("radiate", "Radiating", "→ wider area"),
            ("zigzag", "Zigzag", "→ erratic bounce, crackle"), ("open", "Open curve", "→ leaks outward")]
    for i, (k, n, d) in enumerate(rows):
        x = 85 + i * 158
        extra = [S([np.array(p) + np.array([1.08, -0.1]) for p in st], color=CAT["ember"], role="unknown") for st in UNKNOWN[k]]
        sp = Spec(cores=[("ember",)], rim=[("barb", 0)], extra=extra)
        draw_sigil(f, sp, x - 12, 120, 40)
        caption(f, x, 215, n, size=13.5)
        sub(f, x, 233, d)
    f.text(480, 270, "Unrecognised marks are described by shape and get traits at half strength, so the real vocabulary stays worth learning.",
           size=12, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
@fig("rhythm")
def rhythm():
    """Simulated: four room pools through a 90 s encounter in the Old Forge."""
    f = Fig(960, 440)
    base = {"Heat": 400, "Moisture": 120, "Surge": 250, "Light": 180}
    rec = {"Heat": 0.020, "Moisture": 0.010, "Surge": 0.015, "Light": 0.03}
    colors = {"Heat": CAT["ember"], "Moisture": CAT["rime"], "Surge": CAT["force"], "Light": CAT["lumen"]}
    casts = {  # t: (pool, motes)
        3: ("Heat", 70), 5: ("Heat", 70), 7: ("Heat", 75), 9: ("Heat", 70), 11: ("Heat", 75), 13: ("Heat", 70),
        22: ("Surge", 45), 25: ("Surge", 45), 28: ("Surge", 60), 33: ("Moisture", 40), 36: ("Moisture", 40),
        40: ("Heat", 60), 44: ("Surge", 45), 47: ("Surge", 45), 52: ("Light", 50), 55: ("Heat", 55),
        58: ("Heat", 60), 62: ("Surge", 50), 66: ("Moisture", 35), 70: ("Heat", 70), 74: ("Heat", 50),
        78: ("Surge", 40), 82: ("Heat", 60), 86: ("Light", 40),
    }
    residue = {30: ("Heat", 90), 64: ("Heat", 70)}
    lvl = dict(base)
    series = {k: [] for k in base}
    for t in np.arange(0, 90.01, 0.5):
        for k in base:
            lvl[k] = min(base[k], lvl[k] + rec[k] * base[k] * 0.5)
        if t in casts:
            k, m = casts[t]
            lvl[k] = max(0, lvl[k] - m)
        if t in residue:
            k, m = residue[t]
            lvl[k] = min(base[k] * 1.1, lvl[k] + m)
        for k in base:
            series[k].append((t, lvl[k] / base[k]))
    X, Y = axes(f, 70, 40, 800, 280, (0, 90), (0, 1.1), "seconds into the encounter",
                "pool level (fraction of the room's baseline)", [0, 15, 30, 45, 60, 75, 90], [0, 0.25, 0.5, 0.75, 1.0])
    f.rect(X(0), Y(0.15), X(90) - X(0), Y(0) - Y(0.15), fill=CAT["ember"], stroke="none", opacity=0.07, rx=0)
    f.text(X(1), Y(0.03), "below 15%: casts of that school sputter", size=10.5, anchor="start", color=INK_SOFT, family=SANS)
    ends = []
    for k, pts in series.items():
        f.poly([(X(t), Y(v)) for t, v in pts], stroke=colors[k], width=2)
        ends.append([Y(pts[-1][1]), k])
    ends.sort()
    for i in range(1, len(ends)):
        ends[i][0] = max(ends[i][0], ends[i - 1][0] + 15)
    for yv, k in ends:
        f.text(X(90) + 8, yv + 4, k, size=12, anchor="start", color=INK, family=SANS, weight="bold")
    for t, (k, m) in residue.items():
        f.arrow((X(t), Y(1.07)), (X(t), Y(0.92)), head=5, color=INK_SOFT, width=1)
        f.text(X(t), Y(1.09), "strike residue", size=10, color=INK_SOFT, family=SANS)
    lx = 120
    f.text(lx - 50, 392, "Old Forge (simulated):", size=11.5, weight="bold", anchor="start", family=SANS)
    for i, k in enumerate(base):
        x = lx + 110 + i * 150
        f.poly([(x, 388), (x + 18, 388)], stroke=colors[k], width=3)
        f.text(x + 24, 392, f"{k} · {base[k]} motes", size=11.5, anchor="start", family=SANS)
    f.text(480, 425, "Simulated encounter, not playtest data: opening on fire drains Heat; the caster rotates to Force "
                     "and Frost, strikes residue, returns to fire.", size=11.5, italic=True, color=INK_SOFT)
    return f


# ---------------------------------------------------------------------------
# worked examples
# ---------------------------------------------------------------------------
EXAMPLES = {
    "ex_dart": Spec(cores=[("ember",)], rim=[("barb", 0)]),
    "ex_fan": Spec(cores=[("rime", 0.85, (-0.2, 0.04)), ("force", 0.62, (0.22, -0.06))],
                   rim=[("barb", 0), ("spoke", -28), ("spoke", 28)]),
    "ex_mine": Spec(cores=[("ember",)], sill=[[("eye",), ("tick",), ("tick",)]]),
    "ex_ward": Spec(vessel="seat", tiers=2, cores=[("force",)], rim=[("bar", 90), ("bar", 270)]),
    "ex_siphon": Spec(cores=[("bloom",)], direction="ccw", show_dir=True, rim=[("lance", 0, {"length": 0.8}), ("hook", 180)]),
    "ex_blade": Spec(vessel="seat", cores=[("ember", 0.85, (-0.2, 0.04)), ("lumen", 0.62, (0.22, -0.04))],
                     rim=[("thorn", 0)]),
    "ex_storm": Spec(cores=[("rime", 0.7, (-0.27, 0.04)), ("gale", 0.62, (0.27, -0.04))], gap=(0, 110),
                     rim=[("coil", 180)]),
    "ex_echo": Spec(tiers=2, cores=[("lumen",)], rim=[("barb", 0), ("bead", 150), ("bead", 180), ("bead", 210)],
                    sill=[[("sign",)]]),
}


def make_example(name):
    def fn():
        f = Fig(420, 380)
        s = EXAMPLES[name]
        sc = 82 if s.tiers == 1 else 70
        draw_sigil(f, s, 210, 185 - (25 if s.sill else 0) + (10 if any(m[0] == "lance" for m in s.rim) else 0), sc)
        return f
    return fn


for _n in EXAMPLES:
    FIGS[_n] = make_example(_n)


# ---------------------------------------------------------------------------
# summoning
# ---------------------------------------------------------------------------
@fig("summon_effigy")
def summon_effigy():
    f = Fig(960, 330)
    # the mark itself, large
    x, y, sc = 110, 355, 150
    T = to_screen_fn(x, y, sc)
    f.poly([T(p) for p in arc(1.0, -14, 14, 1)], stroke=INK_SOFT, width=2.2, opacity=0.6)
    st = rim_mark("effigy", 0, 1.04, color=CAT["span"])
    draw_strokes(f, st, x, y, sc, width=2.8)
    stroke_order_marks(f, st, x, y, sc, CAT["span"])
    caption(f, x, 290, "The Effigy", size=15)
    sub(f, x, 308, "stem · arms · head loop")
    items = [
        (Spec(cores=[("ember",)], rim=[("effigy", 0)]), "Ring + Effigy", "brief summon: one job, ~8 s"),
        (Spec(vessel="seat", cores=[("force",)], rim=[("effigy", 0)]), "Seat + Effigy", "servant: stays while upkept"),
        (Spec(vessel="seat", cores=[("bloom",)], rim=[("effigy", 0)], sill=[[("eye",)]]), "+ Sill", "dormant guardian"),
        (Spec(cores=[("bloom",)], rim=[("effigy", 0)], direction="ccw", show_dir=True), "Inflow + Effigy", "binding: tame a creature"),
    ]
    for i, (s, n, d) in enumerate(items):
        cx = 300 + i * 180
        draw_sigil(f, s, cx, 175 if not s.sill else 150, 46)
        caption(f, cx, 290, n, size=14)
        sub(f, cx, 308, d)
    return f


@fig("summon_bodies")
def summon_bodies():
    f = Fig(960, 300)
    rows = [("ember", "Hearth hound", "fast, burns what it bites"),
            ("rime", "Rime wraith", "slows, freezes footing"),
            ("force", "Stone golem", "slow, heavy, shoves"),
            ("gale", "Wind wisp", "flies, carries, scatters"),
            ("lumen", "Will-o'-wisp", "lights, reveals, blinds"),
            ("bloom", "Thorn beast", "binds, heals its master"),
            ("span", "Blink imp", "teleports, steals, fetches")]
    for i, (k, n, d) in enumerate(rows):
        x = 70 + i * 137
        draw_sigil(f, Spec(vessel="seat", cores=[(k,)], rim=[("effigy", 0)]), x, 140, 38)
        caption(f, x, 235, n, size=14)
        f.lines(x, 254, wrap(d, 20), size=11.5, color=INK_SOFT, italic=True)
    f.text(480, 292, "The core is what the creature is made of. Compounds work too: Steam makes a scalding cloud-thing, Thornroot a rooted warden.",
           size=12, italic=True, color=INK_SOFT)
    return f


@fig("summon_rim")
def summon_rim():
    f = Fig(960, 520)
    cx, cy, sc = 330, 250, 100
    spec = Spec(vessel="seat", cores=[("ember",)],
                rim=[("effigy", 0), ("hook", -30), ("hook", 30), ("bar", 90), ("bar", 270), ("spoke", 160), ("spoke", 200),
                     ("bead", 120), ("bead", 240)])
    for a0, a1, c, op in [(-45, 45, CAT["ember"], 0.08), (135, 225, CAT["force"], 0.08),
                          (45, 135, CAT["gale"], 0.07), (225, 315, CAT["gale"], 0.07)]:
        f.wedge((cx, cy), 1.05 * sc, 2.0 * sc, a0, a1, c, op)
    draw_sigil(f, spec, cx, cy, sc)
    T = to_screen_fn(cx, cy, sc)
    L = 640
    f.callout(T(clock(0, 1.45)), (L, 60), "Effigy (fore)", sub="the carrier is a creature")
    f.callout(T(clock(30, 1.3)), (L, 130), "Fore: how it hunts", sub="2 Hooks: chases hard (180°/s turns)")
    f.callout(T(clock(90, 1.15)), (L, 200), "Flank: its body", sub="Bars: broad and sturdy, slower")
    f.callout(T(clock(120, 1.25)), (L, 270), "Beads (anywhere): swarm", sub="each bead adds a body; power is shared")
    f.callout(T(clock(160, 1.2)), (L, 340), "Aft: when it dies", sub="2 Spokes: bursts into 3 fragments")
    f.callout(T(clock(270, 1.15)), (150, 420), "Flank Bar", sub="both flanks: even body")
    caption(f, cx, 490, "Seat + Ember + Effigy: three broad, hunting fire-hounds that burst when killed", size=13.5)
    return f


@fig("summon_control")
def summon_control():
    f = Fig(960, 300)
    items = [(0, 1.0, "Sealed", "obeys every command"), (25, 0.69, "Leaky", "wilful: ignores some commands"),
             (50, 0.38, "Gaping", "hunts on its own"), (85, 0.0, "Unleashed", "feral: attacks the nearest thing")]
    for i, (g, o, n, d) in enumerate(items):
        x = 120 + i * 240
        draw_sigil(f, Spec(vessel="seat", cores=[("ember",)], rim=[("effigy", 0)], gap=(180, g) if g else None),
                   x, 110, 44)
        f.rect(x - 70, 196, 140, 10, fill=PAPER_DARK, stroke=RULE, width=0.8, rx=3)
        if o > 0:
            f.rect(x - 70, 196, 140 * o, 10, fill=CAT["span"], stroke="none", rx=3)
        f.text(x, 222, f"obedience {o:.0%}", size=11.5, family=SANS, color=INK)
        caption(f, x, 250, f"{n} · gap {g}°", size=14)
        sub(f, x, 268, d)
    f.text(480, 293, "For summons, a gap leaks control rather than energy: obedience = 1 − 1.5 × L, where L = gap ÷ 120°.",
           size=12, italic=True, color=INK_SOFT)
    return f


SUMMON_EX = {
    "ex_hound": Spec(vessel="seat", cores=[("ember",)], rim=[("effigy", 0), ("hook", 30), ("spoke", 165), ("spoke", 195)]),
    "ex_warden": Spec(vessel="seat", cores=[("force", 0.62, (-0.24, -0.04)), ("bloom", 0.7, (0.24, 0.0))],
                      rim=[("effigy", 0), ("bar", 90), ("bar", 270), ("thorn", 330)], sill=[[("eye",)]]),
    "ex_wisps": Spec(cores=[("lumen",)], rim=[("effigy", 0), ("bead", 150), ("bead", 180), ("bead", 210), ("coil", 90)]),
    "ex_bind": Spec(cores=[("bloom",)], direction="ccw", show_dir=True, rim=[("effigy", 0), ("hook", 35)]),
}
for _n in SUMMON_EX:
    EXAMPLES[_n] = SUMMON_EX[_n]
    FIGS[_n] = make_example(_n)


if __name__ == "__main__":
    only = sys.argv[1:]
    for name, fn in FIGS.items():
        if only and name not in only:
            continue
        svg = fn().svg()
        with open(os.path.join(OUT, f"{name}.svg"), "w") as fh:
            fh.write(svg)
        print("wrote", name)
