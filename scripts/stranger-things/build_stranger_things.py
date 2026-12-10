#!/usr/bin/env python3
"""Construit data/stranger-things.json (série Netflix Stranger Things, saisons 1 à 5).

Sources (strangerthings.fandom.com, lu via le navigateur intégré du PC) :
- scripts/stranger-things/roster.tsv : valeurs FR écrites à la main (genre, espèce, pouvoirs,
  lieu, affiliations, statut final, épisode de la mort, difficulté, occupation, lien).
- scripts/stranger-things/appearances.json : épisodes où le perso apparaît (n° global 1–42,
  négatif = flashback / archive), d'après l'infobox « Appearances » du wiki.
Images : python3 scripts/stranger-things/build_stranger_things.py --images <dossier de .webp bruts>
Usage : python3 scripts/stranger-things/build_stranger_things.py [--csv <fichier>]
"""
import csv, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "stranger-things")
DATA = os.path.join(ROOT, "data", "stranger-things.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "stranger-things", "characters")

# Épisodes par saison (numérotation globale du wiki : S1 = 1–8, S2 = 9–17, S3 = 18–25, S4 = 26–34, S5 = 35–42).
SEASONS = [(1, 1, 8), (2, 9, 17), (3, 18, 25), (4, 26, 34), (5, 35, 42)]

def season_ep(n):
    for s, a, b in SEASONS:
        if a <= n <= b:
            return s, n - a + 1
    raise ValueError(n)

def label(n):
    s, e = season_ep(n)
    return f"Saison {s}, épisode {e}"

def order():
    return {f"Saison {s}": [label(n) for n in range(a, b + 1)] for s, a, b in SEASONS}

def split(s):
    return [x.strip() for x in s.split("|") if x.strip()]

def rows():
    with open(os.path.join(HERE, "roster.tsv"), encoding="utf-8") as f:
        yield from csv.DictReader(f, delimiter="\t")

FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme. « Aucun » pour les créatures de l'Upside Down."},
    "species": {"header": "Espèce", "fonction": "Classique", "columnWidth": "small", "description": "Humain ou Créature (monstres de l'Upside Down)."},
    "powers": {"header": "Pouvoirs", "fonction": "Multivalue", "description": "Pouvoirs psychiques (Télékinésie, Télépathie, Illusions…). « Aucun » sinon. Orange si au moins un pouvoir est commun. Sans spoiler : un pouvoir obtenu en cours de série n'apparaît qu'une fois l'épisode coché."},
    "residence": {"header": "Lieu", "fonction": "Classique", "description": "Lieu de vie principal : Hawkins, Indiana (hors Hawkins), Californie, Russie, Upside Down…"},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Famille, groupe ou organisation (La Bande, Laboratoire de Hawkins, Hellfire Club, Soviétiques…). « Aucune » sinon. Orange si au moins une entrée est commune."},
    "seasons": {"header": "Saisons", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre de saisons (sur 5) où le personnage apparaît à l'écran, flashbacks compris. La flèche indique s'il en faut plus ou moins."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Inconnu à la fin de la saison 5. Sans spoiler : un perso mort après sa 1ʳᵉ apparition reste Vivant tant que l'épisode de sa mort n'est pas coché."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": None, "description": "Épisode de la 1ʳᵉ apparition à l'écran (flashbacks compris). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"], "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Noms VO, surnoms et numéros de cobaye, utilisés pour la recherche."},
    "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Occupation", "icon": "FaBriefcase"}, "description": "Occupation(s) du personnage dans la série."},
    "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Lien", "icon": "FaLink"}, "description": "Lien avec un autre personnage de la série."},
}

# Pouvoirs obtenus en cours de série : (valeur de départ, valeur finale, épisode global).
POWER_TIMELINES = {"will": (["Aucun"], ["Télékinésie"], 38)}

def build(csv_out=None):
    app = json.load(open(os.path.join(HERE, "appearances.json"), encoding="utf-8"))
    chars, review = [], []
    for r in rows():
        eps = app[r["id"]]
        allep = sorted(abs(e) for e in eps)
        first = allep[0]
        seasons = len({season_ep(e)[0] for e in allep})
        c = {"id": r["id"], "name": r["name"]}
        if r["aliases"]:
            c["aliases"] = split(r["aliases"])
        c["firstAppearance"] = label(first)
        c["gender"] = r["gender"]
        c["species"] = r["species"]
        c["powers"] = split(r["powers"])
        if r["id"] in POWER_TIMELINES:
            a, b, ep = POWER_TIMELINES[r["id"]]
            c["powers"] = b
            c["powersTimeline"] = [{"value": a}, {"value": b, "from": label(ep)}]
        c["residence"] = r["lieu"]
        c["affiliation"] = split(r["affiliation"])
        c["seasons"] = seasons
        c["status"] = r["status"]
        d = r["death"]
        if d and d != "pre":
            final = "Inconnu" if d.startswith("I") else "Mort"
            ep = int(d.lstrip("I"))
            assert final == r["status"], r["id"]
            assert ep >= first, r["id"]
            c["statusTimeline"] = [{"value": "Vivant"}, {"value": final, "from": label(ep)}]
        c["difficulty"] = r["difficulty"]
        c["hint1"] = ", ".join(split(r["occupation"]))
        c["hint2"] = r["lien"]
        chars.append(c)
        review.append([c["name"], " / ".join(c.get("aliases", [])), c["gender"], c["species"], ", ".join(c["powers"]), c["residence"], ", ".join(c["affiliation"]), seasons, c["firstAppearance"], c["status"], label(int(d.lstrip("I"))) if d and d != "pre" else ("déjà mort à sa 1ʳᵉ apparition" if d == "pre" else ""), c["difficulty"], c["hint1"], c["hint2"]])
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = order()
    prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "", [])) / len(chars), 3) for k in fm}
    data = {"id": "stranger-things", "name": "Stranger Things", "category": "films-series", "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "persos →", DATA)
    if csv_out:
        with open(csv_out, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["Nom", "Alias", "Genre", "Espèce", "Pouvoirs", "Lieu", "Affiliation", "Saisons", "1re apparition", "Statut final", "Mort révélée à", "Difficulté", "Indice Occupation", "Indice Lien"])
            w.writerows(review)
        print("CSV →", csv_out)

def images(src):
    from PIL import Image
    os.makedirs(IMG_DIR, exist_ok=True)
    p = os.path.join(HERE, "crop-overrides.json")
    over = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {}
    for r in rows():
        im = Image.open(os.path.join(src, r["id"] + ".webp")).convert("RGB")
        w, h = im.size
        o = over.get(r["id"], {})
        side = int(min(w, h) * o.get("zoom", 1.0))
        cx = int(w * o.get("cx", 0.5))
        top = int(h * o["top"]) if "top" in o else (int(h * 0.04) if h > w * 1.1 else (h - side) // 2)
        left = max(0, min(w - side, cx - side // 2))
        top = max(0, min(h - side, top))
        im = im.crop((left, top, left + side, top + side)).resize((400, 400), Image.LANCZOS)
        im.save(os.path.join(IMG_DIR, r["id"] + ".webp"), "WEBP", quality=86)
    print("images →", IMG_DIR)

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    elif len(sys.argv) > 2 and sys.argv[1] == "--csv":
        build(sys.argv[2])
    else:
        build()
