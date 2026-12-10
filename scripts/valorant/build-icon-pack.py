#!/usr/bin/env python3
"""Pack Icônes « Valorant » (armes + cartes) à partir du zip de
project-files/valorant-icones/telecharger-valorant-armes-cartes.html (valorant-api.com).

Usage : python3 scripts/valorant/build-icon-pack.py <dossier du zip décompressé>
"""
import json, os, sys
from PIL import Image

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "logo-quiz", "valorant")
LOGOS = os.path.join(OUT, "logos")

# id fichier source, nom affiché, alias, difficulté
WEAPONS = [
    ("vandal", "Vandal", [], "Très facile"),
    ("phantom", "Phantom", [], "Très facile"),
    ("operator", "Operator", ["Op"], "Très facile"),
    ("classic", "Classic", [], "Très facile"),
    ("sheriff", "Sheriff", [], "Très facile"),
    ("melee", "Couteau", ["Mêlée", "Melee", "Knife"], "Très facile"),
    ("ghost", "Ghost", [], "Facile"),
    ("spectre", "Spectre", [], "Facile"),
    ("odin", "Odin", [], "Facile"),
    ("judge", "Judge", [], "Facile"),
    ("marshal", "Marshal", [], "Facile"),
    ("guardian", "Guardian", [], "Facile"),
    ("bulldog", "Bulldog", [], "Facile"),
    ("stinger", "Stinger", [], "Moyen"),
    ("bucky", "Bucky", [], "Moyen"),
    ("ares", "Ares", [], "Moyen"),
    ("frenzy", "Frenzy", [], "Moyen"),
    ("shorty", "Shorty", [], "Moyen"),
    ("outlaw", "Outlaw", [], "Moyen"),
    ("bandit", "Bandit", [], "Difficile"),
    ("warden", "Warden", [], "Difficile"),
]

# Cartes compétitives puis Combat à mort (pas d'Escarmouche ni d'entraînement)
MAPS = [
    ("ascent-7eae", "Ascent", [], "Très facile"),
    ("bind-2c9d", "Bind", [], "Très facile"),
    ("haven-2bee", "Haven", [], "Très facile"),
    ("split-d960", "Split", [], "Très facile"),
    ("icebox-e2ad", "Icebox", [], "Facile"),
    ("breeze-2fb9", "Breeze", [], "Facile"),
    ("lotus-2fe4", "Lotus", [], "Facile"),
    ("pearl-fd26", "Pearl", [], "Facile"),
    ("sunset-9258", "Sunset", [], "Facile"),
    ("fracture-b529", "Fracture", [], "Moyen"),
    ("abyss-224b", "Abyss", [], "Moyen"),
    ("corrode-1c18", "Corrode", [], "Moyen"),
    ("summit-756d", "Summit", [], "Difficile"),
    ("district-690b", "District", [], "Difficile"),
    ("kasbah-1245", "Kasbah", [], "Difficile"),
    ("piazza-de28", "Piazza", [], "Difficile"),
    ("drift-2c09", "Drift", [], "Difficile"),
    ("glitch-d633", "Glitch", [], "Difficile"),
]


def slug(name):
    import unicodedata, re
    s = unicodedata.normalize("NFD", name)
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def save(src, dst, max_side, quality, invert=False):
    im = Image.open(src)
    if invert:
        # Les icônes d'armes sont blanches : on les passe en sombre pour les cartes claires du jeu.
        from PIL import ImageOps
        rgba = im.convert("RGBA")
        rgb = ImageOps.invert(rgba.convert("RGB")).point(lambda v: int(v * 0.85) + 10)
        rgb.putalpha(rgba.getchannel("A"))
        im = rgb
    im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") else im.convert("RGB")
    im.thumbnail((max_side, max_side), Image.LANCZOS)
    im.save(dst, "WEBP", quality=quality, method=6)


def entry(lid, name, aliases, diff):
    e = {"id": lid, "name": name}
    if aliases:
        e["aliases"] = aliases
    e["difficulty"] = diff
    return e


def main():
    os.makedirs(LOGOS, exist_ok=True)
    for f in os.listdir(LOGOS):
        os.remove(os.path.join(LOGOS, f))
    weapons, maps = [], []
    for src, name, aliases, diff in WEAPONS:
        lid = "arme-" + slug(name)
        save(os.path.join(SRC, "armes", src + ".webp"), os.path.join(LOGOS, lid + ".webp"), 512, 92, invert=True)
        weapons.append(entry(lid, name, aliases, diff))
    for src, name, aliases, diff in MAPS:
        lid = "carte-" + slug(name)
        save(os.path.join(SRC, "minimap", src + ".webp"), os.path.join(LOGOS, lid + ".webp"), 512, 90)
        save(os.path.join(SRC, "splash", src + ".jpg"), os.path.join(LOGOS, lid + "-full.webp"), 1024, 80)
        maps.append(entry(lid, name, aliases, diff))
    pack = {
        "id": "valorant",
        "name": "Valorant",
        "description": "Armes et cartes",
        "kind": "universe",
        "relatedUniverseId": "valorant",
        "decoyLetterCount": 8,
        "sections": [
            {"id": "armes", "name": "Armes", "logos": weapons},
            {"id": "cartes", "name": "Cartes", "logos": maps},
        ],
    }
    with open(os.path.join(ROOT, "data", "logo-quiz", "valorant.json"), "w", encoding="utf-8") as f:
        json.dump(pack, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(weapons), "armes,", len(maps), "cartes")


main()
