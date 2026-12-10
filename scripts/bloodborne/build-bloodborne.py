#!/usr/bin/env python3
"""Construit data/bloodborne.json depuis scripts/bloodborne/roster.txt.

- Noms VF : trophées PSN officiels (boss) + soluces FR (jeuxvideo.com) ; à défaut traduction maison (voir PR).
- Images : public/universes/bloodborne/characters/<id>.webp (carrés 400 px, wiki Fandom EN).
  Un perso sans image est retiré (règle Vanix).
Usage : python3 scripts/bloodborne/build-bloodborne.py [--csv chemin.csv]
"""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "bloodborne", "characters")

ZONES = {
    "Y": "Centre de Yharnam", "R": "Rêve du chasseur", "F": "Faubourg de la Cathédrale", "V": "Vieux Yharnam",
    "H": "Hemwick Charnel Lane", "B": "Bois interdits", "J": "Yahar'gul, village invisible", "G": "Byrgenwerth",
    "C": "Château de Cainhurst", "N": "Frontière des cauchemars", "S": "Faubourg supérieur de la Cathédrale",
    "M": "Cauchemar de Mensis", "Z": "Rêve du chasseur (fin)",
    "K": "Cauchemar du chasseur", "P": "Salle de recherche", "Q": "Village de pêcheurs",
}
ORDER = {
    "Jeu de base": [ZONES[c] for c in "YRFVHBJGCNSMZ"],
    "The Old Hunters": [ZONES[c] for c in "KPQ"],
}
FLAT = ORDER["Jeu de base"] + ORDER["The Old Hunters"]
DLC = set(ORDER["The Old Hunters"])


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
        "work": "The Old Hunters" if regs[0] in DLC else "Jeu de base",
        "firstAppearance": regs[0],
        "role": role,
        "place": lieu,
        "item": objet,
        "difficulty": diff,
    })
    for k in ("role", "place", "item"):
        for part in re.split(r"[ ,']", name):
            if len(part) > 3 and part[0].isupper() and part.lower() not in {"vicaire", "reine", "père", "lady", "maître", "sainte", "homme", "vieille", "fausse", "cadet", "prêtre", "messagers", "monstre", "ombre", "nourrice", "présence", "expériences", "cerveau", "celui", "épée"} and part in ch[k]:
                sys.exit(f"L'indice {k} de {name} contient « {part} »")
    if not os.path.exists(os.path.join(IMG, cid + ".webp")):
        removed.append(name)
        continue
    chars.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (bêtes, Grands, créatures)."},
    "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
             "description": "PNJ, Boss, ou PNJ et boss (PNJ qu'on peut aussi affronter : Eileen, Djura, Alfred…)."},
    "species": {"header": "Espèce", "fonction": "Multivalue",
                "description": "Humain, Monstre (bête), Grand, Parenté, Pthumérien, Messager, Poupée… Orange si une espèce est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Église du Remède, Chœur, École de Mensis, Byrgenwerth, Vilesangs de Cainhurst, Ligue, Atelier, Rêve du chasseur… « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Zone", "fonction": "Multivalue",
               "description": "Zones où on le croise. Orange si une zone est commune."},
    "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
               "description": "Physique, Arcane, Feu, Foudre, Sang, Poison, Folie… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
    "work": {"header": "Œuvre", "fonction": "Comparaison", "columnWidth": "medium",
             "order": ["Jeu de base", "The Old Hunters"],
             "description": "Jeu de base ou DLC The Old Hunters (d'après la 1ʳᵉ rencontre)."},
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
data = {"id": "bloodborne", "name": "Bloodborne", "hintInterval": 5, "fieldMapping": fieldMapping,
        "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
with open(os.path.join(ROOT, "data", "bloodborne.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} personnages écrits dans data/bloodborne.json")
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
