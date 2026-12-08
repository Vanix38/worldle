#!/usr/bin/env python3
"""Recadre les images des zips du wiki en carrés 400 px webp.

Usage : python3 scripts/elden-ring/prepare-images.py <dossier zip décompressé> [...]
Chaque dossier contient images.json ({titre wiki: {file} ou [{file}, …]}) et images/.
crop-overrides.json : {"<id>": {"src": 0|1, "x": 0-1, "y": 0-1, "zoom": 1-3}}
(x, y = centre du carré en fraction de l'image ; par défaut centre, ou haut pour les portraits).
"""
import json, os, re, sys, unicodedata
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "public", "universes", "elden-ring", "characters")
os.makedirs(OUT, exist_ok=True)
ov = json.load(open(os.path.join(HERE, "crop-overrides.json"))) if os.path.exists(os.path.join(HERE, "crop-overrides.json")) else {}

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

# clé wiki -> id (nom VF)
key2id = {}
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    if line.startswith("#") or ";" not in line:
        continue
    c = line.split(";")
    key2id[c[0]] = slug(c[1])

srcs = {}
for d in sys.argv[1:]:
    m = json.load(open(os.path.join(d, "images.json")))
    for k, v in m.items():
        for e in (v if isinstance(v, list) else [v]):
            srcs.setdefault(k, []).append(os.path.join(d, e["file"]))

done = 0
for key, cid in key2id.items():
    if key not in srcs:
        continue
    o = ov.get(cid, {})
    path = srcs[key][min(o.get("src", 0), len(srcs[key]) - 1)]
    im = Image.open(path).convert("RGB")
    w, h = im.size
    side = int(min(w, h) / o.get("zoom", 1))
    cx = o.get("x", 0.5) * w
    cy = o.get("y", 0.5 if w >= h else 0.3) * h
    l = max(0, min(w - side, int(cx - side / 2)))
    t = max(0, min(h - side, int(cy - side / 2)))
    im.crop((l, t, l + side, t + side)).resize((400, 400), Image.LANCZOS).save(os.path.join(OUT, cid + ".webp"), "WEBP", quality=82)
    done += 1
print(done, "images écrites dans", OUT)
