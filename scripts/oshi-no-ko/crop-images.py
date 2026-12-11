#!/usr/bin/env python3
"""Recadre les portraits bruts (scripts : wiki oshinoko.fandom.com) en carrés 256 px webp.
Usage : python3 scripts/oshi-no-ko/crop-images.py <dossier brut>
crop-overrides.json : id -> [centre x, centre y (fraction de la HAUTEUR), côté (fraction de la largeur)]."""
import json, os, sys
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, "..", "..", "public", "universes", "oshi-no-ko", "characters")
os.makedirs(OUT, exist_ok=True)
ov = json.load(open(os.path.join(D, "crop-overrides.json")))
src = sys.argv[1]
for f in sorted(os.listdir(src)):
    cid, _ = os.path.splitext(f)
    im = Image.open(os.path.join(src, f)).convert("RGB")
    w, h = im.size
    if cid in ov:
        cx, cy, s = ov[cid]
        side = s * w
        x0 = min(max(cx * w - side / 2, 0), w - side)
        y0 = min(max(cy * h - side / 2, 0), h - side)
    else:
        side = min(w, h)
        x0, y0 = (w - side) / 2, 0
    im = im.crop((round(x0), round(y0), round(x0 + side), round(y0 + side))).resize((256, 256), Image.LANCZOS)
    im.save(os.path.join(OUT, cid + ".webp"), "WEBP", quality=86)
print("ok")
