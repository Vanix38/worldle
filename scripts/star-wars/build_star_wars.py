#!/usr/bin/env python3
"""Construit data/star-wars.json (films + séries live-action Star Wars).

Sources (Wookieepedia, starwars.fandom.com, lue via le navigateur du PC) :
- scripts/star-wars/appearances.json : pour chaque perso (clé = titre Wookieepedia), les œuvres
  où il est VU à l'écran (sections Appearances, hors {{Mo}}/{{1stm}}/{{Imo}}/{{Voice}}),
  dans l'ordre de sortie.
- scripts/star-wars/roster.txt : valeurs FR écrites à la main (nom VF, espèce, planète,
  affiliations, Force, statut + épisode de la mort, difficulté, indices).
Images : python3 scripts/star-wars/build_star_wars.py --images <dossier de .webp nommés par clé>
"""
import json, os, re, sys, unicodedata, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "star-wars")
DATA = os.path.join(ROOT, "data", "star-wars.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "star-wars", "characters")

FILMS = [
    ("IV", "Épisode IV – Un nouvel espoir"), ("V", "Épisode V – L'Empire contre-attaque"),
    ("VI", "Épisode VI – Le Retour du Jedi"), ("I", "Épisode I – La Menace fantôme"),
    ("II", "Épisode II – L'Attaque des clones"), ("III", "Épisode III – La Revanche des Sith"),
    ("VII", "Épisode VII – Le Réveil de la Force"), ("R1", "Rogue One"),
    ("VIII", "Épisode VIII – Les Derniers Jedi"), ("SOLO", "Solo"),
    ("IX", "Épisode IX – L'Ascension de Skywalker"),
]
# (préfixe de code, nom affiché, saison, nb épisodes) dans l'ordre de sortie
SERIES = [
    ("MA1", "The Mandalorian S1", 8), ("MA2", "The Mandalorian S2", 8), ("BB", "Le Livre de Boba Fett", 7),
    ("OW", "Obi-Wan Kenobi", 6), ("AN1", "Andor S1", 12), ("MA3", "The Mandalorian S3", 8),
    ("AH", "Ahsoka", 8), ("AC", "The Acolyte", 8), ("SC", "Skeleton Crew", 8), ("AN2", "Andor S2", 12),
]
FILM_GROUPS = [("Trilogie originale", ["IV", "V", "VI"]), ("Prélogie", ["I", "II", "III"]),
               ("Postlogie et films dérivés", ["VII", "R1", "VIII", "SOLO", "IX"])]

LABEL = dict(FILMS)
for pre, name, n in SERIES:
    for e in range(1, n + 1):
        LABEL[f"{pre}.{e}"] = f"{name}, ép. {e}"

def order():
    out = {}
    for g, codes in FILM_GROUPS:
        out[g] = [LABEL[c] for c in codes]
    for pre, name, n in SERIES:
        out[name] = [LABEL[f"{pre}.{e}"] for e in range(1, n + 1)]
    return out

RANK = {}
for i, lbl in enumerate([l for g in order().values() for l in g]):
    RANK[lbl] = i

DIFF = {"1": "Très facile", "2": "Facile", "3": "Moyen", "4": "Difficile", "5": "Impossible"}
GENDER = {"H": "Homme", "F": "Femme", "A": "Aucun"}
FORCE = {"J": "Jedi", "S": "Sith", "O": "Côté obscur", "F": "Sensible à la Force", "N": "Non sensible"}
STATUS = {"V": "Vivant", "M": "Mort", "I": "Inconnu"}
# 1ʳᵉ apparition corrigée : ajouts des éditions spéciales de 1997 ignorés, caméos douteux.
FIRST_OVERRIDE = {"Jabba Desilijic Tiure": "VI", "Boba Fett": "V", "Maz Kanata": "VII", "Tiaan Jerjerrod": "VI"}

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def timeline(spec, names):
    """« V>M@IV » → (valeur finale, chronologie ou None)."""
    parts = spec.split(">")
    steps = [{"value": names[parts[0]]}]
    for p in parts[1:]:
        v, code = p.split("@")
        if code not in LABEL:
            raise SystemExit(f"code inconnu {code} dans {spec}")
        steps.append({"value": names[v], "from": LABEL[code]})
    return steps[-1]["value"], (steps if len(steps) > 1 else None)

FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme ou Femme (programmation masculine/féminine pour les droïdes)."},
    "species": {"header": "Espèce", "fonction": "Classique",
                "description": "Humain, Droïde, Wookiee, Twi'lek, Togruta… (les clones sont Humains)."},
    "homeworld": {"header": "Planète natale", "fonction": "Classique",
                  "description": "Planète d'origine (Tatooine, Naboo, Coruscant…). « Inconnue » si l'œuvre ne le dit pas."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Camps et organisations (Ordre Jedi, Empire galactique, Alliance rebelle, Premier Ordre, Mandaloriens, Chasseurs de primes…). Orange si au moins une entrée est commune."},
    "force": {"header": "Force", "fonction": "Classique", "columnWidth": "small",
              "description": "Jedi, Sith, Côté obscur (Inquisiteurs, Chevaliers de Ren…), Sensible à la Force ou Non sensible. Sans spoiler : un changement de camp n'apparaît qu'une fois l'œuvre cochée."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small",
               "description": "Vivant, Mort ou Inconnu d'après ce qu'on voit à l'écran dans les œuvres incluses. Sans spoiler : un perso reste Vivant tant que l'œuvre de sa mort n'est pas cochée."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": None,
                        "description": "Œuvre de la 1ʳᵉ apparition à l'écran, dans l'ordre de sortie (films 1977 → 2019, puis séries 2019 → 2025). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                   "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                   "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    "aliases": {"header": "Alias", "fonction": "Recherche",
                "description": "Noms VO, vrais noms, matricules et surnoms, utilisés pour la recherche."},
    "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Occupation", "icon": "FaBriefcase"},
              "description": "Occupation ou rôle du personnage."},
    "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Lien", "icon": "FaLink"},
              "description": "Lien avec un autre personnage."},
}

