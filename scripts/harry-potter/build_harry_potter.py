#!/usr/bin/env python3
"""Construit data/harry-potter.json (8 films Harry Potter + 3 films Les Animaux fantastiques).

Sources (harrypotter.fandom.com, lu via le navigateur intégré du PC) :
- scripts/harry-potter/roster.txt : valeurs FR écrites à la main (nom VF, alias, genre, espèce,
  affiliations, statut final, film de la mort, difficulté, occupation, lien).
- scripts/harry-potter/wiki.json : extrait du wiki (section « Appearances » = films où le perso
  apparaît, infobox blood / house).
Images : python3 scripts/harry-potter/build_harry_potter.py --images <dossier de .webp 400x400>
Usage : python3 scripts/harry-potter/build_harry_potter.py [--csv <fichier>]
"""
import csv, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "harry-potter")
DATA = os.path.join(ROOT, "data", "harry-potter.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "harry-potter", "characters")

FILMS = [
    "Harry Potter à l'école des sorciers",
    "Harry Potter et la Chambre des secrets",
    "Harry Potter et le Prisonnier d'Azkaban",
    "Harry Potter et la Coupe de feu",
    "Harry Potter et l'Ordre du phénix",
    "Harry Potter et le Prince de sang-mêlé",
    "Harry Potter et les Reliques de la Mort (1ʳᵉ partie)",
    "Harry Potter et les Reliques de la Mort (2ᵉ partie)",
    "Les Animaux fantastiques",
    "Les Crimes de Grindelwald",
    "Les Secrets de Dumbledore",
]
ORDER = {"Harry Potter": FILMS[:8], "Les Animaux fantastiques": FILMS[8:]}
DIFF = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]

# Modèles du wiki → n° de film (ordre de sortie).
CODES = [("{{PS|F", 1), ("{{COS|F", 2), ("{{POA|F", 3), ("{{GOF|F", 4), ("{{OOTP|F", 5), ("{{HBP|F", 6),
         ("{{DH|F1", 7), ("{{DH|F2", 8), ("{{FB|F", 9), ("{{COG", 10), ("{{SOD", 11)]
# Ligne ignorée : simple mention, photo, apparition possible, scène coupée, voix seule…
NOT_SEEN = re.compile(r"Mention|Name appears|Photograph|Possible|parchment|Deleted|Picture|Portrait|Cut from|newspaper|on sign|artwork|credits|Boggart|Name seen|Voice|poster|toy", re.I)
# … sauf si le perso est vraiment à l'écran (flashback, vision du miroir, fantôme).
SEEN = re.compile(r"Flashback|Vision|Ghost")
FILM_OVERRIDES = {"ariana": [8, 11], "bane": [5],  # portrait animé / centaure non nommé mais visible
                  "pettigrew": [3, 4, 5, 6, 7, 8]}  # en rat (Croûtard) dans les films 1–2 : ne pas le révéler
# Affiliations révélées en cours de route (sans spoiler) : [(film, valeurs), …], la 1ʳᵉ sans film.
AFFIL_TIMELINES = {
    "draco": [(None, ["Aucune"]), (5, ["Brigade inquisitoriale"]), (6, ["Mangemorts", "Brigade inquisitoriale"])],
    "lucius": [(None, ["Aucune"]), (4, ["Mangemorts"])],
    "queenie": [(None, ["MACUSA"]), (10, ["MACUSA", "Partisans de Grindelwald"])],
    "credence": [(None, ["Second Salem"]), (10, ["Second Salem", "Partisans de Grindelwald"])],
    "abernathy": [(None, ["MACUSA"]), (10, ["MACUSA", "Partisans de Grindelwald"])],
}

