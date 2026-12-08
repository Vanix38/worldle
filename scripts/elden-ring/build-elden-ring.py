#!/usr/bin/env python3
"""Construit data/elden-ring.json depuis scripts/elden-ring/roster.txt.

- Noms d'objets / lieux préfixés « @ » : traduits avec noms-en-fr.json (textes du jeu FR,
  jeu de base, github.com/elden-ring-data/msg). « = » : texte FR écrit à la main (DLC).
- Images : public/universes/elden-ring/characters/<id>.webp (prepare-images.py).
  Un perso sans image est retiré (règle Vanix).
Usage : python3 scripts/elden-ring/build-elden-ring.py [--csv chemin.csv]
"""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "elden-ring", "characters")

REGIONS = {
    "N": "Nécrolimbe", "P": "Péninsule larmoyante", "T": "Bastion de la Table ronde",
    "L": "Liurnia, contrée lacustre", "C": "Caelid", "A": "Plateau Altus", "G": "Mont Gelmir",
    "Y": "Leyndell, capitale royale", "M": "Cimes des Géants", "S": "Champs enneigés consacrés",
    "H": "Arbre-Sacré de Miquella", "F": "Ruines de Farum Azula", "X": "Leyndell, capitale des cendres",
    "U1": "La Siofra et Nokron", "U2": "L'Ainsel et Nokstella", "U3": "Lac putréfié",
    "U4": "Profondeurs de Fonderacine", "U5": "Palais Mohgwyn",
    "d1": "Plaine sépulcrale", "d2": "Altus occulte", "d3": "Château noir", "d4": "Ruines antiques de Rauh",
    "d5": "Côte céruléenne", "d6": "Pic déchiqueté", "d7": "Bois abyssaux", "d8": "Enir-Ilim",
}
ORDER = {
    "Jeu de base": {
        "Surface": ["Nécrolimbe", "Péninsule larmoyante", "Bastion de la Table ronde", "Liurnia, contrée lacustre",
                    "Caelid", "Plateau Altus", "Mont Gelmir", "Leyndell, capitale royale", "Cimes des Géants",
                    "Champs enneigés consacrés", "Arbre-Sacré de Miquella", "Ruines de Farum Azula",
                    "Leyndell, capitale des cendres"],
        "Souterrains": ["La Siofra et Nokron", "L'Ainsel et Nokstella", "Lac putréfié",
                        "Profondeurs de Fonderacine", "Palais Mohgwyn"],
    },
    "Shadow of the Erdtree": ["Plaine sépulcrale", "Altus occulte", "Château noir", "Ruines antiques de Rauh",
                              "Côte céruléenne", "Pic déchiqueté", "Bois abyssaux", "Enir-Ilim"],
}
FLAT = ORDER["Jeu de base"]["Surface"] + ORDER["Jeu de base"]["Souterrains"] + ORDER["Shadow of the Erdtree"]
DLC = set(ORDER["Shadow of the Erdtree"])

names = json.load(open(os.path.join(HERE, "noms-en-fr.json"), encoding="utf-8"))
ITEMS = {}
for k in ["GoodsName.fmg", "WeaponName.fmg", "ProtectorName.fmg", "AccessoryName.fmg", "GemName.fmg", "ArtsName.fmg", "NpcName.fmg"]:
    for en, fr in names[k].items():
        ITEMS.setdefault(en, fr)
PLACES = names["PlaceName.fmg"]
untranslated = []

def tr(v, table, label):
    v = v.strip()
    if v.startswith("="):
        return v[1:].strip()
    if v.startswith("@"):
        en = v[1:].strip()
        fr = table.get(en)
        if fr is None:
            untranslated.append(f"{label}: {en}")
            return en
        return re.sub(r"\s+", " ", fr).strip()
    return v

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def split(v):
    return [x.strip() for x in v.split("|") if x.strip()]

