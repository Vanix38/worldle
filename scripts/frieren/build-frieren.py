#!/usr/bin/env python3
"""Construit data/frieren.json (anime Frieren, saisons 1 et 2 : épisodes 1 à 38).

Source : scripts/frieren/roster.tsv (valeurs FR écrites à la main).
Liste des persos = sections « Characters in Order of Appearance » des 38 pages d'épisode de
frieren.fandom.com (types Debut/Appears/Flashback/Cameo… ; Mentioned/Voice/Statue/Shadow exclus),
persos nommés seulement (+ Frère de Sein, Héros du Sud, Gorille qui ont leur page).
Images : python3 scripts/frieren/build-frieren.py --images <dossier raw> (portraits anime du wiki).
Usage : python3 scripts/frieren/build-frieren.py
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "frieren")
DATA = os.path.join(ROOT, "data", "frieren.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "frieren", "characters")

SEASONS = [("Saison 1", 1, 28), ("Saison 2", 29, 38)]
ARCS = [
    (1, 6, "Arc de la fin du voyage"),
    (7, 11, "Arc d'Aura la Guillotine"),
    (12, 17, "Arc du voyage vers Äußerst"),
    (18, 28, "Arc de l'examen de mage de 1ʳᵉ classe"),
    (29, 33, "Arc de la suite du voyage vers le Nord"),
    (34, 36, "Arc de Revolte le Divin"),
    (37, 38, "Arc du Pays doré"),
]
STATUS = {"V": "Vivant", "M": "Mort", "I": "Inconnu"}


def ep(n):
    return f"Épisode {int(n)}"


def arc_of(n):
    for a, b, name in ARCS:
        if a <= n <= b:
            return name
    raise ValueError(n)


def split(s):
    return [x.strip() for x in s.split(",") if x.strip()]


def timeline(spec, conv):
    """« A>B@28 » → valeur finale + chronologie [{value: A}, {value: B, from: Épisode 28}]."""
    parts = spec.split(">")
    if len(parts) == 1:
        return conv(parts[0]), None
    steps = [{"value": conv(parts[0])}]
    for p in parts[1:]:
        v, frm = p.split("@")
        steps.append({"value": conv(v), "from": ep(frm)})
    return steps[-1]["value"], steps


FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme."},
    "race": {"header": "Race", "fonction": "Classique", "columnWidth": "small", "description": "Humain, Elfe, Nain ou Démon."},
    "class": {"header": "Classe", "fonction": "Multivalue", "description": "Mage, Guerrier, Prêtre, Héros, Moine, Noble… Orange si au moins une classe est commune avec la cible."},
    "mageRank": {"header": "Rang de mage", "fonction": "Classique", "description": "Grand mage, Première, Deuxième ou Troisième classe (Association continentale de magie). « Aucun » pour les non-mages, les démons et les mages sans rang connu. Sans spoiler : les promotions de l'examen n'apparaissent qu'une fois l'épisode 28 coché."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Groupe du Héros, Groupe de Frieren, Association continentale de magie, Armée du Roi démon, candidats de l'Examen de 1ʳᵉ classe… « Aucune » sinon. Orange si une affiliation est commune."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium", "order": None, "description": "Épisode de l'anime où le perso apparaît pour la 1ʳᵉ fois à l'écran (flashbacks compris). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Inconnu à la fin de la saison 2. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"], "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Titres et surnoms, utilisés pour la recherche."},
    "role": {"header": "Rôle", "fonction": "Indice", "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "power": {"header": "Pouvoir", "fonction": "Indice", "hint": {"prompt": "Sort ou capacité", "icon": "FaMagic", "order": 2}},
    "arc": {"header": "Arc", "fonction": "Indice", "hint": {"prompt": "Arc de sa 1ʳᵉ apparition", "icon": "FaBookOpen", "order": 3}, "order": [a[2] for a in ARCS]},
}


def rows():
    for line in open(os.path.join(HERE, "roster.tsv"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        cells = line.split("|")
        assert len(cells) == 13, (len(cells), line)
        yield cells


def build():
    chars = []
    for (cid, name, aliases, gender, race, cls, rank, aff, first, status, diff, role, power) in rows():
        n = int(first)
        c = {"id": cid, "name": name}
        if aliases:
            c["aliases"] = split(aliases)
        c["gender"] = gender
        c["race"] = race
        c["class"] = split(cls)
        c["mageRank"], rt = timeline(rank, lambda v: v)
        if rt:
            c["mageRankTimeline"] = rt
        c["affiliation"] = split(aff) or ["Aucune"]
        c["firstAppearance"] = ep(n)
        c["status"], st = timeline(status, lambda v: STATUS[v])
        if st:
            c["statusTimeline"] = st
        c["difficulty"] = diff
        c["role"] = role
        c["power"] = power
        c["arc"] = arc_of(n)
        chars.append(c)
    ids = [c["id"] for c in chars]
    assert len(ids) == len(set(ids))
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = {s: [ep(i) for i in range(a, b + 1)] for s, a, b in SEASONS}
    prev = {k: round(sum(1 for c in chars if c.get(k)) / len(chars), 3) for k in fm}
    data = {"id": "frieren", "name": "Frieren", "category": "anime", "hintInterval": 5,
            "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    missing = [i for i in ids if not os.path.exists(os.path.join(IMG_DIR, i + ".webp"))]
    print(len(chars), "persos →", DATA, "| sans image :", missing)


def images(src):
    """Portraits anime du wiki → carrés 400 px (haut de l'image, recadrages dans crop-overrides.json)."""
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    over = json.load(open(os.path.join(HERE, "crop-overrides.json"), encoding="utf-8"))
    for cells in rows():
        cid = cells[0]
        im = Image.open(os.path.join(src, cid + ".webp")).convert("RGBA")
        w, h = im.size
        s = min(w, h)
        if cid in over:
            cx, ty, z = over[cid]
            s = int(s * z)
            x = max(0, min(w - s, int(cx * w - s / 2)))
            y = max(0, min(h - s, int(ty * h)))
        else:
            x, y = (w - s) // 2, 0
        bg = Image.new("RGBA", (s, s), (236, 240, 244, 255))
        bg.alpha_composite(im.crop((x, y, x + s, y + s)))
        bg.convert("RGB").resize((400, 400), Image.LANCZOS).save(os.path.join(IMG_DIR, cid + ".webp"), "WEBP", quality=84)
    print("images →", IMG_DIR)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    else:
        build()
