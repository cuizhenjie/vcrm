#!/usr/bin/env python3
"""VCRM logo concepts - geometric construction, exact angles, no fonts in symbols."""
import math, os

OUT = os.path.dirname(os.path.abspath(__file__))
TAN30 = math.tan(math.radians(30))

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

def body_of(symbol_svg):
    """Extract only the drawing body of a symbol SVG (no <svg>/<title>/<desc>)."""
    lines = symbol_svg.split("\n")
    keep, seen = [], False
    for ln in lines:
        if ln.startswith("  <desc"):
            seen = True
            continue
        if seen:
            if ln.startswith("</svg"):
                break
            keep.append(ln)
    return "\n".join(keep)

def concept_a():
    pts = [(37,219,7),(79,177,9),(121,135,12),(163,93,16),(205,51,21)]
    b = "".join(f'  <circle cx="{x}" cy="{y}" r="{r}"/>\n' for x, y, r in pts)
    return svg(b, "VCRM Particle Pulse",
               "Five dots on a 45 degree axis with radii in geometric progression, "
               "reading as dispersed signals converging into one decisive reach.")

def concept_b():
    ux, uy = 0.5, 0.8660254037844386
    nx, ny = -0.8660254037844386, 0.5
    half = 13.0

    def band(px, py, dx, dy, h):
        ax, ay = px + nx*h, py + ny*h
        bx, by = px - nx*h, py - ny*h
        cx, cy = px + dx + nx*h, py + dy + ny*h
        ex, ey = px + dx - nx*h, py + dy - ny*h
        return f"M{f(ax)} {f(ay)} L{f(bx)} {f(by)} L{f(ex)} {f(ey)} L{f(cx)} {f(cy)} Z"

    left = band(49.5, 60.0, 78.5, 136.0, half)

    rx, ry = 0.5, -0.8660254037844386
    nnx, nny = 0.8660254037844386, 0.5
    seg, gap, start = 32.0, 6.3, 0.0
    ox, oy = 128.0, 196.0
    heights = [13.0, 17.0, 21.0, 25.0]
    blocks = []
    for i, h in enumerate(heights):
        c = start + seg/2 + i*(seg+gap)
        cx, cy = ox + rx*c, oy + ry*c
        p1 = (cx - rx*seg/2 + nnx*h, cy - ry*seg/2 + nny*h)
        p2 = (cx + rx*seg/2 + nnx*h, cy + ry*seg/2 + nny*h)
        p3 = (cx + rx*seg/2 - nnx*h, cy + ry*seg/2 - nny*h)
        p4 = (cx - rx*seg/2 - nnx*h, cy - ry*seg/2 - nny*h)
        blocks.append(f"M{f(p1[0])} {f(p1[1])} L{f(p4[0])} {f(p4[1])} "
                      f"L{f(p3[0])} {f(p3[1])} L{f(p2[0])} {f(p2[1])} Z")

    body = ('  <g fill="#111111">\n'
            f'    <path d="{left}"/>\n'
            + '\n'.join(f'    <path d="{d}"/>' for d in blocks)
            + '\n  </g>\n')
    return svg(body, "VCRM V Spectrum",
               "The V of VCRM: one solid 60 degree arm and four blocks of rising "
               "amplitude climbing the other, reading as signal strength rising.")

def concept_c():
    # horizontal bar with a 45 degree cut on the open end, a 45 degree climb,
    # then a free lozenge as the hit point
    bar = "M50 171 L120 171 L120 197 L34 197 Z"
    h = 13.0
    n = 0.7071067811865476
    ax, ay = 120 - n*h, 184 - n*h
    bx, by = 120 + n*h, 184 + n*h
    cx, cy = 196 - n*h, 108 - n*h
    dx2, dy2 = 196 + n*h, 108 + n*h
    ramp = f"M{f(ax)} {f(ay)} L{f(cx)} {f(cy)} L{f(dx2)} {f(dy2)} L{f(bx)} {f(by)} Z"
    d = 15.0
    lz = (222.0, 76.0)
    lpath = (f"M{f(lz[0])} {f(lz[1]-d)} L{f(lz[0]+d)} {f(lz[1])} "
             f"L{f(lz[0])} {f(lz[1]+d)} L{f(lz[0]-d)} {f(lz[1])} Z")
    body = ('  <g fill="#111111">\n'
            f'    <path d="{bar}"/>\n'
            f'    <path d="{ramp}"/>\n'
            f'    <path d="{lpath}"/>\n'
            '  </g>\n')
    return svg(body, "VCRM Signal Fold",
               "A bar cut at 45 degrees that turns upward and ends in a free lozenge, "
               "reading as a touch that turns once and lands.")

def lockup(symbol_svg, gap=44, cap=104, word="VCRM"):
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

for fn, builder in (("concept-a-particle-pulse", concept_a),
                    ("concept-b-v-spectrum", concept_b),
                    ("concept-c-signal-fold", concept_c)):
    s = builder()
    open(os.path.join(OUT, fn + ".svg"), "w").write(s)
    open(os.path.join(OUT, fn + "-lockup.svg"), "w").write(lockup(s))
    print("wrote", fn)