def build(images=None):
    app = json.load(open(os.path.join(HERE, "appearances.json"), encoding="utf-8"))
    chars, ids = [], set()
    for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line or line.startswith("#"):
            continue
        key, name, aliases, g, sp, hw, aff, force, status, diff, occ, lien = line.split("|")
        cid = slug(name)
        if cid in ids:
            raise SystemExit(f"id en double : {cid}")
        ids.add(cid)
        first = FIRST_OVERRIDE.get(key) or (app[key][0] if app.get(key) else None)
        if not first:
            raise SystemExit(f"pas d'apparition pour {key}")
        c = {"id": cid, "name": name}
        al = [a for a in aliases.split(";") if a and a != name]
        if key not in al and key != name and len(key) < 40:
            al.append(key)
        if al:
            c["aliases"] = al
        c["firstAppearance"] = LABEL[first]
        c["gender"] = GENDER[g]
        c["species"] = sp
        c["homeworld"] = hw
        c["affiliation"] = [a for a in aff.split(";") if a]
        c["force"], ft = timeline(force, FORCE)
        if ft and all(RANK[s["from"]] > RANK[c["firstAppearance"]] for s in ft[1:]):
            c["forceTimeline"] = ft
        c["status"], st = timeline(status, STATUS)
        # Mort dans une œuvre sortie AVANT sa 1ʳᵉ apparition (ex. Bail Organa : Épisode II puis
        # Alderaan détruite dans l'Épisode IV) : la chronologie par ordre de sortie ne peut pas
        # cacher ce spoiler, on garde la valeur finale seule.
        if st and all(RANK[s["from"]] > RANK[c["firstAppearance"]] for s in st[1:]):
            c["statusTimeline"] = st
        c["difficulty"] = DIFF[diff]
        c["hint1"] = occ
        c["hint2"] = lien
        chars.append(c)
        if images:
            src = os.path.join(images, key.replace("/", "_") + ".webp")
            os.makedirs(IMG_DIR, exist_ok=True)
            shutil.copyfile(src, os.path.join(IMG_DIR, cid + ".webp"))
    chars.sort(key=lambda c: (RANK[c["firstAppearance"]], list(DIFF.values()).index(c["difficulty"])))
    fm = json.loads(json.dumps(FIELD_MAPPING))
    fm["firstAppearance"]["order"] = order()
    n = len(chars)
    prev = {k: round(sum(1 for c in chars if c.get(k)) / n, 3) for k in fm}
    out = {"id": "star-wars", "name": "Star Wars", "category": "films-series",
           "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"{n} persos → {DATA}")

if __name__ == "__main__":
    img = sys.argv[sys.argv.index("--images") + 1] if "--images" in sys.argv else None
    build(img)
    import subprocess
    subprocess.run([sys.executable, os.path.join(HERE, "gen-extra-fields.py")], check=True)
    subprocess.run([sys.executable, os.path.join(HERE, "..", "extra-fields", "apply.py"), "star-wars"], check=True)
