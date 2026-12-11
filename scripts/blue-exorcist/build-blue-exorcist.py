#!/usr/bin/env python3
"""Construit data/blue-exorcist.json (anime Blue Exorcist, fil canon).

Portée (choix Vanix) : saison 1 épisodes 1 à 17 (les épisodes 18 à 25 et le film de 2012 sont hors canon,
la Kyoto Saga repart de l'épisode 17), puis Kyoto Saga, Shimane Illuminati Saga, Beyond the Snow Saga
et The Blue Night Saga. Numéros d'épisode du wiki (absolus) : 1–17 puis 26–73.

Sources : aonoexorcist.fandom.com (sections « Characters In Order of Appearance » des pages d'épisode,
infobox des persos). episodes.json = {nom wiki: [1ʳᵉ apparition, nb d'épisodes]} ; roster.txt = valeurs FR.
Images : python3 scripts/blue-exorcist/build-blue-exorcist.py --images <dossier raw nommé par nom wiki>.
Usage : python3 scripts/blue-exorcist/build-blue-exorcist.py
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "blue-exorcist")
DATA = os.path.join(ROOT, "data", "blue-exorcist.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "blue-exorcist", "characters")

# (groupe, n° saison, 1er ép. absolu, dernier ép. absolu, saga pour l'indice)
SEASONS = [
    ("Saison 1", 1, 1, 17, "Saison 1 : l'Académie de la Croix-Vraie"),
    ("Saison 2 – Kyoto Saga", 2, 26, 37, "Kyoto Saga : le Roi Impur"),
    ("Saison 3 – Shimane Illuminati Saga", 3, 38, 49, "Shimane Illuminati Saga"),
    ("Saison 4 – Beyond the Snow Saga", 4, 50, 61, "Beyond the Snow Saga"),
    ("Saison 5 – The Blue Night Saga", 5, 62, 73, "The Blue Night Saga"),
]
GENDER = {"H": "Homme", "F": "Femme", "I": "Inconnu"}
SPECIES = {"H": "Humain", "D": "Démon", "N": "Néphilim"}
STATUS = {"V": "Vivant", "M": "Mort", "I": "Inconnu"}
AFF = {
    "OCV": "Ordre de la Croix-Vraie", "ACV": "Académie de la Croix-Vraie", "MD": "Myōō Dharani",
    "IL": "Illuminati", "GH": "Gehenna", "GR": "Grigori", "S13": "Section 13",
    "INA": "Sanctuaire d'Inari", "GOV": "Gouvernement japonais", "KIR": "Clan Kirigakure",
}
RANK = {"EX": "Exwire", "2C": "2ᵉ classe", "1C": "1ʳᵉ classe", "AK": "Arc Knight", "PA": "Paladin",
        "HK": "Chevalier honoraire", "?": "Inconnu", "-": "Aucun"}
MEISTER = {"K": "Knight", "D": "Dragoon", "A": "Aria", "T": "Tamer", "Dr": "Doctor"}
DIFF = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]


def ep(n):
    n = int(n)
    for _, s, a, b, _ in SEASONS:
        if a <= n <= b:
            return f"S{s} · Ép. {n - a + 1}"
    raise ValueError(f"épisode hors portée : {n}")


def saga(n):
    for _, _, a, b, name in SEASONS:
        if a <= int(n) <= b:
            return name
    raise ValueError(n)


def aff(spec):
    vals = [AFF[x] for x in spec.split(",") if x and x != "-"]
    return vals or ["Aucune"]


def timeline(spec, conv):
    """« A>B@29 » → valeur finale + chronologie [{value: A}, {value: B, from: S2 · Ép. 4}]."""
    parts = spec.split(">")
    if len(parts) == 1:
        return conv(parts[0]), None
    steps = [{"value": conv(parts[0])}]
    for p in parts[1:]:
        v, frm = p.split("@")
        steps.append({"value": conv(v), "from": ep(frm)})
    return steps[-1]["value"], steps


FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme, Femme ou Inconnu (certains démons)."},
    "species": {"header": "Espèce", "fonction": "Classique", "columnWidth": "small", "description": "Humain, Démon ou Néphilim (enfant d'un démon et d'un humain). Sans spoiler : une origine démoniaque révélée tard n'apparaît qu'une fois l'épisode coché."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Ordre de la Croix-Vraie, Académie de la Croix-Vraie, Myōō Dharani, Illuminati, Gehenna, Grigori, Section 13… « Aucune » sinon. Orange si une affiliation est commune. Sans spoiler : les trahisons n'apparaissent qu'une fois l'épisode coché."},
    "rank": {"header": "Rang", "fonction": "Classique", "description": "Rang d'exorciste dans l'Ordre : Exwire, 2ᵉ classe, 1ʳᵉ classe, Arc Knight, Paladin, Chevalier honoraire. « Inconnu » pour un exorciste sans rang précisé, « Aucun » pour les non-exorcistes."},
    "meister": {"header": "Meister", "fonction": "Multivalue", "description": "Qualifications d'exorciste : Knight (épée), Dragoon (armes à feu), Aria (versets fatals), Tamer (invocation), Doctor (soins). « Aucun » sinon. Orange si au moins un Meister est commun."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium", "order": None, "description": "Épisode de l'anime où le perso apparaît pour la 1ʳᵉ fois à l'écran (flashbacks compris). Saison 1 = épisodes 1 à 17 (la suite canon), puis Kyoto, Shimane, Snow et Blue Night. ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant ou Mort à la fin de The Blue Night Saga. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": DIFF, "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Surnoms et autres noms, utilisés pour la recherche."},
    "role": {"header": "Rôle", "fonction": "Indice", "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "power": {"header": "Pouvoir", "fonction": "Indice", "hint": {"prompt": "Pouvoir ou arme", "icon": "FaFire", "order": 2}},
    "saga": {"header": "Saga", "fonction": "Indice", "hint": {"prompt": "Saga de sa 1ʳᵉ apparition", "icon": "FaBookOpen", "order": 3}, "order": [s[4] for s in SEASONS]},
}


def rows():
    for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        cells = line.split("|")
        assert len(cells) == 13, (len(cells), line)
        yield cells


def build():
    eps = json.load(open(os.path.join(HERE, "episodes.json"), encoding="utf-8"))
    chars = []
    for (wiki, cid, name, aliases, gender, species, af, rank, meister, status, role, power, diff) in rows():
        first, _count = eps[wiki]
        c = {"id": cid, "name": name}
        al = [x.strip() for x in aliases.split(",") if x.strip()]
        if al:
            c["aliases"] = al
        c["gender"] = GENDER[gender]
        c["species"], t = timeline(species, lambda v: SPECIES[v])
        if t:
            c["speciesTimeline"] = t
        c["affiliation"], t = timeline(af, aff)
        if t:
            c["affiliationTimeline"] = t
        c["rank"] = RANK[rank]
        c["meister"] = [MEISTER[x] for x in meister.split(",") if x and x != "-"] or ["Aucun"]
        c["firstAppearance"] = ep(first)
        c["status"], t = timeline(status, lambda v: STATUS[v])
        if t:
            c["statusTimeline"] = t
        assert diff in DIFF, (cid, diff)
        c["difficulty"] = diff
        c["role"] = role
        c["power"] = power
        c["saga"] = saga(first)
        chars.append(c)
    ids = [c["id"] for c in chars]
    assert len(ids) == len(set(ids))
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = {g: [ep(i) for i in range(a, b + 1)] for g, _, a, b, _ in SEASONS}
    prev = {k: round(sum(1 for c in chars if c.get(k)) / len(chars), 3) for k in fm}
    data = {"id": "blue-exorcist", "name": "Blue Exorcist", "category": "anime", "hintInterval": 5,
            "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    missing = [i for i in ids if not os.path.exists(os.path.join(IMG_DIR, i + ".webp"))]
    print(len(chars), "persos →", DATA, "| sans image :", missing)


def images(src):
    """Portraits du wiki (nommés par nom wiki) → carrés 400 px (haut de l'image ; crop-overrides.json)."""
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    over = json.load(open(os.path.join(HERE, "crop-overrides.json"), encoding="utf-8"))
    for cells in rows():
        wiki, cid = cells[0], cells[1]
        im = Image.open(os.path.join(src, wiki + ".webp")).convert("RGBA")
        w, h = im.size
        if cid in over and over[cid] == "fit":
            s = max(w, h)
            bg = Image.new("RGBA", (s, s), (226, 232, 244, 255))
            bg.alpha_composite(im, ((s - w) // 2, (s - h) // 2))
        else:
            s = min(w, h)
            if cid in over:
                cx, ty, z = over[cid]
                s = int(s * z)
                x = max(0, min(w - s, int(cx * w - s / 2)))
                y = max(0, min(h - s, int(ty * h)))
            else:
                x, y = (w - s) // 2, 0 if h > w else (h - s) // 2
            bg = Image.new("RGBA", (s, s), (226, 232, 244, 255))
            bg.alpha_composite(im.crop((x, y, x + s, y + s)))
        bg.convert("RGB").resize((400, 400), Image.LANCZOS).save(os.path.join(IMG_DIR, cid + ".webp"), "WEBP", quality=84)
    print("images →", IMG_DIR)


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    else:
        build()
