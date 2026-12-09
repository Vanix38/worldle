#!/usr/bin/env python3
"""Construit data/invincible.json (série animée Amazon, saisons 1 à 4 + épisode spécial Atom Eve).

Sources :
- scripts/invincible/roster.tsv : liste des persos + valeurs FR écrites à la main (nom, alias, espèce,
  lieu, occupation, affiliations, pouvoirs, difficulté de base).
- scripts/invincible/wiki-snapshot.json : extrait du wiki de la série (amazon-invincible.fandom.com) :
  genre, statut, 1re apparition, dernier épisode vivant, nb d'épisodes, doubleur VO.
Usage : python3 scripts/invincible/build_invincible.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "invincible")
DATA = os.path.join(ROOT, "data", "invincible.json")

SPECIAL = "Spécial Atom Eve"
SEASONS = 4

def label(t):
    s, e = t
    if (s, e) == (1, 9):
        return SPECIAL
    return f"Saison {s}, Episode {e}"

def key(t):  # ordre chronologique de diffusion : l'épisode spécial est entre S1 et S2
    return (t[0], t[1])

GENDER = {"Male": "Homme", "Female": "Femme", "Male (both)": "Homme"}

# Épisode de la mort quand le « dernier épisode vivant » du wiki ne convient pas.
# None = mort avant ou pendant sa 1re apparition (statut « Mort » simple).
DEATH = {
    "Bi-Plane": None,          # lancé dans l'espace dès 1x01, cadavre en 1x04
    "Argall": None,            # tué par Thaedus il y a longtemps (flashbacks)
    "Val": (3, 7),             # tuée pendant la guerre des Invincible
    "Bryant": (2, 8),          # mort de faim dans le tombeau, cadavre en 2x08
    "Sam": (2, 2),             # cadavre retrouvé en 2x02
    "War Woman": None,         # tuée en 1x01 (l'épisode spécial est un flashback)
    "Aquarus": None,           # idem
    "Salamander": (2, 5),      # tué par Shrinking Rae (combat contre la Ligue Lézard)
}
STATUS_FORCE = {"Robot": "Vivant", "Insomniac": "Vivant", "Ka-Hor": "Mort-vivant"}
VOICE_FORCE = {"D.A. Sinclair": "Ross Marquand"}
DIFF = {"TF": "Très facile", "F": "Facile", "M": "Moyen", "D": "Difficile", "I": "Impossible"}

def split(s):
    return [x.strip() for x in s.split(";") if x.strip()]

def main():
    snap = json.load(open(os.path.join(HERE, "wiki-snapshot.json"), encoding="utf-8"))
    old = json.load(open(DATA, encoding="utf-8"))
    chars = []
    for line in open(os.path.join(HERE, "roster.tsv"), encoding="utf-8"):
        if line.startswith("#") or not line.strip():
            continue
        title, cid, name, aliases, species, home, occ, aff, faff, powers, diff = [x.strip() for x in line.rstrip("\n").split("|")]
        w = snap[title]
        fa = tuple(w["fa"])
        st = w["status"]
        if title in STATUS_FORCE:
            status = STATUS_FORCE[title]
        elif st.startswith("Alive"):
            status = "Vivant"
        elif st.startswith("Deceased"):
            status = "Mort"
        else:
            status = "Inconnu"
        c = {"id": cid, "name": name}
        al = [a for a in split(aliases) if a != name]
        if title != name and title not in al and title not in ("Mauler Twins",):
            al.append(title)
        c["aliases"] = al
        c["firstAppearance"] = label(fa)
        c["gender"] = GENDER[w["gender"]]
        c["species"] = split(species)
        c["status"] = status
        if status == "Mort":
            death = DEATH[title] if title in DEATH else (tuple(w["lastAlive"]) if w["lastAlive"] else None)
            if death and key(death) > key(fa):
                c["statusTimeline"] = [{"value": "Vivant"}, {"value": "Mort", "from": label(death)}]
        c["home"] = split(home)
        c["occupation"] = split(occ)
        c["affiliation"] = split(aff) or ["Aucune"]
        c["formerAffiliation"] = split(faff) or ["Aucune"]
        d = diff
        if d == "I" and w["episodes"] >= 3:
            d = "D"
        elif d == "D" and w["episodes"] >= 8:
            d = "M"
        c["difficulty"] = DIFF[d]
        c["hint1"] = powers
        c["hint2"] = VOICE_FORCE.get(title) or w["voice"] or "Inconnu"
        chars.append(c)

    order = {}
    for s in range(1, SEASONS + 1):
        order[f"Saison {s}"] = [f"Saison {s}, Episode {e}" for e in range(1, 9)]
        if s == 1:
            order["Épisode spécial"] = [SPECIAL]

    fm = {
        "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "order": order,
            "description": "Épisode de la 1ʳᵉ apparition dans la série animée (saisons 1 à 4 + épisode spécial Atom Eve, diffusé entre les saisons 1 et 2). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
        "gender": {"header": "Genre", "fonction": "Classique", "description": "Genre du personnage.", "columnWidth": "small"},
        "species": {"header": "Espèce", "fonction": "Multivalue", "description": "Espèce(s) du personnage. Orange si au moins une entrée est commune avec la cible."},
        "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small",
            "description": "Vivant, Mort, Mort-vivant ou Inconnu à la fin de la saison 4. Sans spoiler : un perso mort après sa 1ʳᵉ apparition reste Vivant tant que l'épisode de sa mort n'est pas coché."},
        "home": {"header": "Lieu", "fonction": "Multivalue", "description": "Planète, pays ou dimension où vit le personnage."},
        "occupation": {"header": "Occupation", "fonction": "Multivalue", "description": "Occupation(s) du personnage dans la série."},
        "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Équipe ou organisation actuelle (au moment de sa mort pour un perso mort). Orange si au moins une entrée est commune avec la cible."},
        "formerAffiliation": {"header": "Ancienne affiliation", "fonction": "Multivalue", "description": "Anciennes équipes ou organisations. Orange si au moins une entrée est commune avec la cible."},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
            "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
            "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
        "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Noms civils, noms VO et surnoms, utilisés pour la recherche."},
        "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Pouvoirs", "icon": "FaBolt"},
            "description": "Pouvoirs ou capacités principales (« Aucun » pour un civil)."},
        "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Doubleur VO", "icon": "FaMicrophone"},
            "description": "Doubleur ou doubleuse en version originale (wiki de la série). « Inconnu » si non crédité."},
    }
    keys = ["firstAppearance", "gender", "species", "status", "home", "occupation", "affiliation", "formerAffiliation", "difficulty", "aliases", "hint1", "hint2"]
    prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "", [], ["Aucune"]) or k in ("affiliation", "formerAffiliation")) / len(chars), 3) for k in keys}
    out = {"id": old["id"], "name": old["name"]}
    for k, v in old.items():
        if k not in ("characters", "fieldMapping", "fieldPrevalence", "id", "name"):
            out[k] = v
    out["fieldMapping"] = fm
    out["fieldPrevalence"] = prev
    out["characters"] = chars
    with open(DATA, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "persos")

if __name__ == "__main__":
    main()
