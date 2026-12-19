#!/usr/bin/env python3
"""Construit data/hunger-games.json (les 6 films Hunger Games).

Sources (thehungergames.fandom.com, lu via le navigateur intégré du PC) :
- scripts/hunger-games/roster.txt : valeurs FR écrites à la main (nom VF, alias, genre, origine,
  rôles, édition des Jeux, camp, statut final, film de la mort, difficulté, occupation, lien).
- scripts/hunger-games/wiki.json : extrait du wiki (films où le perso apparaît = champ
  « movieappears » de l'infobox, fichier image utilisé).
Images : python3 scripts/hunger-games/build_hunger_games.py --images <dossier de .webp 400x400>
Usage : python3 scripts/hunger-games/build_hunger_games.py [--csv <fichier>]
"""
import csv, json, os, re, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "hunger-games")
DATA = os.path.join(ROOT, "data", "hunger-games.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "hunger-games", "characters")

FILMS = [
    "Hunger Games",
    "L'Embrasement",
    "La Révolte (1ʳᵉ partie)",
    "La Révolte (2ᵉ partie)",
    "La Ballade du serpent et de l'oiseau chanteur",
    "Lever de soleil sur la moisson",
]
ORDER = {"Saga Katniss": FILMS[:4], "Préquelles": FILMS[4:]}
DIFF = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]
# Éditions des Hunger Games où l'on a été tribut pour la 1ʳᵉ fois (ordre chronologique).
GAMES = ["10", "11", "34", "45", "49", "50", "62", "63", "64", "65", "70", "71", "74"]
DISTRICTS = [f"District {i}" for i in range(1, 14)] + ["Capitole"]

# Le wiki oublie parfois un film ou en compte un de trop (simple photo, souvenir).
FILM_OVERRIDES = {
    "venia": [1, 2],
    "mags-flanagan": [2, 6],
    "proserpina-trinket": [6],
}

FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme (Mâle pour le chat)."},
    "origin": {"header": "Origine", "fonction": "Classique", "description": "District d'origine (1 à 13) ou Capitole."},
    "role": {"header": "Rôle", "fonction": "Multivalue", "description": "Tribut, Vainqueur, Mentor, Élève (de l'Académie), Organisateur (Juges des Jeux, entraîneurs), Styliste (et équipes de préparation), Escorte, Médias, Dirigeant, Soldat, Pacificateur, Musicien (la Volée), Habitant, Animal. Orange si au moins une entrée est commune."},
    "games": {"header": "Jeux", "fonction": "Comparaison", "columnWidth": "small", "order": None, "description": "Édition des Hunger Games où le personnage a été tribut pour la 1ʳᵉ fois (« ? » = vainqueur d'une édition jamais précisée, « Aucun » = jamais tribut). ↑ = édition plus ancienne ; ↓ = plus récente."},
    "camp": {"header": "Camp", "fonction": "Classique", "columnWidth": "small", "description": "Capitole, Rébellion ou Aucun. Sans spoiler : un perso qui rejoint la rébellion reste dans son camp de départ tant que le film du ralliement n'est pas coché."},
    "films": {"header": "Films", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre de films (sur 6) où le personnage apparaît à l'écran. La flèche indique s'il en faut plus ou moins."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Inconnu à la fin des films. Sans spoiler : un perso mort après sa 1ʳᵉ apparition reste Vivant tant que le film de sa mort n'est pas coché."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": None, "description": "Film de la 1ʳᵉ apparition à l'écran, dans l'ordre de sortie (les préquelles sont sorties après). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": DIFF, "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Surnoms, noms VO et autres noms, utilisés pour la recherche."},
    "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Occupation", "icon": "FaBriefcase"}, "description": "Occupation(s) du personnage dans les films."},
    "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Lien", "icon": "FaLink"}, "description": "Lien avec un autre personnage ou fait marquant."},
}

COLS = ["id", "name", "aliases", "gender", "origin", "role", "games", "camp", "status", "death", "difficulty", "occupation", "lien"]