chars, removed, csv_rows, seen = [], [], [], set()
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip() or line.startswith("#"):
        continue
    c = line.split(";")
    if len(c) != 13:
        sys.exit(f"Ligne invalide ({len(c)} colonnes) : {line[:60]}")
    key, name, aliases, gender, typ, species, aff, regions, combat, role, lieu, objet, diff = c
    cid = slug(name)
    if cid in seen:
        sys.exit(f"id en double : {cid}")
    seen.add(cid)
    regs = [REGIONS[r] for r in split(regions)]
    regs = sorted(set(regs), key=FLAT.index)
    ch = {"id": cid, "name": name}
    al = [a for a in split(aliases) if a != name]
    if key != name and key not in al:
        al.append(key)  # nom anglais
    if al:
        ch["aliases"] = al
    ch.update({
        "gender": gender,
        "type": typ,
        "species": split(species),
        "affiliation": split(aff),
        "region": regs,
        "combat": split(combat),
        "work": "Shadow of the Erdtree" if regs[0] in DLC else "Jeu de base",
        "firstAppearance": regs[0],
        "role": role,
        "place": tr(lieu, PLACES, "lieu"),
        "item": tr(objet, ITEMS, "objet"),
        "difficulty": diff,
    })
    if not os.path.exists(os.path.join(IMG, cid + ".webp")):
        removed.append(name)
        continue
    chars.append(ch)
    csv_rows.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (créatures, dragons, entités)."},
    "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
             "description": "PNJ, Boss, ou PNJ et boss (PNJ qu'on peut aussi affronter : Rennala, Millicent, Patches…)."},
    "species": {"header": "Espèce", "fonction": "Multivalue",
                "description": "Humain, Démidieu, Numen, Réprouvé, Dragon, Géant, Albinaurique, Semi-humain, Kérastien, Les Doigts… Orange si une espèce est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Table ronde, Lignée dorée, Famille royale de Caria, Manoir du volcan, Doigts sanglants, Fidèles de Miquella… « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Région", "fonction": "Multivalue",
               "description": "Régions où on le croise. Orange si une région est commune."},
    "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
               "description": "Physique, Magie, Incantations, Feu, Foudre, Givre, Saignement, Putréfaction, Sacré, Gravité, Folie, Mort, Sommeil… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
    "work": {"header": "Œuvre", "fonction": "Comparaison", "columnWidth": "medium",
             "order": ["Jeu de base", "Shadow of the Erdtree"],
             "description": "Jeu de base ou DLC Shadow of the Erdtree (d'après la 1ʳᵉ rencontre)."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium",
                        "order": ORDER, "nonChronologicalGroups": ["Souterrains"],
                        "description": "Région où on le croise pour la première fois, dans l'ordre habituel de progression (flèche avant/après). Les souterrains sont hors chronologie."},
    "role": {"header": "Rôle", "fonction": "Indice", "description": "Indice 1 : rôle dans le jeu.",
             "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "place": {"header": "Lieu", "fonction": "Indice", "description": "Indice 2 : lieu précis de la rencontre.",
              "hint": {"prompt": "Lieu", "icon": "FaMapMarkerAlt", "order": 2}},
    "item": {"header": "Objet", "fonction": "Indice", "description": "Indice 3 : objet ou souvenir lié au personnage.",
             "hint": {"prompt": "Objet", "icon": "FaGem", "order": 3}},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                   "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                   "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Nom anglais, surnoms et autres formes (recherche uniquement)."},
}
for c in chars:
    for k in ("work", "firstAppearance", "difficulty"):
        if c[k] not in json.dumps(fieldMapping[k]["order"], ensure_ascii=False):
            sys.exit(f"Valeur hors ordre {k}={c[k]} ({c['name']})")
prev = {}
for k in fieldMapping:
    n = sum(1 for c in chars if c.get(k) not in (None, "?", []))
    prev[k] = round(n / len(chars), 3)
data = {"id": "elden-ring", "name": "Elden Ring", "hintInterval": 5, "fieldMapping": fieldMapping,
        "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
with open(os.path.join(ROOT, "data", "elden-ring.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} personnages écrits dans data/elden-ring.json")
if removed:
    print(f"{len(removed)} sans image retirés : {', '.join(removed)}")
if untranslated:
    print("Non traduits :", *untranslated, sep="\n  ")

if "--csv" in sys.argv:
    out = sys.argv[sys.argv.index("--csv") + 1]
    cols = ["name", "aliases", "gender", "type", "species", "affiliation", "region", "combat", "work",
            "firstAppearance", "role", "place", "item", "difficulty"]
    heads = ["Nom", "Alias", "Genre", "Type", "Espèce", "Affiliation", "Région", "Affinité de combat", "Œuvre",
             "1re apparition", "Indice 1 Rôle", "Indice 2 Lieu", "Indice 3 Objet", "Difficulté"]
    with open(out, "w", encoding="utf-8-sig") as f:
        f.write(";".join(heads) + "\n")
        for c in data["characters"]:
            row = []
            for k in cols:
                v = c.get(k, "")
                row.append(", ".join(v) if isinstance(v, list) else str(v))
            f.write(";".join(x.replace(";", ",") for x in row) + "\n")
    print("CSV :", out)
