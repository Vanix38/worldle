#!/usr/bin/env python3
"""Portraits Dr. Stone (wiki, anime) → carrés 400 px dans public/universes/dr-stone/characters/.
Usage : python3 scripts/dr-stone/crop-images.py <dossier raw>
raw/<Nom wiki>.webp = haut de l'image d'infobox (fond transparent pour les « full body »).
Recadrage auto : tête détectée via l'alpha ; sinon carré du haut. Surcharges : crop-overrides.json
{id: [cx, top, zoom]} (fractions de la largeur/hauteur, zoom = côté / min(l, h))."""
import json, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
OUT = os.path.join(ROOT, "public", "universes", "dr-stone", "characters")
src = sys.argv[1]
over = json.load(open(os.path.join(HERE, "crop-overrides.json"), encoding="utf-8"))
os.makedirs(OUT, exist_ok=True)
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    if not line.strip() or line.startswith("#"):
        continue
    f = line.rstrip("\n").split("|")
    cid, raw = f[0], f[14]
    im = Image.open(os.path.join(src, raw + ".webp")).convert("RGBA")
    w, h = im.size
    if cid in over:
        cx, ty, z = over[cid]
        s = int(min(w, h) * z)
        x = int(cx * w - s / 2)
        y = int(ty * h)
    else:
        a = im.getchannel("A")
        transparent = a.getextrema()[0] < 20 and sum(a.getdata()) / (w * h) < 200
        if transparent:
            bbox = a.point(lambda v: 255 if v > 40 else 0).getbbox()
            top = bbox[1]
            band = a.crop((0, top, w, min(h, top + int(w * 0.25)))).point(lambda v: 255 if v > 40 else 0)
            bx = band.getbbox()
            cx = (bx[0] + bx[2]) / 2 if bx else w / 2
            s = int(w * 0.62)
            x, y = int(cx - s / 2), max(0, top - int(w * 0.04))
        else:
            s = min(w, h)
            x, y = (w - s) // 2, 0
    x = max(0, min(w - s, x)) if s <= w else (w - s) // 2
    y = max(0, min(h - s, y)) if s <= h else 0
    bg = Image.new("RGBA", (s, s), (233, 241, 226, 255))
    bg.alpha_composite(im.crop((x, y, x + s, y + s)))
    bg.convert("RGB").resize((400, 400), Image.LANCZOS).save(os.path.join(OUT, cid + ".webp"), "WEBP", quality=84)
print("images →", os.path.relpath(OUT, ROOT))
