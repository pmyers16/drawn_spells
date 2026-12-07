"""
sigil_render.py — a tiny SVG renderer for Inkbinder sigils.

Every figure in docs/SIGIL_SYSTEM.md is produced from a *sigil spec* by this
module, so the drawings and the rules stay in sync. A spec describes what was
drawn (vessel, cores, rim marks, sill triggers); optional *flaws* describe how
it was drawn (affine distortion, gaps, tremor, overshoot), exactly the way the
measuring stage of the engine decomposes a real drawing.

Conventions
-----------
* Sigil-local units: the innermost vessel ring has radius 1. y points UP.
* Clock angles: 0 deg = fore (12 o'clock), increasing clockwise, in degrees.
* Figures are plain SVG strings with no external dependencies.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np

INK = "#2a2119"
INK_SOFT = "#6b5d4f"
PAPER = "#f6eedb"
PAPER_DARK = "#ebdfc3"
RULE = "#c9b48a"
SERIF = "Georgia, 'Iowan Old Style', 'Palatino Linotype', serif"
SANS = "'Helvetica Neue', Arial, sans-serif"

# Category colours (ink glow). Keep in sync with the doc's category table.
CAT = {
    "ember": "#d4532a",
    "rime": "#2f9fd6",
    "force": "#4d5fb8",
    "gale": "#3fa592",
    "lumen": "#d9a514",
    "bloom": "#4f9a34",
    "span": "#9a4fcb",
    "none": "#8a7a66",
}
CAT_NAME = {
    "ember": "Ember", "rime": "Rime", "force": "Force", "gale": "Gale",
    "lumen": "Lumen", "bloom": "Bloom", "span": "Span",
}


# ----------------------------------------------------------------------------
# basic geometry helpers
# ----------------------------------------------------------------------------
def clock(theta_deg: float, r: float = 1.0) -> np.ndarray:
    """Point at clock angle theta (0 = up, clockwise) and radius r."""
    t = math.radians(theta_deg)
    return np.array([r * math.sin(t), r * math.cos(t)])


def radial(theta_deg):
    return clock(theta_deg, 1.0)


def tangent_cw(theta_deg):
    """Unit tangent pointing in the clockwise direction at clock angle theta."""
    t = math.radians(theta_deg)
    return np.array([math.cos(t), -math.sin(t)])


def arc(r, a0, a1, step=2.0, center=(0.0, 0.0)):
    """Points along a circle from clock angle a0 to a1 (a1 > a0 => clockwise)."""
    n = max(2, int(abs(a1 - a0) / step) + 1)
    c = np.array(center)
    return [c + clock(a, r) for a in np.linspace(a0, a1, n)]


def square_pt(theta, h):
    v = radial(theta)
    return v / max(abs(v[0]), abs(v[1])) * h


def square_arc(h, a0, a1, step=1.0):
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [square_pt(a, h) for a in np.linspace(a0, a1, n)]


def circle_pts(c, r, n=48):
    c = np.array(c)
    return [c + np.array([r * math.cos(t), r * math.sin(t)]) for t in np.linspace(0, 2 * math.pi, n)]


# ----------------------------------------------------------------------------
# strokes
# ----------------------------------------------------------------------------
@dataclass
class Stroke:
    pts: list            # list of np.array 2D (sigil-local units)
    kind: str = "line"   # line | dot
    r: float = 0.0       # dot radius
    color: str | None = None  # glow colour (category)
    weight: float = 1.0  # relative line weight
    role: str = ""       # vessel|core|rim|sill|key|unknown|aux
    ink: str | None = None    # override ink colour


def S(pts, **kw):
    return Stroke([np.array(p, dtype=float) for p in pts], **kw)


def Dot(c, r, **kw):
    return Stroke([np.array(c, dtype=float)], kind="dot", r=r, **kw)


# ----------------------------------------------------------------------------
# core glyphs (unit glyph radius ~0.32)
# ----------------------------------------------------------------------------
def glyph(cat: str, scale=1.0, offset=(0, 0), rot=0.0, mirror=False):
    """Return strokes for a core glyph. Stroke order is the canonical order."""
    s = 1.0
    strokes = []
    if cat == "ember":  # crown of three flames: one stroke, 5 sharp corners
        strokes.append([(-0.32, -0.2), (-0.21, 0.17), (-0.1, -0.06), (0.0, 0.32),
                        (0.1, -0.06), (0.21, 0.17), (0.32, -0.2)])
    elif cat == "rime":  # six-armed star: three strokes through one crossing
        for a in (0, 60, 120):
            p = clock(a, 0.32)
            strokes.append([tuple(p), tuple(-p)])
    elif cat == "force":  # closed triangle (one loop, three corners), apex fore
        pts = [tuple(clock(a, 0.32)) for a in (0, 120, 240, 360)]
        strokes.append(pts)
    elif cat == "gale":  # two parallel waves
        for y0 in (0.1, -0.1):
            xs = np.linspace(-0.32, 0.32, 40)
            strokes.append([(x, y0 + 0.07 * math.sin(2 * math.pi * (x + 0.32) / 0.32)) for x in xs])
    elif cat == "lumen":  # sun: loop + centre point
        strokes.append([tuple(p) for p in arc(0.22, 0, 360, 6)])
        strokes.append(("dot", (0, 0), 0.045))
    elif cat == "bloom":  # sprout: stem + cup (a T-junction, no crossing)
        strokes.append([(0, -0.33), (0, 0.33)])
        xs = np.linspace(-0.22, 0.22, 30)
        strokes.append([(x, -0.03 + 6.8 * x * x) for x in xs])
    elif cat == "span":  # two loops joined by a bridge
        strokes.append([tuple(p) for p in arc(0.1, 0, 360, 10, center=(-0.22, 0))])
        strokes.append([(-0.12, 0), (0.12, 0)])
        strokes.append([tuple(p) for p in arc(0.1, 0, 360, 10, center=(0.22, 0))])
    else:
        raise ValueError(cat)

    R = np.array([[math.cos(math.radians(-rot)), -math.sin(math.radians(-rot))],
                  [math.sin(math.radians(-rot)), math.cos(math.radians(-rot))]])
    M = np.diag([-1.0 if mirror else 1.0, 1.0])
    off = np.array(offset, dtype=float)
    out = []
    for st in strokes:
        if isinstance(st, tuple) and st[0] == "dot":
            c = R @ (M @ (np.array(st[1]) * scale * s)) + off
            out.append(Dot(c, st[2] * scale, color=CAT[cat], role="core"))
        else:
            pts = [R @ (M @ (np.array(p) * scale * s)) + off for p in st]
            out.append(Stroke(pts, color=CAT[cat], role="core", weight=1.05))
    return out


# ----------------------------------------------------------------------------
# rim marks (placed outside the outermost vessel at clock angle theta)
# ----------------------------------------------------------------------------
def rim_mark(kind, theta, r0, color=None, length=1.0, bend=0.0):
    u = radial(theta)
    t = tangent_cw(theta)
    b = lambda d: r0 + d
    P = lambda d, w=0.0: u * b(d) + t * w
    out = []
    if kind == "barb":  # arrow: stem + chevron head
        tip = P(0.42 * length, bend * 0.12)
        out.append(S([P(0.0), P(0.2 * length, bend * 0.03), tip], color=color, role="rim"))
        out.append(S([P(0.28 * length, 0.13 + bend * 0.05), tip, P(0.28 * length, -0.13 + bend * 0.05)], color=color, role="rim"))
    elif kind == "lance":  # long free line
        out.append(S([P(0.0), P(0.5 * length, bend * 0.1), P(1.0 * length, bend * 0.35)], color=color, role="rim"))
    elif kind == "spoke":
        out.append(S([P(0.0), P(0.2 * length)], color=color, role="rim"))
    elif kind == "bead":
        out.append(Dot(P(0.13), 0.042, color=color, role="rim"))
    elif kind == "hook":
        pts = [P(0.0), P(0.16)]
        c = P(0.16, 0.08)
        for ph in np.linspace(0, 1.5 * math.pi, 24):
            pts.append(c + 0.08 * (-t * math.cos(ph) + u * math.sin(ph)))
        out.append(S(pts, color=color, role="rim"))
    elif kind == "thorn":
        out.append(S([P(0.0), P(0.26)], color=color, role="rim"))
        out.append(S([P(0.26, -0.09), P(0.26, 0.09)], color=color, role="rim"))
    elif kind == "coil":
        c = P(0.2)
        pts = [P(0.0)]
        for k, a in enumerate(np.linspace(0, 2.4 * 360, 60)):
            rr = 0.11 * (1 - k / 60)
            ar = math.radians(a)
            pts.append(c - u * rr * math.cos(ar) + t * rr * math.sin(ar))
        out.append(S(pts, color=color, role="rim"))
    elif kind == "bolt":
        out.append(S([P(0.0), P(0.1, 0.07), P(0.17, -0.07), P(0.27, 0.06), P(0.34, 0.0)], color=color, role="rim"))
    elif kind == "bar":
        out.append(S([P(0.12, -0.14), P(0.12, 0.14)], color=color, role="rim"))
    elif kind == "effigy":  # a little figure: stem, arms, head loop
        out.append(S([P(0.0), P(0.3)], color=color, role="rim"))
        out.append(S([P(0.18, -0.12), P(0.22, 0.0), P(0.18, 0.12)], color=color, role="rim"))
        c = P(0.39)
        out.append(S([c + u * 0.09 * math.cos(a) + t * 0.09 * math.sin(a) for a in np.linspace(math.pi, 3 * math.pi, 28)],
                     color=color, role="rim"))
    else:
        raise ValueError(kind)
    return out


RIM_EXTENT = {"barb": 0.42, "lance": 1.0, "spoke": 0.2, "bead": 0.17, "hook": 0.32,
              "thorn": 0.26, "coil": 0.31, "bolt": 0.34, "bar": 0.12, "effigy": 0.48}


# ----------------------------------------------------------------------------
# key doodles (player-invented marks used in cartouches and as signatures)
# ----------------------------------------------------------------------------
KEYS = {
    "moth": [[(-0.8, 0.6), (0, -0.2), (0.8, 0.6)], [(0, -0.2), (0, -0.9)], [(-0.5, -0.5), (0.5, -0.5)]],
    "moth_bad": [[(-0.8, 0.3), (0.1, -0.2), (0.7, 0.75)], [(0.1, -0.2), (0.25, -0.9)], [(-0.4, -0.65), (0.55, -0.4)]],
    "wave": [[(-0.85, 0), (-0.45, 0.6), (0, 0), (0.45, -0.6), (0.85, 0)], [(-0.2, -0.75), (0.2, -0.75)]],
    "sig": [[(-0.9, -0.3), (-0.5, 0.5), (-0.2, -0.5), (0.1, 0.4), (0.3, 0.0), (0.9, 0.1)], [(0.3, 0.0), (0.4, -0.6)]],
}


def doodle(name, center, size, color=None, role="key"):
    c = np.array(center)
    return [S([c + np.array(p) * size for p in st], color=color, role=role) for st in KEYS[name]]


# ----------------------------------------------------------------------------
# sill (trigger line) marks
# ----------------------------------------------------------------------------
SILL_W = {"tick": 0.05, "eye": 0.36, "press": 0.12, "key": 0.38, "sign": 0.34, "cond": 0.3, "blank": 0.1}


def sill_mark(kind, x, y, arg=None, color=None):
    """Mark sitting on the sill at local (x, y). Returns (strokes, top_y)."""
    out = []
    top = y + 0.15
    if kind == "tick":
        out.append(S([(x, y), (x, y + 0.16)], color=color, role="sill"))
        top = y + 0.16
    elif kind == "eye":
        w, h = 0.18, 0.11
        cy = y + 0.13
        up = [(x + w * math.cos(a), cy + h * math.sin(a)) for a in np.linspace(math.pi, 0, 18)]
        dn = [(x + w * math.cos(a), cy - h * math.sin(a) * 0.9) for a in np.linspace(math.pi, 0, 18)]
        if arg == "blind":  # gap in the upper lid on the right
            out.append(S(up[:10], color=color, role="sill"))
        else:
            out.append(S(up, color=color, role="sill"))
        out.append(S(dn, color=color, role="sill"))
        out.append(Dot((x, cy), 0.035, color=color, role="sill"))
        top = cy + h
    elif kind == "press":
        out.append(Dot((x, y + 0.08), 0.06, color=color, role="sill", weight=1.4))
        top = y + 0.14
    elif kind == "key":
        w, h = 0.19, 0.15
        cy = y + 0.17
        rect = [(x - w + 0.05, cy - h), (x + w - 0.05, cy - h), (x + w, cy - h + 0.05), (x + w, cy + h - 0.05),
                (x + w - 0.05, cy + h), (x - w + 0.05, cy + h), (x - w, cy + h - 0.05), (x - w, cy - h + 0.05),
                (x - w + 0.05, cy - h)]
        out.append(S(rect, color=color, role="sill"))
        out += doodle(arg or "moth", (x, cy), 0.11, color=color)
        top = cy + h
    elif kind == "sign":
        out += doodle("sig", (x, y + 0.16), 0.17, color=color, role="sill")
        top = y + 0.27
    elif kind == "cond":
        out += [Stroke(s.pts, kind=s.kind, r=s.r, color=s.color, role="sill") for s in glyph(arg, 0.42, (x, y + 0.15))]
        top = y + 0.3
    elif kind == "blank":
        pass
    return out, top


# ----------------------------------------------------------------------------
# the sigil itself
# ----------------------------------------------------------------------------
@dataclass
class Spec:
    vessel: str = "ring"            # ring | seat | none
    tiers: int = 1
    direction: str = "cw"           # cw (outflow) | ccw (inflow)
    gap: tuple | None = None        # (clock_center_deg, width_deg)
    cores: list = field(default_factory=list)   # [(cat, scale, (dx,dy))]
    rim: list = field(default_factory=list)     # [(kind, theta) or (kind, theta, {opts})]
    sill: list = field(default_factory=list)    # [[('tick',), ('eye',)], [('key','moth')]]  groups (AND within)
    extra: list = field(default_factory=list)   # extra Strokes (unknown marks etc.)
    show_dir: bool = False          # draw the direction arrow on the ring
    overshoot: float = 0.0          # degrees of overshoot past closure (tail)
    closure_at: float = 200.0       # clock angle where the ring stroke starts / ends


CORE_SCALE = 1.3
SILL_SCALE = 1.7


def outer_radius(spec: Spec):
    if spec.vessel == "none":
        return 0.7
    return 1.0 + 0.2 * (spec.tiers - 1)


def sigil_strokes(spec: Spec):
    out = []
    main = spec.cores[0][0] if spec.cores else "none"
    col = CAT[main]
    # vessel rings
    for k in range(spec.tiers if spec.vessel != "none" else 0):
        r = 1.0 + 0.2 * k
        g = spec.gap if (spec.gap and k == spec.tiers - 1) else None
        if spec.vessel == "ring":
            if g:
                a0 = g[0] + g[1] / 2
                pts = arc(r, a0, a0 + 360 - g[1], 2)
            else:
                pts = arc(r, spec.closure_at, spec.closure_at + 360 + (spec.overshoot if k == 0 else 0), 2)
        else:
            h = 0.9 * r
            if g:
                a0 = g[0] + g[1] / 2
                pts = square_arc(h, a0, a0 + 360 - g[1])
            else:
                pts = square_arc(h, 45, 405 + (spec.overshoot if k == 0 else 0))
        if spec.direction == "ccw":
            pts = pts[::-1]
        out.append(S(pts, color=col, role="vessel", weight=1.15))
        if k == 0 and spec.overshoot:
            # overshoot tail continues tangentially off the ring
            end = pts[-1]
            d = pts[-1] - pts[-2]
            d = d / np.linalg.norm(d)
            out.append(S([end, end + d * 0.06 * spec.overshoot / 10], color=col, role="vessel"))
    # direction arrow
    if spec.show_dir and spec.vessel != "none":
        r = outer_radius(spec)
        a = 135.0
        p = clock(a, r) if spec.vessel == "ring" else square_pt(a, 0.9 * r)
        tdir = tangent_cw(a) * (1 if spec.direction == "cw" else -1)
        n = radial(a)
        out.append(S([p - tdir * 0.13 + n * 0.08, p, p - tdir * 0.13 - n * 0.08], color=col, role="aux", weight=1.1))
    # cores
    for c in spec.cores:
        cat = c[0]
        sc = c[1] if len(c) > 1 else 1.0
        off = c[2] if len(c) > 2 else (0, 0)
        kw = c[3] if len(c) > 3 else {}
        out += glyph(cat, sc * CORE_SCALE, (off[0] * CORE_SCALE, off[1] * CORE_SCALE), **kw)
    # rim marks
    r0 = outer_radius(spec) + 0.04
    for m in spec.rim:
        opts = m[2] if len(m) > 2 else {}
        out += rim_mark(m[0], m[1], r0 if spec.vessel != "seat" else seat_r0(spec, m[1]), color=col, **opts)
    # sill
    if spec.sill:
        SK = SILL_SCALE
        aft = 0.0
        for m in spec.rim:
            if 120 <= (m[1] % 360) <= 240:
                aft = max(aft, RIM_EXTENT[m[0]] * abs(math.cos(math.radians(m[1]))))
        y = -(outer_radius(spec) + 0.62 + aft + (0.15 if aft else 0))
        widths = []
        for grp in spec.sill:
            w = 0.0
            for i, mk in enumerate(grp):
                w += SILL_W[mk[0]] * SK + (0.08 if i else 0)
            widths.append(w)
        total = sum(widths) + 0.22 * (len(widths) - 1)
        half = max(1.2 * outer_radius(spec), total / 2 + 0.3)
        out.append(S([(-half, y), (half, y)], color=col, role="sill", weight=1.1))
        x = -total / 2
        for grp, w in zip(spec.sill, widths):
            tops = []
            xs = []
            for i, mk in enumerate(grp):
                if i:
                    x += 0.08
                cx = x + SILL_W[mk[0]] * SK / 2
                strokes, top = sill_mark(mk[0], 0.0, 0.0, mk[1] if len(mk) > 1 else None, color=col)
                for st in strokes:
                    st.pts = [np.array([cx, y]) + p * SK for p in st.pts]
                    st.r *= SK
                out += strokes
                tops.append(y + top * SK)
                xs.append(cx)
                x += SILL_W[mk[0]] * SK
            if len({mk[0] for mk in grp}) > 1:  # the tie: AND
                ty = max(tops) + 0.08
                xa, xb = xs[0], xs[-1]
                tie = [(xa + (xb - xa) * t, ty + 0.1 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 20)]
                out.append(S(tie, color=col, role="sill", weight=0.8))
            x += 0.22
    out += spec.extra
    return out


def seat_r0(spec, theta):
    h = 0.9 * outer_radius(spec)
    return float(np.linalg.norm(square_pt(theta, h))) + 0.04


# ----------------------------------------------------------------------------
# flaws: how it was drawn
# ----------------------------------------------------------------------------
@dataclass
class Flaw:
    shear: float = 0.0       # degrees, + leans right (italic)
    stretch: tuple = (1.0, 1.0)
    rotate: float = 0.0      # degrees, + clockwise
    tremor: float = 0.0      # amplitude in sigil units
    wobble: float = 0.0      # low-frequency warp amplitude
    seed: int = 1
    only: tuple | None = None  # restrict affine to these roles
    mirror: bool = False

    def matrix(self):
        sh = math.tan(math.radians(self.shear))
        A = np.array([[1.0, sh], [0.0, 1.0]])
        A = np.diag(self.stretch) @ A
        r = math.radians(-self.rotate)
        R = np.array([[math.cos(r), -math.sin(r)], [math.sin(r), math.cos(r)]])
        M = np.diag([-1.0 if self.mirror else 1.0, 1.0])
        return R @ A @ M


def apply_flaws(strokes, flaw: Flaw | None):
    if flaw is None:
        return strokes
    rng = np.random.default_rng(flaw.seed)
    A = flaw.matrix()
    out = []
    for st in strokes:
        use_affine = flaw.only is None or st.role in flaw.only
        pts = [A @ p if use_affine else p for p in st.pts]
        if st.kind == "line" and (flaw.tremor or flaw.wobble) and len(pts) > 1:
            dense = densify(pts, 0.015)
            L = np.cumsum([0] + [np.linalg.norm(dense[i + 1] - dense[i]) for i in range(len(dense) - 1)])
            ph = rng.uniform(0, 2 * math.pi, 8)
            fr = rng.uniform(14, 26, 2)
            new = []
            for p, s in zip(dense, L):
                n = np.array([
                    flaw.tremor * (math.sin(fr[0] * s + ph[0]) + 0.5 * math.sin(2.3 * fr[0] * s + ph[1])) +
                    flaw.wobble * math.sin(2.1 * s + ph[4]),
                    flaw.tremor * (math.sin(fr[1] * s + ph[2]) + 0.5 * math.sin(2.1 * fr[1] * s + ph[3])) +
                    flaw.wobble * math.sin(1.7 * s + ph[5]),
                ])
                new.append(p + n)
            pts = new
        out.append(Stroke(pts, st.kind, st.r, st.color, st.weight, st.role, st.ink))
    return out


def densify(pts, step):
    out = [pts[0]]
    for a, b in zip(pts[:-1], pts[1:]):
        d = np.linalg.norm(b - a)
        n = max(1, int(d / step))
        for k in range(1, n + 1):
            out.append(a + (b - a) * k / n)
    return out


# ----------------------------------------------------------------------------
# SVG figure
# ----------------------------------------------------------------------------
class Fig:
    def __init__(self, w, h, paper=True, border=False):
        self.w, self.h = w, h
        self.items = []
        self.defs = []
        self.paper = paper
        self.border = border

    def add(self, s):
        self.items.append(s)

    # primitives in SCREEN coordinates -------------------------------------
    def poly(self, pts, stroke=INK, width=2.2, fill="none", opacity=1.0, dash=None, closed=False, cap="round"):
        if len(pts) < 2:
            return
        d = "M" + " L".join(f"{p[0]:.1f},{p[1]:.1f}" for p in pts) + (" Z" if closed else "")
        da = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width:.2f}" '
                 f'stroke-linecap="{cap}" stroke-linejoin="round" opacity="{opacity}"{da}/>')

    def smooth(self, pts, **kw):
        self.poly(pts, **kw)

    def circle(self, c, r, stroke="none", width=1.5, fill=INK, opacity=1.0, dash=None, fill_opacity=None):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        fo = f' fill-opacity="{fill_opacity}"' if fill_opacity is not None else ""
        self.add(f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="{r:.1f}" fill="{fill}" stroke="{stroke}" '
                 f'stroke-width="{width}" opacity="{opacity}"{fo}{da}/>')

    def rect(self, x, y, w, h, fill="none", stroke=INK, width=1.5, rx=6, opacity=1.0, dash=None):
        da = f' stroke-dasharray="{dash}"' if dash else ""
        self.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}" '
                 f'stroke="{stroke}" stroke-width="{width}" opacity="{opacity}"{da}/>')

    def text(self, x, y, s, size=13, anchor="middle", color=INK, weight="normal", italic=False, family=SERIF,
             opacity=1.0):
        st = ' font-style="italic"' if italic else ""
        s = (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" '
                 f'text-anchor="{anchor}" fill="{color}" font-weight="{weight}" opacity="{opacity}"{st}>{s}</text>')

    def lines(self, x, y, rows, size=12, lh=None, **kw):
        lh = lh or size * 1.3
        for i, r in enumerate(rows):
            self.text(x, y + i * lh, r, size=size, **kw)

    def arrow(self, a, b, color=INK, width=1.6, head=8, dash=None, opacity=1.0, curve=None):
        a, b = np.array(a, float), np.array(b, float)
        if curve is not None:
            m = (a + b) / 2 + np.array(curve)
            pts = [(1 - t) ** 2 * a + 2 * (1 - t) * t * m + t * t * b for t in np.linspace(0, 1, 30)]
        else:
            pts = [a, b]
        self.poly(pts, stroke=color, width=width, dash=dash, opacity=opacity)
        d = pts[-1] - pts[-2]
        d = d / (np.linalg.norm(d) + 1e-9)
        n = np.array([-d[1], d[0]])
        tip = pts[-1]
        self.poly([tip - d * head + n * head * 0.5, tip, tip - d * head - n * head * 0.5],
                  stroke=color, width=width, opacity=opacity)

    def callout(self, target, label_xy, label, anchor=None, size=12, color=INK_SOFT, sub=None):
        anchor = "end" if target[0] > label_xy[0] else "start"
        self.poly([target, label_xy], stroke=color, width=0.9, dash="3,3")
        self.circle(target, 2.6, fill=color)
        dx = 4 if anchor == "start" else (-4 if anchor == "end" else 0)
        self.text(label_xy[0] + dx, label_xy[1] + 4, label, size=size, anchor=anchor, color=INK, weight="bold")
        if sub:
            for i, sline in enumerate(sub if isinstance(sub, list) else [sub]):
                self.text(label_xy[0] + dx, label_xy[1] + 18 + i * 14, sline, size=size - 1.5, anchor=anchor,
                          color=INK_SOFT, italic=True)

    def wedge(self, c, r0, r1, a0, a1, fill, opacity=0.25):
        """Annular wedge in screen coords using clock angles (0 = up, cw)."""
        c = np.array(c)
        pts = []
        for a in np.linspace(a0, a1, 40):
            t = math.radians(a)
            pts.append(c + np.array([r1 * math.sin(t), -r1 * math.cos(t)]))
        for a in np.linspace(a1, a0, 40):
            t = math.radians(a)
            pts.append(c + np.array([r0 * math.sin(t), -r0 * math.cos(t)]))
        d = "M" + " L".join(f"{p[0]:.1f},{p[1]:.1f}" for p in pts) + " Z"
        self.add(f'<path d="{d}" fill="{fill}" opacity="{opacity}" stroke="none"/>')

    def svg(self):
        bg = ""
        if self.paper:
            bg = (f'<rect width="{self.w}" height="{self.h}" fill="{PAPER}"/>')
            if self.border:
                bg += f'<rect x="3" y="3" width="{self.w-6}" height="{self.h-6}" fill="none" stroke="{RULE}" stroke-width="1"/>'
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" '
                f'width="{self.w}" height="{self.h}" font-family="{SERIF}">'
                + "".join(self.defs) + bg + "".join(self.items) + "</svg>")


def draw_strokes(fig: Fig, strokes, cx, cy, scale, glow=True, ink=INK, width=2.4, glow_width=7.0,
                 glow_opacity=0.32, mono=None):
    """Render strokes (sigil-local) at screen centre (cx, cy) with given px-per-unit scale."""
    def to_screen(p):
        return (cx + p[0] * scale, cy - p[1] * scale)

    if glow:
        for st in strokes:
            col = mono or st.color or CAT["none"]
            if st.kind == "dot":
                fig.circle(to_screen(st.pts[0]), st.r * scale + glow_width / 2, fill=col, opacity=glow_opacity)
            else:
                fig.poly([to_screen(p) for p in st.pts], stroke=col, width=glow_width * st.weight,
                         opacity=glow_opacity)
    for st in strokes:
        c = st.ink or ink
        if st.kind == "dot":
            fig.circle(to_screen(st.pts[0]), st.r * scale, fill=c)
        else:
            fig.poly([to_screen(p) for p in st.pts], stroke=c, width=width * st.weight)


def draw_sigil(fig, spec: Spec, cx, cy, scale, flaw: Flaw | None = None, **kw):
    strokes = apply_flaws(sigil_strokes(spec), flaw)
    draw_strokes(fig, strokes, cx, cy, scale, **kw)
    return strokes


def to_screen_fn(cx, cy, scale):
    return lambda p: (cx + p[0] * scale, cy - p[1] * scale)
