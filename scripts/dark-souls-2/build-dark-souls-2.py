#!/usr/bin/env python3
"""Construit data/dark-souls-2.json depuis scripts/dark-souls-2/roster.txt.

- Dark Souls II: Scholar of the First Sin + les 3 DLC (couronnes). PNJ nommés, boss nommés,
  fantômes invocables et envahisseurs nommés (pas d'ennemis génériques), même schéma qu'Elden Ring.
- Noms VF : wiki FR Dark Souls (dark-souls.fandom.com/fr) ; les autres sont traduits à la main.
- Images : public/universes/dark-souls-2/characters/<id>.webp (prepare-images.py).
  Un perso sans image est retiré.
Usage : python3 scripts/dark-souls-2/build-dark-souls-2.py [--csv chemin.csv]
"""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "dark-souls-2", "characters")

ZONES = {
    "OR": "L'Orée", "MJ": "Majula", "FG": "Forêt des Géants défunts", "TH": "Tour des Flammes de Heide",
    "QD": "Quai de la Désolation", "FO": "Forteresse oubliée", "BL": "Beffroi de la Lune", "EP": "Éminence du Péché",
    "BC": "Bosquet des Chasseurs", "PU": "Purgatoire des Morts-vivants", "VR": "Vallée des Récoltes",
    "AT": "Aiguille de Terre", "FF": "Forteresse de Fer", "TS": "Tombe des Saints", "DE": "Le Dépotoir",
    "RN": "Ravin noir", "BO": "Bois de l'Ombre", "PP": "Portes de Pharros", "TC": "Carrière de Tseldora",
    "CD": "Château de Drangleic", "GO": "Gouffre obscur millénaire", "SA": "Sanctuaire d'Amana",
    "CM": "Crypte des Morts-vivants", "FA": "Forteresse d'Aldia", "AD": "Aire du Dragon",
    "SD": "Sanctuaire draconique", "SG": "Souvenirs des Géants", "TD": "Trône du Désir",
    "SC": "Shulva, la Cité-Sanctuaire", "SR": "Sanctuaire du Dragon", "GM": "Grotte des morts", "RD": "Repos du Dragon",
    "TB": "Tour de Brume", "PF": "Passage de Fer", "SV": "Souvenir du Vieux Roi de fer",
    "EL": "Eleum Loyce la Glaciale", "LG": "Lisière gelée", "AC": "Ancien Chaos",
}
BASE = ["OR", "MJ", "FG", "TH", "QD", "FO", "BL", "EP", "BC", "PU", "VR", "AT", "FF", "TS", "DE", "RN", "BO", "PP",
        "TC", "CD", "GO", "SA", "CM", "FA", "AD", "SD", "SG", "TD"]
