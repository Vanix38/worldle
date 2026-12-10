#!/usr/bin/env python3
"""Construit data/dark-souls-3.json depuis scripts/dark-souls-3/roster.txt.

Même schéma de colonnes qu'Elden Ring (futur univers commun « From Software »).
- Noms VF : succès Steam FR (boss), guides FR ; les autres sont à vérifier en jeu.
- Images : public/universes/dark-souls-3/characters/<id>.webp (prepare-images.py).
  Un perso sans image est retiré (règle Vanix).
Usage : python3 scripts/dark-souls-3/build-dark-souls-3.py [--csv chemin.csv]
"""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "dark-souls-3", "characters")

ZONES = {
    "CC": "Cimetière des Cendres", "SL": "Sanctuaire de Lige-Feu", "GM": "Grand Mur de Lothric",
    "CM": "Camp de Morts-vivants", "RS": "Route des Sacrifices", "CP": "Cathédrale des Profondeurs",
    "BF": "Bastion de Farron", "CA": "Catacombes de Carthus", "LI": "Lac incandescent",
    "IV": "Irithyll de la Vallée boréale", "DI": "Donjon d'Irithyll", "KP": "Capitale profanée",
    "AL": "Anor Londo", "CL": "Château de Lothric", "JR": "Jardin du Roi illuminé",
    "SO": "Sépultures oubliées", "GA": "Grandes Archives", "PD": "Pic du Dragon ancien",
    "FF": "Fournaise de la Première Flamme",
    "MA": "Monde peint d'Ariandel", "TL": "Tas de lie", "CE": "Cité encerclée",
}
ORDER = {
    "Jeu de base": [ZONES[k] for k in ["CC", "SL", "GM", "CM", "RS", "CP", "BF", "CA", "LI", "IV", "DI", "KP",
                                       "AL", "CL", "JR", "SO", "GA", "PD", "FF"]],
    "Ashes of Ariandel": [ZONES["MA"]],
    "The Ringed City": [ZONES["TL"], ZONES["CE"]],
}
FLAT = [z for v in ORDER.values() for z in v]
WORK_OF = {z: w for w, zs in ORDER.items() for z in zs}

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def split(v):
    return [x.strip() for x in v.split("|") if x.strip()]

chars, removed, seen = [], [], set()
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip() or line.startswith("#"):
        continue
    c = line.split(";")
    if len(c) != 13:
        sys.exit(f"Ligne invalide ({len(c)} colonnes) : {line[:60]}")
    key, name, aliases, gender, typ, species, aff, zones, combat, role, lieu, objet, diff = c
    cid = slug(name)
    if cid in seen:
        sys.exit(f"id en double : {cid}")
    seen.add(cid)
    regs = sorted({ZONES[z] for z in split(zones)}, key=FLAT.index)
    first = ZONES[split(zones)[0]]
    ch = {"id": cid, "name": name}
    en = re.sub(r"\s*\(Dark Souls III\)$", "", key)
    al = [a for a in split(aliases) if a != name]
    if en != name and en not in al:
        al.append(en)  # nom anglais
    if al:
        ch["aliases"] = al
    for k, v in [("role", role), ("place", lieu), ("item", objet)]:
        for part in re.split(r"[ ,']", name):
            if len(part) > 3 and part[0].isupper() and part.lower() not in {"dark", "souls"} and re.search(rf"\b{re.escape(part)}\b", v):
                print(f"⚠ indice {k} de {name} contient « {part} »")
    ch.update({
        "gender": gender,
        "type": typ,
        "species": split(species),
        "affiliation": split(aff),
        "region": regs,
        "combat": split(combat),
        "work": WORK_OF[first],
        "firstAppearance": first,
        "role": role,
        "place": lieu,
        "item": objet,
        "difficulty": diff,
    })
    if not os.path.exists(os.path.join(IMG, cid + ".webp")):
        removed.append(name)
        continue
    chars.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme, Aucun (créatures, entités) ou Variable (Anri, du sexe opposé au joueur)."},
    "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
             "description": "PNJ, Boss (boss et envahisseurs), ou PNJ et boss (PNJ qu'on peut aussi affronter)."},
    "species": {"header": "Espèce", "fonction": "Multivalue",
                "description": "Humain, Mort-vivant, Géant, Dragon, Divinité, Démon, Pygmée, Squelette… Orange si une espèce est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Seigneurs des Cendres, Pèlerins de Londor, Lames de la Sombrelune, Doigts de Rosaria, Veilleurs de Farron, Famille royale de Lothric, Église d'Irithyll… « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Zone", "fonction": "Multivalue",
               "description": "Zones où on le croise. Orange si une zone est commune."},
    "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
               "description": "Physique, Magie, Feu, Foudre, Ténèbres, Givre… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
    "work": {"header": "Œuvre", "fonction": "Comparaison", "columnWidth": "medium",
             "order": list(ORDER.keys()),
             "description": "Jeu de base, DLC Ashes of Ariandel ou DLC The Ringed City (d'après la 1ʳᵉ rencontre)."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium",
                        "order": ORDER,
                        "description": "Zone où on le croise pour la première fois, dans l'ordre habituel de progression (flèche avant/après)."},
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
data = {"id": "dark-souls-3", "name": "Dark Souls III", "hintInterval": 5, "fieldMapping": fieldMapping,
        "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
with open(os.path.join(ROOT, "data", "dark-souls-3.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} personnages écrits dans data/dark-souls-3.json")
if removed:
    print(f"{len(removed)} sans image retirés : {', '.join(removed)}")

if "--csv" in sys.argv:
    out = sys.argv[sys.argv.index("--csv") + 1]
    cols = ["name", "aliases", "gender", "type", "species", "affiliation", "region", "combat", "work",
            "firstAppearance", "role", "place", "item", "difficulty"]
    heads = ["Nom", "Alias", "Genre", "Type", "Espèce", "Affiliation", "Zone", "Affinité de combat", "Œuvre",
             "1re apparition", "Indice 1 Rôle", "Indice 2 Lieu", "Indice 3 Objet", "Difficulté"]
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8-sig") as f:
        f.write(";".join(heads) + "\n")
        for c in data["characters"]:
            row = [", ".join(c.get(k, [])) if isinstance(c.get(k), list) else str(c.get(k, "")) for k in cols]
            f.write(";".join(x.replace(";", ",") for x in row) + "\n")
    print("CSV :", out)