HOUSES = {"Gryffindor": "Gryffondor", "Slytherin": "Serpentard", "Ravenclaw": "Serdaigle", "Hufflepuff": "Poufsouffle"}
HOUSE_OVERRIDES = {
    "fleur": "Beauxbâtons", "gabrielle": "Beauxbâtons", "maxime": "Beauxbâtons",
    "krum": "Durmstrang", "karkaroff": "Durmstrang", "grindelwald": "Durmstrang",
    "tina": "Ilvermorny", "queenie": "Ilvermorny", "picquery": "Ilvermorny", "lally": "Ilvermorny",
    "albusseverus": "Inconnue",  # pas encore réparti dans l'épilogue du film
}
BLOOD_OVERRIDES = {"nagini": "Non-humain", "tom": "Inconnu"}

FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme (mâle ou femelle pour les créatures)."},
    "species": {"header": "Espèce", "fonction": "Multivalue", "description": "Humain, Géant, Gobelin, Vélane, Loup-garou, Elfe de maison, Centaure, Fantôme, Créature… Orange si au moins une entrée est commune."},
    "blood": {"header": "Sang", "fonction": "Classique", "description": "Statut du sang : Sang-pur, Sang-mêlé, Né-Moldu, Moldu (ou Non-Maj), Cracmol, Hybride (demi-géant, quart de Vélane…), Non-humain. « Inconnu » si le wiki ne tranche pas."},
    "house": {"header": "Maison", "fonction": "Classique", "description": "Maison de Poudlard, ou école de magie (Beauxbâtons, Durmstrang, Ilvermorny). « Aucune » pour les Moldus et créatures, « Inconnue » si jamais révélée."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Ordre du Phénix, Armée de Dumbledore, Mangemorts, Ministère de la Magie, Personnel de Poudlard, MACUSA, Partisans de Grindelwald… « Aucune » sinon. Orange si au moins une entrée est commune."},
    "films": {"header": "Films", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre de films (sur 11) où le personnage apparaît à l'écran, flashbacks compris. La flèche indique s'il en faut plus ou moins."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Inconnu à la fin des films. Sans spoiler : un perso mort après sa 1ʳᵉ apparition reste Vivant tant que le film de sa mort n'est pas coché."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": None, "description": "Film de la 1ʳᵉ apparition à l'écran, dans l'ordre de sortie. ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": DIFF, "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Noms VO, surnoms et autres noms, utilisés pour la recherche."},
    "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Occupation", "icon": "FaBriefcase"}, "description": "Occupation(s) du personnage dans les films."},
    "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Lien", "icon": "FaLink"}, "description": "Lien avec un autre personnage."},
}

def split(s):
    return [x.strip() for x in s.split("|") if x.strip()]

