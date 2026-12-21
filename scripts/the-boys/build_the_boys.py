#!/usr/bin/env python3
"""Construit data/the-boys.json (séries Amazon The Boys S1–S5 + Gen V S1–S2).

Sources :
- scripts/the-boys/roster.tsv : liste des persos + valeurs FR écrites à la main (occupation, affiliation à la
  1re apparition, pouvoirs, pouvoir en détail, difficulté forcée).
- scripts/the-boys/wiki-snapshot.json : extrait du wiki the-boys.fandom.com (extract_wiki.py) : genre, espèce,
  statut, 1re apparition, épisodes vus, épisode de la mort, alias VO.
Usage : python3 scripts/the-boys/build_the_boys.py
"""
import json, os, re, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "the-boys")
DATA = os.path.join(ROOT, "data", "the-boys.json")

# Ordre de diffusion.
SEASONS = [("The Boys", 1), ("The Boys", 2), ("The Boys", 3), ("Gen V", 1), ("The Boys", 4), ("Gen V", 2), ("The Boys", 5)]


def label(e):
    show, s = SEASONS[e[0]]
    return f"{show} S{s}, ép. {e[1]}"


def group(i):
    show, s = SEASONS[i]
    return f"{show} saison {s}"


# Noms de la VF (wiki français de la série) ; le nom VO reste en alias.
VF = {"Blindspot": "Angle Mort", "Crimson Countess": "Comtesse Rouge", "Doppelganger": "Multimorphe",
      "Eagle the Archer": "Aigle l'Archer", "Frenchie": "Le Français", "Homelander": "Le Protecteur",
      "Lamplighter": "La Torche", "Little Nina": "Petite Nina", "Love Sausage": "Boudin d'Amour",
      "Mindstorm": "Mentaldroïde", "Mother's Milk": "La Crème", "Polarity": "Polarité", "Queen Maeve": "Reine Maeve",
      "Shockwave": "Onde de Choc", "Soldier Boy": "Le Petit Soldat", "Starlight": "Stella", "Tek Knight": "Tek Paladin",
      "The Deep": "L'Homme-poisson", "The Incredible Steve": "L'Incroyable Steve", "The Legend": "La Légende",
      "The TNT Twins": "Jumeaux TNT", "Translucent": "Translucide", "Susan Rayner": "Susan Raynor",
      "Greg (The Woods)": "Greg (les Bois)", "Steve (TV Series)": "Steve (Vought)", "Jeremy (Fish)": "Jeremy (poisson)",
      "Ambrosius": "Ambrosius"}
EXTRA_ALIASES = {"Golden Boy": ["Luke Riordan"], "Mother's Milk": ["MM", "Marvin Milk"], "Frenchie": ["Serge"],
                 "Starlight": ["Annie January"], "Queen Maeve": ["Maggie Shaw"], "Kimiko Miyashiro": ["Kimiko"],
                 "Hughie Campbell": ["Hughie"], "Billy Butcher": ["Butcher"], "Homelander": ["John"],
                 "Black Noir": ["Earving"], "Soldier Boy": ["Ben"], "Cipher": ["Doug Brightbill"]}
GENDER_FORCE = {"Olive": "Femme"}
GENDER = {"Male": "Homme", "Female": "Femme", "Bigender": "Fluide", "Genderfluid": "Fluide", "Male Female": "Mixte"}
ANIMALS = {"Ambrosius", "Timothy", "Lucy", "Xander", "Jeremy (Fish)", "Terror", "Jamie", "Mr. Fuzzy Buzzy"}
SUPER_ANIMALS = {"Jamie", "Mr. Fuzzy Buzzy"}
HUMAN_FORCE = {"Billy Butcher", "Hughie Campbell", "Hugh Campbell Sr.", "Ashley Barrett", "Victoria Neuman"}
SUPER_FORCE = {"Cipher"}
# Valeurs qui changent au fil de la série (sans spoiler) : (champ, [(valeur, épisode)]).
TIMELINES = {
    "Victoria Neuman": {"nature": [(["Humain"], None), (["Super"], [1, 8])], "powers": [(["Aucun"], None), (["Sang"], [1, 8])]},
    "Ashley Barrett": {"nature": [(["Humain"], None), (["Super"], [4, 8])], "powers": [(["Aucun"], None), (["Télépathie"], [6, 1])]},
    "Queen Maeve": {"nature": [(["Super"], None), (["Humain"], [2, 8])], "powers": [(["Super-force", "Invulnérabilité"], None), (["Aucun"], [2, 8])]},
}
DIFF = {"TF": "Très facile", "F": "Facile", "M": "Moyen", "D": "Difficile", "I": "Impossible"}


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def split(s):
    return [x.strip() for x in s.split(";") if x.strip()]


def auto_diff(n):
    return "TF" if n >= 25 else "F" if n >= 10 else "M" if n >= 5 else "D" if n >= 2 else "I"


def timeline(steps):
    out = []
    for v, e in steps:
        st = {"value": v if len(v) > 1 else v[0]}
        if e:
            st["from"] = label(e)
        out.append(st)
    return out


