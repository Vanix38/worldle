#!/usr/bin/env python3
"""Construit data/arcane.json (série Netflix Arcane, saisons 1 et 2).

Source : scripts/arcane/roster.tsv (valeurs FR écrites à la main, vérifiées sur arcane.fandom.com :
infobox, listes de doublage par épisode, page « List of Deaths »).
Images : python3 scripts/arcane/build_arcane.py --images <dossier images du zip wiki>
Usage : python3 scripts/arcane/build_arcane.py
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "arcane")
DATA = os.path.join(ROOT, "data", "arcane.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "arcane", "characters")

ACTS = ["I", "II", "III"]

def label(code):
    m = re.fullmatch(r"S(\d)E(\d)", code)
    s, e = int(m.group(1)), int(m.group(2))
    return f"Saison {s}, épisode {e}"

def order():
    out = {}
    for s in (1, 2):
        for a in range(3):
            out[f"Saison {s} – Acte {ACTS[a]}"] = [label(f"S{s}E{a * 3 + e}") for e in (1, 2, 3)]
    return out

def split(s):
    return [x.strip() for x in s.split("|") if x.strip()]

def rows():
    lines = open(os.path.join(HERE, "roster.tsv"), encoding="utf-8").read().splitlines()
    head = lines[0].split("\t")
    for line in lines[1:]:
        if not line.strip():
            continue
        cells = line.split("\t")
        cells += [""] * (len(head) - len(cells))
        yield dict(zip(head, cells))

FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Genre du personnage."},
    "species": {"header": "Espèce", "fonction": "Multivalue", "description": "Humain, Yordle, Vastaya… Orange si au moins une entrée est commune avec la cible."},
    "origin": {"header": "Origine", "fonction": "Classique", "description": "Ville ou pays d'où vient le personnage (Piltover, Zaun, Noxus…)."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Groupes, maisons ou organisations du personnage dans la série. Orange si au moins une entrée est commune avec la cible."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Inconnu à la fin de la saison 2. Sans spoiler : un perso mort après sa 1ʳᵉ apparition reste Vivant tant que l'épisode de sa mort n'est pas coché."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": None, "description": "Épisode de la 1ʳᵉ apparition à l'écran (flashbacks compris). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "seasons": {"header": "Saisons", "fonction": "Classique", "columnWidth": "small", "description": "Saison(s) où le perso apparaît à l'écran : Saison 1, Saison 2 ou Les deux. Les visions, illusions, flashbacks et la réalité alternative ne comptent pas."},
    "combat": {"header": "Combat", "fonction": "Multivalue", "description": "Façon de se battre : Poings, Arme à feu, Lame, Arme contondante, Explosifs, Hextech, Shimmer, Magie ou Aucun. Orange si au moins une entrée est commune."},
    "hair": {"header": "Cheveux", "fonction": "Classique", "columnWidth": "small", "description": "Couleur de cheveux (ou de pelage) la plus visible dans la série. « Chauve » sans cheveux, « Couverts » si on ne les voit jamais."},
    "episodes": {"header": "Épisodes", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre d'épisodes (sur 18) où le perso apparaît à l'écran, d'après le wiki Arcane (visions, illusions, flashbacks et réalité alternative exclus). ↑ = plus d'épisodes ; ↓ = moins."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"], "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Noms complets, surnoms et titres, utilisés pour la recherche."},
    "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Occupation", "icon": "FaBriefcase"}, "description": "Occupation(s) du personnage dans la série."},
    "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Lien", "icon": "FaLink"}, "description": "Lien avec un autre personnage de la série."},
}

def extra():
    """extra.tsv : épisodes à l'écran, cheveux et façon de combattre (arcane.fandom.com : modèles S1/S2Appearances, listes de doublage)."""
    out = {}
    for line in open(os.path.join(HERE, "extra.tsv"), encoding="utf-8").read().splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        cid, eps, hair, combat = line.split("\t")
        out[cid] = (eps.split(), hair, split(combat))
    return out

def build():
    chars = []
    ext = extra()
    for r in rows():
        c = {"id": r["id"], "name": r["name"]}
        if r["aliases"]:
            c["aliases"] = split(r["aliases"])
        c["firstAppearance"] = label(r["first"])
        c["gender"] = r["gender"]
        c["species"] = split(r["species"])
        if r["id"] == "vander":
            c["speciesTimeline"] = [{"value": ["Humain"]}, {"value": ["Humain", "Chimère"], "from": label("S2E4")}]
        c["origin"] = r["origin"]
        c["affiliation"] = split(r["affiliation"])
        c["status"] = r["status"]
        if r["timeline"]:
            steps = []
            for i, part in enumerate(r["timeline"].split(";")):
                if "@" in part:
                    v, frm = part.split("@")
                    steps.append({"value": v, "from": label(frm)})
                else:
                    steps.append({"value": part})
            assert steps[-1]["value"] == r["status"], r["id"]
            c["statusTimeline"] = steps
        eps, hair, combat = ext[r["id"]]
        seasons = {e[:2] for e in eps}
        c["seasons"] = "Les deux" if len(seasons) == 2 else ("Saison 1" if "S1" in seasons else "Saison 2")
        c["combat"] = combat
        c["hair"] = hair
        c["episodes"] = len(eps)
        c["difficulty"] = r["difficulty"]
        c["hint1"] = ", ".join(split(r["occupation"]))
        c["hint2"] = r["lien"]
        chars.append(c)
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = order()
    keys = [k for k in fm]
    prev = {k: round(sum(1 for c in chars if c.get(k)) / len(chars), 3) for k in keys}
    data = {"id": "arcane", "name": "Arcane", "category": "films-series", "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "persos →", DATA)

def images(src):
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    over = json.load(open(os.path.join(HERE, "crop-overrides.json"), encoding="utf-8")) if os.path.exists(os.path.join(HERE, "crop-overrides.json")) else {}
    for r in rows():
        fn = re.sub(r"[^A-Za-z0-9._()-]+", "_", r["image"])
        im = Image.open(os.path.join(src, fn))
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (14, 20, 22, 255))
        im = Image.alpha_composite(bg, im).convert("RGB")
        w, h = im.size
        o = over.get(r["id"], {})
        # Carré : côté = fraction de la hauteur (rendus en pied) ou du petit côté, centré sur cx, à partir de top.
        if "h" in o:
            side = int(h * o["h"])
        elif h / w > 1.3:
            side = int(h * 0.3)
        else:
            side = int(min(w, h) * o.get("zoom", 1.0))
        cx = int(w * o.get("cx", 0.5))
        top = int(h * o.get("top", 0.01 if h / w > 1.3 else 0.0)) if "top" in o or h / w > 1.3 else int((h - side) / 2)
        left = cx - side // 2
        if side <= w:
            left = max(0, min(w - side, left))
        top = max(0, min(max(0, h - side), top))
        canvas = Image.new("RGB", (side, side), (14, 20, 22))
        canvas.paste(im.crop((max(0, left), top, min(w, left + side), min(h, top + side))), (max(0, -left), 0))
        im = canvas.resize((400, 400), Image.LANCZOS)
        im.save(os.path.join(IMG_DIR, r["id"] + ".webp"), "WEBP", quality=86)
    print("images →", IMG_DIR)

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    else:
        build()
