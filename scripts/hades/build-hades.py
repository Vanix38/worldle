#!/usr/bin/env python3
"""Construit data/hades.json (Hades + Hades II) depuis scripts/hades/roster.txt.

- Images : public/universes/hades/characters/<id>.webp (portraits du wiki Fandom hades.fandom.com,
  recadrés en carré 400x400). Option --images <dossier> : copie <dossier>/<clé>.webp vers les ids.
  Un perso sans image est retiré (règle Vanix).
- Persos présents dans les deux jeux : une seule fiche, « Jeu » = Hades + Hades II, 1ʳᵉ apparition =
  Hades, et `progressAlso` = 1ʳᵉ apparition dans Hades II (réglages « Qu'as-tu déjà vu ? »).
Usage : python3 scripts/hades/build-hades.py [--images dossier] [--csv chemin.csv]
"""
import csv, json, os, re, shutil, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "hades", "characters")

FIRST1 = {"M": "Maison d'Hadès", "T": "Tartare (Hades)", "A": "Asphodèle", "E": "Élysée",
          "S": "Temple du Styx", "U": "Surface (Hades)"}
FIRST2 = {"C": "Croisée des chemins", "R": "Érèbe", "O": "Océanos", "P": "Champs des Pleurs",
          "X": "Tartare (Hades II)", "Y": "Cité d'Éphyre", "H": "Détroit de Thessalie",
          "L": "Mont Olympe", "K": "Sommet", "Z": "Épilogue (Hades II)"}
ORDER = {
    "Hades": {
        "Maison d'Hadès": ["Maison d'Hadès"],
        "Évasion": ["Tartare (Hades)", "Asphodèle", "Élysée", "Temple du Styx", "Surface (Hades)"],
    },
    "Hades II": {
        "Croisée des chemins": ["Croisée des chemins"],
        "Enfers": ["Érèbe", "Océanos", "Champs des Pleurs", "Tartare (Hades II)"],
        "Surface": ["Cité d'Éphyre", "Détroit de Thessalie", "Mont Olympe", "Sommet"],
        "Fin": ["Épilogue (Hades II)"],
    },
}
ZONES = ["Maison d'Hadès", "Tartare", "Asphodèle", "Élysée", "Temple du Styx", "Surface", "Abîme du Chaos",
         "Croisée des chemins", "Érèbe", "Océanos", "Champs des Pleurs", "Cité d'Éphyre",
         "Détroit de Thessalie", "Mont Olympe", "Sommet"]
DIFF = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def split(v):
    return [x.strip() for x in v.split("|") if x.strip()]

args = sys.argv[1:]
img_src = args[args.index("--images") + 1] if "--images" in args else None
csv_out = args[args.index("--csv") + 1] if "--csv" in args else None
os.makedirs(IMG, exist_ok=True)