def split(s):
    return [x.strip() for x in s.split("|") if x.strip()]


def rows():
    with open(os.path.join(HERE, "roster.txt"), encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or not line.strip():
                continue
            p = line.rstrip("\n").split(";")
            assert len(p) == len(COLS), p
            yield dict(zip(COLS, p))


def games_label(v):
    if not v:
        return "Aucun"
    if v == "?":
        return "?"
    assert v in GAMES, v
    return f"{v}ᵉ"


def build(csv_out=None):
    wiki = json.load(open(os.path.join(HERE, "wiki.json"), encoding="utf-8"))
    chars, review, seen = [], [], set()
    for r in rows():
        assert r["id"] not in seen, r["id"]
        seen.add(r["id"])
        films = FILM_OVERRIDES.get(r["id"]) or wiki[r["id"]]["films"]
        assert films, r["id"]
        first = films[0]
        c = {"id": r["id"], "name": r["name"]}
        if r["aliases"]:
            c["aliases"] = split(r["aliases"])
        c["firstAppearance"] = FILMS[first - 1]
        assert r["gender"] in ("Homme", "Femme", "Mâle"), r["id"]
        c["gender"] = r["gender"]
        assert r["origin"] in DISTRICTS, r["id"]
        c["origin"] = r["origin"]
        c["role"] = split(r["role"])
        c["games"] = games_label(r["games"])
        # Camp : « Aucun>Rébellion@3 » = Aucun puis Rébellion à partir du film 3.
        steps = r["camp"].split(">")
        c["camp"] = steps[-1].split("@")[0]
        if len(steps) > 1:
            tl = [{"value": steps[0]}]
            for s in steps[1:]:
                v, f = s.split("@")
                assert int(f) >= first, r["id"]
                tl.append({"value": v, "from": FILMS[int(f) - 1]})
            c["campTimeline"] = tl
        for s in steps:
            assert s.split("@")[0] in ("Capitole", "Rébellion", "Aucun"), r["id"]
        c["films"] = len(films)
        assert r["status"] in ("Vivant", "Mort", "Inconnu"), r["id"]
        c["status"] = r["status"]
        d = r["death"]
        if d and d != "pre":
            assert r["status"] == "Mort", r["id"]
            assert int(d) >= first, r["id"]
            if int(d) > first:
                c["statusTimeline"] = [{"value": "Vivant"}, {"value": "Mort", "from": FILMS[int(d) - 1]}]
        elif r["status"] == "Mort":
            assert d == "pre", r["id"]
        c["difficulty"] = DIFF[int(r["difficulty"]) - 1]
        c["hint1"] = ", ".join(split(r["occupation"]))
        c["hint2"] = r["lien"]
        chars.append(c)
        review.append([c["name"], " / ".join(c.get("aliases", [])), c["gender"], c["origin"], ", ".join(c["role"]), c["games"], r["camp"], len(films), " + ".join(str(f) for f in films), c["firstAppearance"], c["status"], FILMS[int(d) - 1] if d and d != "pre" else ("déjà mort à sa 1ʳᵉ apparition" if d == "pre" else ""), c["difficulty"], c["hint1"], c["hint2"]])
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = ORDER
    fm["games"]["order"] = [f"{g}ᵉ" for g in GAMES]
    prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "", [])) / len(chars), 3) for k in fm}
    data = {"id": "hunger-games", "name": "Hunger Games", "category": "films-series", "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "persos →", DATA)
    if csv_out:
        with open(csv_out, "w", encoding="utf-8-sig", newline="") as f:
            wr = csv.writer(f, delimiter=";")
            wr.writerow(["Nom", "Alias", "Genre", "Origine", "Rôle", "Jeux", "Camp (film du changement)", "Nb films", "Films (1–4 saga, 5–6 préquelles)", "1re apparition", "Statut final", "Mort révélée à", "Difficulté", "Indice Occupation", "Indice Lien"])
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