def main():
    snap = json.load(open(os.path.join(HERE, "wiki-snapshot.json"), encoding="utf-8"))
    chars = []
    for line in open(os.path.join(HERE, "roster.tsv"), encoding="utf-8"):
        if line.startswith("#") or not line.strip():
            continue
        title, occ, aff, powers, detail, diff = [x.strip() for x in line.rstrip("\n").split("|")]
        w = snap[title]
        name = VF.get(title, title)
        c = {"id": slug(name), "name": name}
        al = ([title] if title != name else []) + EXTRA_ALIASES.get(title, []) + w["aliases"][:6]
        c["aliases"] = [a for a in dict.fromkeys(al) if a.lower() != name.lower()]
        c["firstAppearance"] = label(w["first"])
        c["series"] = w["series"]
        g = re.sub(r"<br\s*/?>", " ", w["gender"]).strip()
        c["gender"] = GENDER_FORCE.get(title) or GENDER.get(g, "Inconnu")
        if title in ANIMALS:
            nature = ["Animal", "Super"] if title in SUPER_ANIMALS else ["Animal"]
        elif title in SUPER_FORCE or (title not in HUMAN_FORCE and (powers != "Aucun" or "Supe" in w["species"])):
            nature = ["Super"]
        else:
            nature = ["Humain"]
        c["nature"] = nature
        c["powers"] = split(powers)
        c["affiliation"] = split(aff) or ["Aucune"]
        st = w["status"]
        status = "Vivant" if st.startswith("Alive") else "Mort" if st.startswith("Deceased") else "Inconnu"
        c["status"] = status
        if status == "Mort":
            death = w["death"] or w["last"]
            if death and death > w["first"]:
                c["statusTimeline"] = [{"value": "Vivant"}, {"value": "Mort", "from": label(death)}]
        for field, steps in TIMELINES.get(title, {}).items():
            c[field] = steps[-1][0]
            c[field + "Timeline"] = timeline(steps)
        c["difficulty"] = DIFF[diff or auto_diff(w["episodes"])]
        c["hint1"] = occ
        c["hint2"] = detail
        chars.append(c)
    ids = [c["id"] for c in chars]
    assert len(ids) == len(set(ids)), "ids en double"

    order = {}
    for i in range(len(SEASONS)):
        order[group(i)] = [label([i, e]) for e in range(1, 9)]
    fm = {
        "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": order,
            "description": "Épisode de la 1ʳᵉ apparition à l'écran, dans l'ordre de diffusion : The Boys S1, S2, S3, Gen V S1, The Boys S4, Gen V S2, The Boys S5. ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
        "series": {"header": "Série", "fonction": "Multivalue", "columnWidth": "small",
            "description": "Série(s) où le personnage apparaît : The Boys et/ou Gen V. Orange si une série est commune."},
        "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
            "description": "Homme, Femme, Fluide (Jordan Li, Multimorphe) ou Mixte (Jumeaux TNT)."},
        "nature": {"header": "Nature", "fonction": "Multivalue", "columnWidth": "small",
            "description": "Super (doté de pouvoirs grâce au Composé V), Humain ou Animal. Les prises de V temporaires ne comptent pas. Sans spoiler : un changement n'apparaît qu'une fois l'épisode coché."},
        "powers": {"header": "Pouvoirs", "fonction": "Multivalue",
            "description": "Grandes familles de pouvoirs (Vol, Super-force, Télépathie, Feu…). « Aucun » pour un humain. Orange si au moins une famille est commune."},
        "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
            "description": "Équipe ou organisation à sa 1ʳᵉ apparition (Les Sept, Vought, The Boys, Payback, Godolkin, Les Bois, Teenage Kix…). « Aucune » sinon. Orange si une affiliation est commune."},
        "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small",
            "description": "Vivant, Mort ou Inconnu à la fin de The Boys S5. Sans spoiler : un perso mort après sa 1ʳᵉ apparition reste Vivant tant que l'épisode de sa mort n'est pas coché."},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
            "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
            "description": "Facilité à deviner le personnage (notoriété, nombre d'épisodes). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
        "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Noms VO, vrais noms et surnoms, utilisés pour la recherche."},
        "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Occupation", "icon": "FaBriefcase"},
            "description": "Occupation ou rôle du personnage à sa 1ʳᵉ apparition."},
        "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Pouvoir", "icon": "FaBolt"},
            "description": "Son pouvoir en détail (« Aucun pouvoir » pour un humain)."},
    }
    keys = list(fm)
    prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "", [])) / len(chars), 3) for k in keys}
    out = {"id": "the-boys", "name": "The Boys", "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "persos")


if __name__ == "__main__":
    main()
    import subprocess, sys
    subprocess.run([sys.executable, os.path.join(HERE, "gen-extra-fields.py")], check=True)
    subprocess.run([sys.executable, os.path.join(HERE, "..", "extra-fields", "apply.py"), "the-boys"], check=True)
