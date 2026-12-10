#!/usr/bin/env python3
"""Portraits + mode « Compétence » d'Overwatch.

Entrée : dossier dézippé de overwatch-images.zip (page project-files/overwatch/telecharger-overwatch.html :
OverFast API fr-fr = fiches officielles Blizzard) avec heroes.json, portraits/<id>.png, abilities/<id>/<nn>.png.
Sorties : public/universes/overwatch/characters/<id>.webp (256 px),
public/universes/overwatch/abilities/<id>-<n>.webp (128 px, glyphe blanc sur fond transparent),
data/abilities/overwatch.json (bonus = type : Arme / Capacité / Ultime).

Usage : python3 scripts/overwatch/build-overwatch-images.py <dossier>
"""
import csv, glob, json, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1]

# Icônes qui montrent le visage ou la silhouette du héros (ou un élément de son visage) : retirées.
EXCLUDE = {
    "soldat-76": {4}, "lucio": {4}, "chopper": {4}, "dva": {7}, "bastion": {3}, "doomfist": {3},
    "moira": {2}, "echo": {4}, "zenyatta": {3}, "faucheur": {2}, "mauga": {0}, "jetpack-cat": {4},
    "dmon": {7}, "doctrine": {1}, "hudson": {5}, "domina": {4}, "vendetta": {1}, "winston": {3},
    "fatale": {3}, "mizuki": {2},
}
# Armes en plus de la première compétence (seconde arme ou arme d'une autre forme).
EXTRA_WEAPONS = {"dva": {1}, "dmon": {1}, "kiriko": {1}, "bastion": {1}}
# Ultimes en plus de celle du tableau des héros (forme pilote).
EXTRA_ULTS = {"dva": {6}, "dmon": {8}}

heroes = {r["id"]: r for r in csv.DictReader(open(os.path.join(ROOT, "scripts/overwatch/heroes.tsv")), delimiter="\t")}
data = json.load(open(os.path.join(SRC, "heroes.json")))

def norm(s):
    return " ".join(s.replace(" ", " ").split())

out_chars = os.path.join(ROOT, "public/universes/overwatch/characters")
out_abs = os.path.join(ROOT, "public/universes/overwatch/abilities")
os.makedirs(out_chars, exist_ok=True)
os.makedirs(out_abs, exist_ok=True)

for f in glob.glob(os.path.join(SRC, "portraits", "*")):
    hid = os.path.splitext(os.path.basename(f))[0]
    if hid not in heroes:
        continue
    im = Image.open(f).convert("RGBA")
    im.thumbnail((256, 256))
    im.save(os.path.join(out_chars, hid + ".webp"), "WEBP", quality=88, method=6)

result = {}
n_icons = 0
for hid, row in heroes.items():
    entry = data.get(hid) or {}
    abilities = (entry.get("hero") or {}).get("abilities") or []
    ult = norm(row["ultimate"])
    lst = []
    for i, a in enumerate(abilities):
        if i in EXCLUDE.get(hid, set()):
            continue
        files = glob.glob(os.path.join(SRC, "abilities", hid, f"{i:02d}.*"))
        if not files:
            continue
        name = norm(a["name"])
        if i in EXTRA_ULTS.get(hid, set()) or name == ult:
            key = "ULT"
        elif i == 0 or i in EXTRA_WEAPONS.get(hid, set()):
            key = "ARME"
        else:
            key = "CAP"
        im = Image.open(files[0]).convert("RGBA")
        im.thumbnail((128, 128))
        canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
        canvas.paste(im, ((128 - im.width) // 2, (128 - im.height) // 2), im)
        canvas.save(os.path.join(out_abs, f"{hid}-{i}.webp"), "WEBP", quality=90, method=6)
        lst.append({"key": key, "name": name, "id": str(i)})
        n_icons += 1
    if lst:
        result[hid] = lst

missing_ult = [h for h, l in result.items() if not any(a["key"] == "ULT" for a in l)]
doc = {
    "source": "Fiches officielles Blizzard (fr-fr) via OverFast API, décembre 2026",
    "noun": "héros",
    "glyph": True,
    "keys": [
        {"key": "ARME", "label": "Arme"},
        {"key": "CAP", "label": "Capacité"},
        {"key": "ULT", "label": "Ultime"},
    ],
    "characters": result,
}
json.dump(doc, open(os.path.join(ROOT, "data/abilities/overwatch.json"), "w"), ensure_ascii=False, indent=2)
print(f"{len(result)} héros, {n_icons} icônes ; sans ultime reconnue : {missing_ult}")
