#!/usr/bin/env python3
"""Construit data/sword-art-online.json (anime Sword Art Online : saisons 1 à 4, films, Gun Gale Online).

Source : scripts/sao/roster.txt (valeurs FR écrites à la main, 14 champs séparés par « | »).
Liste des persos : pages du wiki swordartonline.fandom.com (modèle Character Infobox, champ « Anime »
et sections « New Characters » des épisodes) ; seulement les persos vus à l'écran (mentionnés exclus)
et ayant une image tirée de l'anime.
Images : python3 scripts/sao/build-sao.py --images <dossier raw> (portraits du wiki, recadrages
dans crop-overrides.json : [centre x, centre y, zoom] en fractions de l'image).
Usage : python3 scripts/sao/build-sao.py
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "sao")
UID = "sword-art-online"
DATA = os.path.join(ROOT, "data", UID + ".json")
IMG_DIR = os.path.join(ROOT, "public", "universes", UID, "characters")

# (code, groupe, nb d'épisodes ou None pour un film, libellé)
WORKS = [
    ("s1", "Sword Art Online (saison 1)", 25, "SAO ép. {}"),
    ("s2", "Sword Art Online II", 24, "SAO II ép. {}"),
    ("os", "Film Ordinal Scale", None, "Film : Ordinal Scale"),
    ("al", "Alicization", 24, "Alicization ép. {}"),
    ("wu", "War of Underworld", 23, "War of Underworld ép. {}"),
    ("pa", "Films Progressive", None, "Film : Progressive – Aria d'une nuit sans étoiles"),
    ("ps", "Films Progressive", None, "Film : Progressive – Scherzo d'un crépuscule sombre"),
    ("g1", "Gun Gale Online (saison 1)", 12, "GGO ép. {}"),
    ("g2", "Gun Gale Online (saison 2)", 12, "GGO II ép. {}"),
]
NON_CHRONO = ["Films Progressive", "Gun Gale Online (saison 1)", "Gun Gale Online (saison 2)"]
ARCS = {
    "s1": [(1, 14, "Aincrad"), (15, 25, "Fairy Dance")],
    "s2": [(1, 14, "Phantom Bullet"), (15, 17, "Calibur"), (18, 24, "Mother's Rosario")],
    "os": "Ordinal Scale", "al": [(1, 12, "Alicization – Beginning"), (13, 24, "Alicization – Uprising")],
    "wu": "War of Underworld", "pa": "Progressive", "ps": "Progressive",
    "g1": "Squad Jam (Gun Gale Online)", "g2": "Squad Jam (Gun Gale Online)",
}
ARC_ORDER = ["Aincrad", "Fairy Dance", "Phantom Bullet", "Calibur", "Mother's Rosario", "Ordinal Scale",
             "Alicization – Beginning", "Alicization – Uprising", "War of Underworld", "Progressive",
             "Squad Jam (Gun Gale Online)"]
STATUS = {"V": "Vivant", "M": "Mort", "I": "Inconnu"}
WORK_BY_CODE = {w[0]: w for w in WORKS}


def label(code):
    if ":" in code:
        w, n = code.split(":")
        return WORK_BY_CODE[w][3].format(int(n))
    return WORK_BY_CODE[code][3]


def arc_of(code):
    w = code.split(":")[0]
    a = ARCS[w]
    if isinstance(a, str):
        return a
    n = int(code.split(":")[1])
    for lo, hi, name in a:
        if lo <= n <= hi:
            return name
    raise ValueError(code)


def split(s):
    return [x.strip() for x in s.split(",") if x.strip()]


def status_timeline(spec):
    parts = spec.split(">")
    if len(parts) == 1:
        return STATUS[parts[0]], None
    steps = [{"value": STATUS[parts[0]]}]
    for p in parts[1:]:
        v, frm = p.split("@")
        steps.append({"value": STATUS[v], "from": label(frm)})
    return steps[-1]["value"], steps


def order():
    o = {}
    for code, group, n, lab in WORKS:
        items = [lab.format(i) for i in range(1, n + 1)] if n else [lab]
        o.setdefault(group, []).extend(items)
    return o


FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme, Femme ou Inconnu (créatures)."},
    "nature": {"header": "Nature", "fonction": "Classique", "columnWidth": "small", "description": "Humain (personne réelle), IA (programme ou PNJ), Fluctlight artificiel (âme née dans l'Underworld) ou Créature."},
    "worlds": {"header": "Mondes", "fonction": "Multivalue", "description": "Mondes où le perso apparaît : SAO, ALO, GGO, Ordinal Scale, Underworld, Monde réel. Orange si au moins un monde est commun."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Guildes, escouades, races d'ALO, ordres et organisations. « Aucune » sinon. Orange si une affiliation est commune."},
    "weapon": {"header": "Arme", "fonction": "Classique", "description": "Arme principale (ou « Aucune »)."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium", "order": None,
                        "nonChronologicalGroups": NON_CHRONO,
                        "description": "Épisode ou film où le perso apparaît pour la 1ʳᵉ fois à l'écran (caméos compris), dans l'ordre de sortie de la série principale. Les films Progressive et Gun Gale Online sont à part (hors chronologie) dans « Qu'as-tu déjà vu ? »."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant ou Mort (mort réelle, ou disparition de l'âme dans l'Underworld). Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"], "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Vrais noms, pseudos et titres, utilisés pour la recherche."},
    "role": {"header": "Rôle", "fonction": "Indice", "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "skill": {"header": "Capacité", "fonction": "Indice", "hint": {"prompt": "Arme ou capacité", "icon": "FaShieldAlt", "order": 2}},
    "arc": {"header": "Arc", "fonction": "Indice", "hint": {"prompt": "Arc de sa 1ʳᵉ apparition", "icon": "FaBookOpen", "order": 3}, "order": ARC_ORDER},
}


def rows():
    for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        cells = line.split("|")
        assert len(cells) == 14, (len(cells), line)
        yield cells


def build():
    chars = []
    for (cid, name, aliases, gender, nature, worlds, aff, weapon, first, status, diff, role, skill, _img) in rows():
        c = {"id": cid, "name": name}
        if aliases:
            c["aliases"] = split(aliases)
        c["gender"] = gender
        c["nature"] = nature
        c["worlds"] = split(worlds)
        c["affiliation"] = split(aff) or ["Aucune"]
        c["weapon"] = weapon
        c["firstAppearance"] = label(first)
        c["status"], st = status_timeline(status)
        if st:
            c["statusTimeline"] = st
        c["difficulty"] = diff
        c["role"] = role
        c["skill"] = skill
        c["arc"] = arc_of(first)
        chars.append(c)
    ids = [c["id"] for c in chars]
    assert len(ids) == len(set(ids))
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = order()
    flat = [x for v in fm["firstAppearance"]["order"].values() for x in v]
    for c in chars:
        assert c["firstAppearance"] in flat, c
        for s in c.get("statusTimeline", [])[1:]:
            assert s["from"] in flat, c
    prev = {k: round(sum(1 for c in chars if c.get(k)) / len(chars), 3) for k in fm}
    data = {"id": UID, "name": "Sword Art Online", "category": "anime", "hintInterval": 5,
            "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    missing = [i for i in ids if not os.path.exists(os.path.join(IMG_DIR, i + ".webp"))]
    print(len(chars), "persos →", DATA, "| sans image :", missing)


def images(src):
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    over = json.load(open(os.path.join(HERE, "crop-overrides.json"), encoding="utf-8"))
    for cells in rows():
        cid = cells[0]
        im = Image.open(os.path.join(src, cid + ".webp")).convert("RGB")
        w, h = im.size
        if cid in over:
            cx, cy, z = over[cid]
            s = int(min(w, h) * z)
            x, y = int(cx * w - s / 2), int(cy * h - s / 2)
        else:
            s = min(w, h)
            x, y = (w - s) // 2, 0
        x = max(0, min(w - s, x)); y = max(0, min(h - s, y))
        im.crop((x, y, x + s, y + s)).resize((400, 400), Image.LANCZOS).save(
            os.path.join(IMG_DIR, cid + ".webp"), "WEBP", quality=84)
    print("images →", IMG_DIR)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    else:
        build()
