#!/usr/bin/env python3
"""Recadre les images du wiki (darksouls.fandom.com) en carrés 400 px webp.

Usage : python3 scripts/dark-souls-2/prepare-images.py <dossier d'images brutes>
Les images brutes sont nommées d'après la dernière colonne de roster.txt
(caractères hors [A-Za-z0-9._-] remplacés par « _ », extension .webp).
crop-overrides.json : {"<id>": {"x": 0-1, "y": 0-1, "zoom": 1-3}}
(x, y = centre du carré en fraction de l'image ; par défaut centre, ou haut pour les portraits).
"""
import json, os, re, sys, unicodedata
from PIL import Image, ImageOps, ImageStat

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "public", "universes", "dark-souls-2", "characters")
os.makedirs(OUT, exist_ok=True)
ovp = os.path.join(HERE, "crop-overrides.json")
ov = json.load(open(ovp)) if os.path.exists(ovp) else {}

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

done = 0
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    if line.startswith("#") or ";" not in line:
        continue
    c = line.rstrip("\n").split(";")
    cid = slug(c[1])
    src = os.path.join(sys.argv[1], re.sub(r"[^A-Za-z0-9._-]", "_", c[-1]) + ".webp")
    if not os.path.exists(src):
        print("manque :", c[1]); continue
    o = ov.get(cid, {})
    im = Image.open(src).convert("RGB")
    if ImageStat.Stat(im.convert("L")).mean[0] < 45:  # captures très sombres : on éclaircit
        im = ImageOps.autocontrast(im, cutoff=1)
        im = im.point(lambda v: int(255 * (v / 255) ** 0.8))
    w, h = im.size
    side = int(min(w, h) / o.get("zoom", 1))
    cx = o.get("x", 0.5) * w
    cy = o.get("y", 0.5 if w >= h else 0.3) * h
    l = max(0, min(w - side, int(cx - side / 2)))
    t = max(0, min(h - side, int(cy - side / 2)))
    im.crop((l, t, l + side, t + side)).resize((400, 400), Image.LANCZOS).save(os.path.join(OUT, cid + ".webp"), "WEBP", quality=82)
    done += 1
print(done, "images écrites dans", OUT)