def rows():
    with open(os.path.join(HERE, "roster.txt"), encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            p = line.rstrip("\n").split(";")
            assert len(p) == 12, p
            yield dict(zip(["id", "wiki", "name", "aliases", "gender", "species", "affiliation", "status", "death", "difficulty", "occupation", "lien"], p))

def films_of(r, w):
    if r["id"] in FILM_OVERRIDES:
        return FILM_OVERRIDES[r["id"]]
    out = set()
    for line in w["app"]:
        n = next((n for k, n in CODES if k in line), None)
        if n is None:
            continue
        tail = line[line.find("}}") + 2:]
        if NOT_SEEN.search(tail) and not (SEEN.search(tail) and "Voice" not in tail):
            continue
        out.add(n)
    return sorted(out)

def blood_of(r, w, species):
    if r["id"] in BLOOD_OVERRIDES:
        return BLOOD_OVERRIDES[r["id"]]
    b = w["blood"]
    if "Durmstrang" in b:
        return "Sang-pur"
    if " or " in b or "possibly" in b:
        return "Inconnu"
    for k, v in [("Pure-blood", "Sang-pur"), ("Half-blood", "Sang-mêlé"), ("Muggle-born", "Né-Moldu"), ("Half-breed", "Hybride"), ("Squib", "Cracmol"), ("Muggle", "Moldu"), ("No-Maj", "Moldu")]:
        if k in b:
            return v
    if "Humain" not in species and "Fantôme" not in species:
        return "Non-humain"
    return "Inconnu"

def house_of(r, w, species, blood):
    if r["id"] in HOUSE_OVERRIDES:
        return HOUSE_OVERRIDES[r["id"]]
    for k, v in HOUSES.items():
        if f"[[{k}" in w["house"]:
            return v
    if blood in ("Moldu", "Cracmol", "Non-humain") or "Humain" not in species and "Fantôme" not in species:
        return "Aucune"
    return "Inconnue"

def build(csv_out=None):
    wiki = json.load(open(os.path.join(HERE, "wiki.json"), encoding="utf-8"))
    chars, review = [], []
    for r in rows():
        w = wiki[r["wiki"]]
        films = films_of(r, w)
        assert films, r["id"]
        first = films[0]
        species = split(r["species"])
        blood = blood_of(r, w, species)
        c = {"id": r["id"], "name": r["name"]}
        if r["aliases"]:
            c["aliases"] = split(r["aliases"])
        c["firstAppearance"] = FILMS[first - 1]
        c["gender"] = r["gender"]
        c["species"] = species
        c["blood"] = blood
        c["house"] = house_of(r, w, species, blood)
        c["affiliation"] = split(r["affiliation"])
        if r["id"] in AFFIL_TIMELINES:
            tl = AFFIL_TIMELINES[r["id"]]
            assert sorted(tl[-1][1]) == sorted(c["affiliation"]), r["id"]
            c["affiliationTimeline"] = [{"value": v} if f is None else {"value": v, "from": FILMS[f - 1]} for f, v in tl]
        c["films"] = len(films)
        c["status"] = r["status"]
        d = r["death"]
        if d and d != "pre":
            assert r["status"] == "Mort", r["id"]
            assert int(d) >= first, r["id"]
            c["statusTimeline"] = [{"value": "Vivant"}, {"value": "Mort", "from": FILMS[int(d) - 1]}]
        elif r["status"] == "Mort":
            assert d == "pre", r["id"]
        c["difficulty"] = DIFF[int(r["difficulty"]) - 1]
        c["hint1"] = ", ".join(split(r["occupation"]))
        c["hint2"] = r["lien"]
        chars.append(c)
        review.append([c["name"], " / ".join(c.get("aliases", [])), c["gender"], ", ".join(species), blood, c["house"], ", ".join(c["affiliation"]), len(films), " + ".join(str(f) for f in films), c["firstAppearance"], c["status"], FILMS[int(d) - 1] if d and d != "pre" else ("déjà mort à sa 1ʳᵉ apparition" if d == "pre" else ""), c["difficulty"], c["hint1"], c["hint2"]])
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = ORDER
    prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "", [])) / len(chars), 3) for k in fm}
    data = {"id": "harry-potter", "name": "Harry Potter", "category": "films-series", "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "persos →", DATA)
    if csv_out:
        with open(csv_out, "w", encoding="utf-8-sig", newline="") as f:
            wr = csv.writer(f, delimiter=";")
            wr.writerow(["Nom", "Alias", "Genre", "Espèce", "Sang", "Maison", "Affiliation", "Nb films", "Films (1–8 HP, 9–11 AF)", "1re apparition", "Statut final", "Mort révélée à", "Difficulté", "Indice Occupation", "Indice Lien"])
            wr.writerows(review)
        print("CSV →", csv_out)

def images(src):
    os.makedirs(IMG_DIR, exist_ok=True)
    for r in rows():
        shutil.copy(os.path.join(src, r["id"] + ".webp"), os.path.join(IMG_DIR, r["id"] + ".webp"))
    print("images →", IMG_DIR)

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--images":
        images(sys.argv[2])
    elif len(sys.argv) > 2 and sys.argv[1] == "--csv":
        build(sys.argv[2])
    else:
        build()
