#!/usr/bin/env python3
"""VCRM symbol concepts (round 3, checkpoint set).

A 信标 Beacon    - solid disc with a sharp spike: a touch launched at one target
B 闸门 Gate      - rounded block with an arched tunnel: every touch passes one precise channel
C 双环 Dual Loop - two rings interlocked on a diagonal: sender and receiver locked at the touch

Pure filled geometry only: no strokes, no text, no filters.
"""
import math, os

OUT = os.path.dirname(os.path.abspath(__file__))
R = math.radians

def f(v):
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s

def svg(body, title, desc):
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"'
        ' role="img" aria-labelledby="t">\n'
        f'  <title id="t">{title}</title>\n'
        f'  <desc>{desc}</desc>\n'
        f'{body}'
        '</svg>\n'
    )

def body_of(markup):
    keep, seen = [], False
    for ln in markup.split("\n"):
        if ln.startswith("  <desc"):
            seen = True
            continue
        if seen:
            if ln.startswith("</svg"):
                break
            keep.append(ln)
    return "\n".join(keep)

# ---- A: Beacon ------------------------------------------------------
# disc + spike whose two edges sit exactly on -30 and -60 degrees
def concept_a():
    cx, cy, r = 106.0, 138.0, 64.0
    axis = R(-45)
    reach = 136.0
    half_angle = math.radians(15)
    beta = math.asin((reach * math.tan(half_angle)) / math.hypot(r, r * math.tan(half_angle))) - half_angle
    def pol(ang, dist):
        return (cx + dist * math.cos(ang), cy + dist * math.sin(ang))
    tip = pol(axis, reach)
    b1 = pol(axis + beta, r)
    b2 = pol(axis - beta, r)
    disc = (f"M{f(cx - r)} {f(cy)} A{f(r)} {f(r)} 0 1 0 {f(cx + r)} {f(cy)} "
            f"A{f(r)} {f(r)} 0 1 0 {f(cx - r)} {f(cy)} Z")
    tri = f"M{f(b1[0])} {f(b1[1])} L{f(tip[0])} {f(tip[1])} L{f(b2[0])} {f(b2[1])} Z"
    body = (f'  <path fill="#111111" d="{disc}"/>\n'
            f'  <path fill="#111111" d="{tri}"/>\n')
    return svg(body, "VCRM Beacon",
               "A solid disc with a sharp spike running out of its edge: one touch "
               "launched with force toward a single target.")

# ---- B: Gate --------------------------------------------------------
def concept_b():
    ox, oy, ow, oh, rad = 32.0, 38.0, 192.0, 180.0, 30.0
    ix, iw, irr = 90.0, 76.0, 38.0
    icy = 142.0
    bottom = oy + oh
    path = (
        f"M{f(ox)} {f(bottom)} L{f(ox)} {f(oy + rad)} "
        f"Q{f(ox)} {f(oy)} {f(ox + rad)} {f(oy)} "
        f"L{f(ox + ow - rad)} {f(oy)} "
        f"Q{f(ox + ow)} {f(oy)} {f(ox + ow)} {f(oy + rad)} "
        f"L{f(ox + ow)} {f(bottom)} "
        f"L{f(ix + iw)} {f(bottom)} L{f(ix + iw)} {f(icy)} "
        f"A{f(irr)} {f(irr)} 0 0 0 {f(ix)} {f(icy)} "
        f"L{f(ix)} {f(bottom)} Z"
    )
    body = f'  <path fill="#111111" d="{path}"/>\n'
    return svg(body, "VCRM Gate",
               "A solid block with an arched tunnel cut through its base: every touch "
               "passes through one precise channel.")

# ---- C: Dual Loop ---------------------------------------------------
def concept_c():
    r_out, r_in = 55.0, 33.0
    def ring(cx, cy):
        return (f"M{f(cx - r_out)} {f(cy)} "
                f"A{f(r_out)} {f(r_out)} 0 1 0 {f(cx + r_out)} {f(cy)} "
                f"A{f(r_out)} {f(r_out)} 0 1 0 {f(cx - r_out)} {f(cy)} Z "
                f"M{f(cx - r_in)} {f(cy)} "
                f"A{f(r_in)} {f(r_in)} 0 1 0 {f(cx + r_in)} {f(cy)} "
                f"A{f(r_in)} {f(r_in)} 0 1 0 {f(cx - r_in)} {f(cy)} Z")
    path = ring(101.0, 155.0) + " " + ring(155.0, 101.0)
    body = f'  <path fill="#111111" fill-rule="evenodd" d="{path}"/>\n'
    return svg(body, "VCRM Dual Loop",
               "Two rings interlocked on a diagonal: sender and receiver locked "
               "together at the moment of touch.")

def lockup(symbol_svg, gap=44, cap=104):
    inner = body_of(symbol_svg)
    total = 256 + gap + 560
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total} 256" width="{total}" height="256"'
        ' role="img" aria-labelledby="t">\n'
        '  <title id="t">VCRM</title>\n'
        f'  <g transform="translate(0,{(256-cap)//2}) scale({cap/256})">\n'
        f'{inner}\n  </g>\n'
        f'  <text x="{256+gap}" y="128" fill="#111111"'
        ' font-family="Geist, -apple-system, Helvetica Neue, Arial, sans-serif"'
        ' font-size="104" font-weight="600" letter-spacing="-2"'
        ' dominant-baseline="central">VCRM</text>\n'
        '</svg>\n'
    )

for fn, builder in (("symbol-a-beacon", concept_a),
                    ("symbol-b-gate", concept_b),
                    ("symbol-c-dual-loop", concept_c)):
    s = builder()
    open(os.path.join(OUT, fn + ".svg"), "w").write(s)
    open(os.path.join(OUT, fn + "-lockup.svg"), "w").write(lockup(s))
    print("wrote", fn)
