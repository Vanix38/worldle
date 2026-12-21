#!/usr/bin/env python3
"""Construit data/re-zero.json (anime Re:Zero, saisons 1 à 4 : épisodes 1 à 85).

Source : scripts/re-zero/roster.tsv (valeurs FR écrites à la main).
Liste des persos = sections « Characters » des 85 pages d'épisode + 2 OAV de rezero.fandom.com
(mentionné / voix / image / « within » / « as … » exclus). Bêtes de sorcière (Baleine blanche, Grand Lapin,
Wolgarm), groupes et persos sans image anime exclus. Les 2 OAV n'ajoutent aucun perso avec image.
Images : python3 scripts/re-zero/build-re-zero.py --images <dossier brut> (captures anime du wiki,
recadrage carré en haut, réglages dans crop-overrides.json).
Usage : python3 scripts/re-zero/build-re-zero.py
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "re-zero")
DATA = os.path.join(ROOT, "data", "re-zero.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "re-zero", "characters")

SEASONS = [("Saison 1", 1, 25), ("Saison 2", 26, 50), ("Saison 3", 51, 66), ("Saison 4", 67, 85)]
ARCS = [
    (1, 3, "Arc 1 : Une journée tumultueuse à la capitale"),
    (4, 11, "Arc 2 : Une semaine mouvementée au manoir"),
    (12, 25, "Arc 3 : Vérité de Zéro"),
    (26, 50, "Arc 4 : Le pacte éternel"),
    (51, 66, "Arc 5 : Les étoiles qui forgent l'histoire"),
    (67, 85, "Arc 6 : Le couloir des souvenirs"),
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
    """« V>M@25 » → valeur finale + chronologie [{value: Vivant}, {value: Mort, from: Épisode 25}]."""
    parts = spec.split(">")
    if len(parts) == 1:
        return conv(parts[0]), None
    steps = [{"value": conv(parts[0])}]
    for p in parts[1:]:
        v, frm = p.split("@")
        steps.append({"value": conv(v), "from": ep(frm)})
    return steps[-1]["value"], steps


FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme, Femme ou Inconnu (dragon)."},
    "race": {"header": "Race", "fonction": "Classique", "columnWidth": "small", "description": "Humain, Demi-elfe, Elfe, Oni, Homme-bête, Esprit, Géant, Nain, Dragon terrestre… « Inconnu » si l'anime ne le dit pas."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Camp d'une candidate au trône (Emilia, Felt, Crusch, Anastasia, Priscilla), Culte de la Sorcière, Sorcières du péché, Croc de fer, Maison Astrea, Priestella… Orange si au moins une affiliation est commune."},
    "magic": {"header": "Magie", "fonction": "Multivalue", "description": "Éléments de magie : Feu, Eau (glace comprise), Vent, Terre, Yin, Yang. « Aucune » si le perso ne lance pas de sorts. Orange si un élément est commun."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium", "order": None, "description": "Épisode de l'anime (numérotation continue 1 à 85) où le perso apparaît pour la 1ʳᵉ fois à l'écran, flashbacks compris. ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Inconnu à la fin de la saison 4. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"], "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Titres, surnoms et autres graphies, utilisés pour la recherche."},
    "role": {"header": "Rôle", "fonction": "Indice", "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "power": {"header": "Pouvoir", "fonction": "Indice", "hint": {"prompt": "Pouvoir ou protection divine", "icon": "FaMagic", "order": 2}},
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
    for (cid, name, aliases, gender, race, aff, magic, first, status, diff, role, power, _raw) in rows():
        n = int(first)
        c = {"id": cid, "name": name}
        if aliases:
            c["aliases"] = split(aliases)
        c["gender"] = gender
        c["race"] = race
        c["affiliation"] = split(aff) or ["Aucune"]
        c["magic"] = split(magic) or ["Aucune"]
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
    data = {"id": "re-zero", "name": "Re:Zero", "category": "anime", "hintInterval": 5,
            "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    missing = [i for i in ids if not os.path.exists(os.path.join(IMG_DIR, i + ".webp"))]
    print(len(chars), "persos →", DATA, "| sans image :", missing)


def images(src):
    """Captures anime du wiki → carrés 400 px (haut de l'image, recadrages dans crop-overrides.json)."""
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    over = json.load(open(os.path.join(HERE, "crop-overrides.json"), encoding="utf-8"))
    for cells in rows():
        cid, raw = cells[0], cells[12]
        im = Image.open(os.path.join(src, raw + ".webp")).convert("RGB")
        w, h = im.size
        s = min(w, h)
        if raw in over:
            cx, ty, z = over[raw]
            s = int(s * z)
            x = max(0, min(w - s, int(cx * w - s / 2)))
            y = max(0, min(h - s, int(ty * h)))
        else:
            x, y = (w - s) // 2, 0
        im.crop((x, y, x + s, y + s)).resize((400, 400), Image.LANCZOS).save(os.path.join(IMG_DIR, cid + ".webp"), "WEBP", quality=84)
    print("images →", IMG_DIR)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    else:
        build()
        import subprocess
        subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "extra-fields", "apply.py"), "re-zero"], check=True)