DLC = {
    "Couronne du Roi englouti": ["SC", "SR", "GM", "RD"],
    "Couronne du Vieux Roi de fer": ["TB", "PF", "SV"],
    "Couronne du Roi d'ivoire": ["EL", "LG", "AC"],
}
WORKS = ["Jeu de base"] + list(DLC)
ORDER = {"Jeu de base": [ZONES[z] for z in BASE]}
ORDER.update({w: [ZONES[z] for z in zs] for w, zs in DLC.items()})
FLAT = [z for w in WORKS for z in ORDER[w]]
WORK_OF = {z: w for w in WORKS for z in ORDER[w]}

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
    if len(c) != 14:
        sys.exit(f"Ligne invalide ({len(c)} colonnes) : {line[:60]}")
    key, name, aliases, gender, typ, species, aff, zones, combat, role, lieu, objet, diff, _img = c
    cid = slug(name)
    if cid in seen:
        sys.exit(f"id en double : {cid}")
    seen.add(cid)
    regs = sorted({ZONES[z] for z in split(zones)}, key=FLAT.index)
    ch = {"id": cid, "name": name}
    al = [a for a in split(aliases) if a != name]
    if key != name and key not in al and "(" not in key:
        al.append(key)  # nom anglais
    if al:
        ch["aliases"] = al
    ch.update({
        "gender": gender, "type": typ, "species": split(species), "affiliation": split(aff),
        "region": regs, "combat": split(combat), "work": WORK_OF[regs[0]], "firstAppearance": regs[0],
        "role": role, "place": lieu, "item": objet, "difficulty": diff,
    })
    low = name.lower()
    for k in ("role", "place", "item"):
        for part in re.split(r"[ ,']+", low):
            if len(part) > 3 and part not in ("dragon", "reine", "seigneur", "chevalier", "roi", "démon", "gardien", "gardiens") and part in ch[k].lower().split():
                print(f"⚠ indice {k} de {name} contient « {part} »")
    if not os.path.exists(os.path.join(IMG, cid + ".webp")):
        removed.append(name)
        continue
    chars.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (créatures, dragons, démons)."},
    "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
             "description": "PNJ (dont fantômes invocables), Boss, PNJ et boss (PNJ qu'on peut aussi affronter : Aldia, Creighton, Navlaan…) ou Envahisseur (esprit sombre nommé)."},
    "species": {"header": "Espèce", "fonction": "Multivalue",
                "description": "Humain, Géant, Dragon, Démon, Enfant des Ténèbres, Homme-scorpion, Rat, Golem… Orange si une espèce est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Royaume de Drangleic, Forteresse de Fer, Eleum Loyce, Tseldora, Mirrah, serments (Voie bleue, Sentinelles bleues, Pèlerins des Ténèbres…) ; « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Zone", "fonction": "Multivalue",
               "description": "Zones où on le croise. Orange si une zone est commune."},
    "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
               "description": "Physique, Magie, Feu, Foudre, Ténèbres, Poison, Saignement, Malédiction… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
    "work": {"header": "Œuvre", "fonction": "Comparaison", "columnWidth": "medium", "order": WORKS,
             "description": "Jeu de base (Scholar of the First Sin compris) ou l'un des 3 DLC « couronnes » (d'après la 1ʳᵉ rencontre)."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium", "order": ORDER,
                        "description": "Zone où on le croise pour la première fois, dans l'ordre habituel de progression (flèche avant/après)."},
    "role": {"header": "Rôle", "fonction": "Indice", "description": "Indice 1 : rôle dans le jeu.",
             "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "place": {"header": "Lieu", "fonction": "Indice", "description": "Indice 2 : lieu précis de la rencontre.",
              "hint": {"prompt": "Lieu", "icon": "FaMapMarkerAlt", "order": 2}},
    "item": {"header": "Objet", "fonction": "Indice", "description": "Indice 3 : objet, équipement ou âme lié au personnage.",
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
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "?", [])) / len(chars), 3) for k in fieldMapping}
data = {"id": "dark-souls-2", "name": "Dark Souls II", "hintInterval": 5, "fieldMapping": fieldMapping,
        "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
with open(os.path.join(ROOT, "data", "dark-souls-2.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} personnages écrits dans data/dark-souls-2.json")
if removed:
    print(f"{len(removed)} sans image retirés : {', '.join(removed)}")

if "--csv" in sys.argv:
    out = sys.argv[sys.argv.index("--csv") + 1]
    cols = ["name", "aliases", "gender", "type", "species", "affiliation", "region", "combat", "work",
            "firstAppearance", "role", "place", "item", "difficulty"]
    heads = ["Nom", "Alias", "Genre", "Type", "Espèce", "Affiliation", "Zone", "Affinité de combat", "Œuvre",
             "1re apparition", "Indice 1 Rôle", "Indice 2 Lieu", "Indice 3 Objet", "Difficulté"]
    with open(out, "w", encoding="utf-8-sig") as f:
        f.write(";".join(heads) + "\n")
        for c in data["characters"]:
            row = [", ".join(c.get(k, "")) if isinstance(c.get(k), list) else str(c.get(k, "")) for k in cols]
            f.write(";".join(x.replace(";", ",") for x in row) + "\n")
    print("CSV :", out)
