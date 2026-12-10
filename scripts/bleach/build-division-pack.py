"""Builds the Icônes pack « bleach » (13 Gotei divisions) from the wiki insignia images.

Usage: python3 -I scripts/bleach/build-division-pack.py <dir with N(st|nd|rd|th)_Division_Insignia.* files> [...more dirs]

Each wiki insignia = division number kanji on top + flower below (black on white).
Writes public/logo-quiz/bleach/logos/<id>.svg (flower only, the quiz image) and
<id>-full.svg (kanji + flower, shown once found), traced with potrace.
"""
import re
import sys
from pathlib import Path

import numpy as np
import potrace
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/logo-quiz/bleach/logos"
IDS = ["premiere", "deuxieme", "troisieme", "quatrieme", "cinquieme", "sixieme", "septieme",
       "huitieme", "neuvieme", "dixieme", "onzieme", "douzieme", "treizieme"]


def find_sources(dirs):
    found = {}
    for d in dirs:
        for f in Path(d).rglob("*"):
            m = re.search(r"(\d+)(?:st|nd|rd|th)_?Division_?Insignia", f.name.replace(" ", "_"), re.I)
            if m and f.suffix.lower() in {".png", ".webp", ".jpg", ".jpeg", ".gif"}:
                n = int(m.group(1))
                if 1 <= n <= 13 and (n not in found or f.stat().st_size > found[n].stat().st_size):
                    found[n] = f
    return found


def ink(path):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    gray = np.asarray(Image.alpha_composite(bg, im).convert("L"))
    return gray < 128


def blocks(mask):
    """Vertical blocks of ink separated by empty rows (gaps >= 2% of height)."""
    rows = mask.any(axis=1)
    gap_min = max(4, mask.shape[0] // 50)
    out, start, gap = [], None, 0
    for y, r in enumerate(rows):
        if r:
            if start is None:
                start = y
            gap, last = 0, y
        elif start is not None:
            gap += 1
            if gap >= gap_min:
                out.append((start, last + 1))
                start = None
    if start is not None:
        out.append((start, last + 1))
    return out


def to_svg(mask, pad_ratio=0.06):
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop = mask[y0:y1, x0:x1]
    h, w = crop.shape
    side = max(w, h)
    pad = round(side * pad_ratio)
    size = side + 2 * pad
    canvas = np.zeros((size, size), dtype=bool)
    oy, ox = (size - h) // 2, (size - w) // 2
    canvas[oy:oy + h, ox:ox + w] = crop
    path = potrace.Bitmap(~canvas).trace(turdsize=8, alphamax=1.0, opticurve=True, opttolerance=0.2)
    d = []
    for curve in path:
        sp = curve.start_point
        d.append(f"M{sp.x:.1f} {sp.y:.1f}")
        for seg in curve.segments:
            if seg.is_corner:
                d.append(f"L{seg.c.x:.1f} {seg.c.y:.1f}L{seg.end_point.x:.1f} {seg.end_point.y:.1f}")
            else:
                d.append(f"C{seg.c1.x:.1f} {seg.c1.y:.1f} {seg.c2.x:.1f} {seg.c2.y:.1f} {seg.end_point.x:.1f} {seg.end_point.y:.1f}")
        d.append("Z")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
            f'<path fill="#111" fill-rule="evenodd" d="{"".join(d)}"/></svg>\n')


def main():
    src = find_sources(sys.argv[1:])
    OUT.mkdir(parents=True, exist_ok=True)
    for n in range(1, 14):
        if n not in src:
            print(f"division {n}: source manquante")
            continue
        mask = ink(src[n])
        bl = blocks(mask)
        # flower = tallest block in the lower part; kanji = blocks above it
        flower = max(bl, key=lambda b: (b[0] > mask.shape[0] * 0.3, b[1] - b[0]))
        fm = np.zeros_like(mask)
        fm[flower[0]:flower[1]] = mask[flower[0]:flower[1]]
        (OUT / f"{IDS[n - 1]}.svg").write_text(to_svg(fm))
        (OUT / f"{IDS[n - 1]}-full.svg").write_text(to_svg(mask, 0.05))
        print(f"division {n}: {src[n].name} blocs={bl} fleur={flower}")


if __name__ == "__main__":
    main()