chars, removed, seen = [], [], set()
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip() or line.startswith("#"):
        continue
    c = line.split(";")
    if len(c) != 14:
        sys.exit(f"Ligne invalide ({len(c)} colonnes) : {line[:60]}")
    key, name, aliases, gender, games, nature, aff, lieux, f1, f2, fonction, titre, mythe, diff = c
    cid = slug(name)
    if cid in seen:
        sys.exit(f"id en double : {cid}")
    seen.add(cid)
    if img_src and os.path.exists(os.path.join(img_src, key + ".webp")):
        shutil.copyfile(os.path.join(img_src, key + ".webp"), os.path.join(IMG, cid + ".webp"))
    game = [{"1": "Hades", "2": "Hades II"}[g] for g in split(games)]
    if ("Hades" in game) != bool(f1) or ("Hades II" in game) != bool(f2):
        sys.exit(f"1re apparition incohérente avec les jeux : {name}")
    for z in split(lieux):
        if z not in ZONES:
            sys.exit(f"Zone inconnue « {z} » ({name})")
    if diff not in DIFF:
        sys.exit(f"Difficulté inconnue ({name})")
    for label in (titre, mythe):
        for part in re.split(r"[\s'’-]+", name):
            if len(part) > 3 and part.lower() not in ("hydre", "moires") and part.lower() in label.lower():
                print(f"⚠ indice qui contient le nom ({name}) : {label}")
    ch = {"id": cid, "name": name}
    al = [a for a in split(aliases) if a != name]
    if al:
        ch["aliases"] = al
    ch.update({
        "gender": gender,
        "game": game,
        "species": split(nature),
        "affiliation": split(aff),
        "region": sorted(split(lieux), key=ZONES.index),
        "fonction": split(fonction),
        "firstAppearance": FIRST1[f1] if f1 else FIRST2[f2],
        "title": titre,
        "myth": mythe,
        "difficulty": diff,
    })
    if f1 and f2:
        ch["progressAlso"] = [FIRST2[f2]]
    if not os.path.exists(os.path.join(IMG, cid + ".webp")):
        removed.append(name)
        continue
    chars.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (Chaos, animaux, monstres, le rocher Pierrot)."},
    "game": {"header": "Jeu", "fonction": "Multivalue", "columnWidth": "medium", "order": ["Hades", "Hades II"],
             "description": "Hades (2020) et/ou Hades II (2025). Orange si le perso est dans un des deux jeux en commun."},
    "species": {"header": "Nature", "fonction": "Multivalue",
                "description": "Divinité olympienne, Divinité chthonienne, Primordial, Titan, Demi-dieu, Ombre (âme d'un mort), Mortel, Nymphe, Monstre, Animal… Orange si une nature est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Maison d'Hadès, Olympe, Croisée des chemins, Enfants de Nyx, Furies, Sœurs d'argent, Titans (camp de Cronos), Champions d'Élysée… « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Lieu", "fonction": "Multivalue",
               "description": "Zones où on le croise dans les deux jeux (Tartare existe dans les deux). Orange si une zone est commune."},
    "fonction": {"header": "Rôle en jeu", "fonction": "Multivalue",
                 "description": "Protagoniste, Bienfaits (dieux qui offrent des bienfaits), Boss, Résident (Maison d'Hadès ou Croisée des chemins), Rencontre (croisé pendant une évasion), Allié, Marchand, Familier. Orange si un rôle est commun."},
    "firstAppearance": {
        "header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium", "order": ORDER,
        "description": "Jeu puis zone où on le croise pour la première fois (Hades avant Hades II, zones dans l'ordre de l'évasion : flèche avant/après). Sert aussi aux réglages « Qu'as-tu déjà vu ? » : coche un jeu entier ou seulement les zones atteintes.",
    },
    "title": {"header": "Titre", "fonction": "Indice", "description": "Indice 1 : son titre dans le jeu.",
              "hint": {"prompt": "Titre", "icon": "FaCrown", "order": 1}},
    "myth": {"header": "Mythe", "fonction": "Indice", "description": "Indice 2 : ce que raconte la mythologie grecque (ou anecdote).",
             "hint": {"prompt": "Mythe", "icon": "FaScroll", "order": 2}},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": DIFF,
                   "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Nom anglais, surnoms et autres formes (recherche uniquement)."},
}
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "", [])) / len(chars), 3) for k in fieldMapping}
data = {"id": "hades", "name": "Hades", "category": "jeux-video", "hintInterval": 5,
        "fieldMapping": fieldMapping, "fieldPrevalence": prev, "characters": chars}
with open(os.path.join(ROOT, "data", "hades.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} persos écrits dans data/hades.json")
import subprocess
subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "extra-fields", "apply.py"), "hades"], check=True)
if removed:
    print("Retirés (pas d'image) :", ", ".join(removed))

if csv_out:
    cols = ["name", "aliases", "gender", "game", "species", "affiliation", "region", "fonction",
            "firstAppearance", "progressAlso", "title", "myth", "difficulty"]
    with open(csv_out, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Nom", "Alias", "Genre", "Jeu", "Nature", "Affiliation", "Lieu", "Rôle en jeu",
                    "1re apparition", "1re apparition Hades II", "Indice 1 Titre", "Indice 2 Mythe", "Difficulté"])
        for c in chars:
            w.writerow([" | ".join(c[k]) if isinstance(c.get(k), list) else c.get(k, "") for k in cols])
    print("CSV :", csv_out)
