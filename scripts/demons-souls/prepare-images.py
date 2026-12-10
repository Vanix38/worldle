#!/usr/bin/env python3
"""Recadre les images sources en carrés webp (public/universes/demons-souls/characters/<id>.webp).

Usage : python3 scripts/demons-souls/prepare-images.py <dossier>
<dossier>/fx/<fichier>.webp = vignettes fextralife (rendus du remake PS5, 300x169, fond noir),
<dossier>/fd/<page>.webp = images du wiki fandom. Colonne image du roster : « fx:fichier » ou « fd:page ».
crop-overrides.json : {"<id>": {"x": 0-1, "y": 0-1, "zoom": 1-3}} (centre du carré en fraction de l'image).
"""
import json, os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util
spec = importlib.util.spec_from_file_location("b", os.path.join(os.path.dirname(os.path.abspath(__file__)), "build-demons-souls.py"))
b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)

src = sys.argv[1]
os.makedirs(b.IMG, exist_ok=True)
ovp = os.path.join(b.HERE, "crop-overrides.json")
ov = json.load(open(ovp)) if os.path.exists(ovp) else {}
done, missing = 0, []
for c in b.rows():
    cid = b.slug(c[1])
    kind, name = c[14].split(":", 1)
    path = os.path.join(src, kind, name + ".webp")
    if not os.path.exists(path):
        missing.append(c[1]); continue
    o = ov.get(cid, {})
    im = Image.open(path).convert("RGB")
    w, h = im.size
    side = int(min(w, h) / o.get("zoom", 1))
    cx, cy = o.get("x", 0.5) * w, o.get("y", 0.5 if w >= h else 0.35) * h
    l = max(0, min(w - side, int(cx - side / 2)))
    t = max(0, min(h - side, int(cy - side / 2)))
    out = min(400, max(256, side))
    im.crop((l, t, l + side, t + side)).resize((out, out), Image.LANCZOS).save(os.path.join(b.IMG, cid + ".webp"), "WEBP", quality=85)
    done += 1
print(done, "images ; manquantes :", missing or "aucune")
