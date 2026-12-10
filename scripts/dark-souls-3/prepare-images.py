#!/usr/bin/env python3
"""Copie les images (carrés déjà recadrés dans le navigateur, depuis darksouls.fandom.com)
en 400 px webp dans public/universes/dark-souls-3/characters/<id>.webp.

Usage : python3 scripts/dark-souls-3/prepare-images.py <dossier> 
<dossier>/map.json : {clé wiki: {"file": "raw/N.webp"}} ; overrides.json ici : {clé wiki: "raw/M.webp"}.
"""
import json, os, re, sys, unicodedata
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "public", "universes", "dark-souls-3", "characters")
os.makedirs(OUT, exist_ok=True)

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

src = sys.argv[1]
m = json.load(open(os.path.join(src, "map.json")))
ov = json.load(open(os.path.join(HERE, "image-overrides.json")))
n = 0
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    if line.startswith("#") or ";" not in line:
        continue
    key, name = line.split(";")[:2]
    f = ov[key] if key in ov else (m.get(key) or {}).get("file")
    if not f:
        print("pas d'image :", key)
        continue
    im = Image.open(os.path.join(src, f)).convert("RGB").resize((400, 400), Image.LANCZOS)
    im.save(os.path.join(OUT, slug(name) + ".webp"), "WEBP", quality=82)
    n += 1
print(n, "images écrites")
