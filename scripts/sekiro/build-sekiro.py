#!/usr/bin/env python3
"""Construit data/sekiro.json depuis scripts/sekiro/roster.txt (même schéma qu'Elden Ring).

- Images : public/universes/sekiro/characters/<id>.webp (portraits 480x650 du wiki Fandom,
  réduits à 400 px de large). Un perso sans image est retiré (règle Vanix).
- Option --images <dossier> : copie <dossier>/<clé wiki normalisée>.webp vers les ids.
Usage : python3 scripts/sekiro/build-sekiro.py [--images dossier] [--csv chemin.csv]
"""
import json, os, re, shutil, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "sekiro", "characters")

ZONES = {
    "T": "Temple délabré", "O": "Faubourgs d'Ashina", "H": "Domaine Hirata", "C": "Château d'Ashina",
    "D": "Donjon abandonné", "S": "Temple Senpou, mont Kongo", "V": "Vallée engloutie",
    "A": "Profondeurs d'Ashina", "F": "Palais de la Source",
    "P": "Prologue", "I": "Ashina envahie",
}
ORDER = {
    "Début": ["Prologue", "Temple délabré", "Faubourgs d'Ashina", "Domaine Hirata", "Château d'Ashina"],
    "Zones libres": ["Donjon abandonné", "Temple Senpou, mont Kongo", "Vallée engloutie", "Profondeurs d'Ashina"],
    "Fin du jeu": ["Ashina envahie", "Palais de la Source"],
}
FLAT = [z for g in ORDER.values() for z in g]

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def split(v):
    return [x.strip() for x in v.split("|") if x.strip()]

img_src = sys.argv[sys.argv.index("--images") + 1] if "--images" in sys.argv else None
os.makedirs(IMG, exist_ok=True)
chars, removed, seen = [], [], set()
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip() or line.startswith("#"):
        continue
    c = line.split(";")
    if len(c) != 14:
        sys.exit(f"Ligne invalide ({len(c)} colonnes) : {line[:60]}")
    key, name, aliases, gender, typ, species, aff, zones, first, combat, role, lieu, objet, diff = c
    cid = slug(name)
    if cid in seen:
        sys.exit(f"id en double : {cid}")
    seen.add(cid)
    if img_src:
        src = os.path.join(img_src, re.sub(r"[^A-Za-z0-9]+", "_", key) + ".webp")
        if os.path.exists(src):
            shutil.copyfile(src, os.path.join(IMG, cid + ".webp"))
    regs = sorted({ZONES[z] for z in split(zones)}, key=FLAT.index)
    ch = {"id": cid, "name": name}
    al = [a for a in split(aliases) if a != name]
    if key != name and key not in al:
        al.append(key)
    if al:
        ch["aliases"] = al
    for label in (role, lieu, objet):
        for part in re.split(r"[\s,'-]+", name):
            if len(part) > 3 and part.lower() not in ("dame", "général", "chef", "noble", "grand", "grande", "temple", "ashina", "lance", "lances", "sept", "élite", "ombre", "solitaire", "guerrier", "taureau", "palais", "singe", "singes", "enfant") and part.lower() in label.lower():
                print(f"⚠ indice qui contient le nom ({name}) : {label}")
    ch.update({
        "gender": gender, "type": typ, "species": split(species), "affiliation": split(aff),
        "region": regs, "combat": split(combat), "firstAppearance": ZONES[first],
        "role": role, "place": lieu, "item": objet, "difficulty": diff,
    })
    if not os.path.exists(os.path.join(IMG, cid + ".webp")):
        removed.append(name)
        continue
    chars.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (créatures, groupes)."},
    "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
             "description": "PNJ, Boss (mini-boss compris), PNJ et boss (Emma, Isshin, la Chouette) ou Protagoniste."},
    "species": {"header": "Espèce", "fonction": "Multivalue",
                "description": "Humain, Immortel, Infesté, Apparition, Singe, Taureau, Serpent, Dragon, Démon… Orange si une espèce est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Clan Ashina, Clan Hirata, Temple Senpou, Ministère de l'Intérieur, Palais de la Source, Sept lances d'Ashina… « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Zone", "fonction": "Multivalue",
               "description": "Zones où on le croise. Orange si une zone est commune."},
    "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
               "description": "Physique, Feu, Foudre, Poison, Terreur, Illusion… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium",
                        "order": ORDER, "nonChronologicalGroups": ["Zones libres"],
                        "description": "Zone où on le croise pour la première fois, dans l'ordre de progression (flèche avant/après). Les zones libres (donjon, Senpou, vallée, profondeurs) sont hors chronologie."},
    "role": {"header": "Rôle", "fonction": "Indice", "description": "Indice 1 : rôle dans le jeu.",
             "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "place": {"header": "Lieu", "fonction": "Indice", "description": "Indice 2 : lieu précis de la rencontre.",
              "hint": {"prompt": "Lieu", "icon": "FaMapMarkerAlt", "order": 2}},
    "item": {"header": "Objet", "fonction": "Indice", "description": "Indice 3 : objet ou détail lié au personnage.",
             "hint": {"prompt": "Objet", "icon": "FaGem", "order": 3}},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                   "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                   "description": "Facilité à deviner le personnage (notoriété)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Nom anglais, surnoms et autres formes (recherche uniquement)."},
}
for c in chars:
    for k in ("firstAppearance", "difficulty"):
        if c[k] not in json.dumps(fieldMapping[k]["order"], ensure_ascii=False):
            sys.exit(f"Valeur hors ordre {k}={c[k]} ({c['name']})")
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "?", [])) / len(chars), 3) for k in fieldMapping}
data = {"id": "sekiro", "name": "Sekiro: Shadows Die Twice", "hintInterval": 5, "fieldMapping": fieldMapping,
        "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
with open(os.path.join(ROOT, "data", "sekiro.json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} personnages écrits dans data/sekiro.json")
if removed:
    print(f"{len(removed)} sans image retirés : {', '.join(removed)}")

if "--csv" in sys.argv:
    out = sys.argv[sys.argv.index("--csv") + 1]
    cols = ["name", "aliases", "gender", "type", "species", "affiliation", "region", "combat",
            "firstAppearance", "role", "place", "item", "difficulty"]
    heads = ["Nom", "Alias", "Genre", "Type", "Espèce", "Affiliation", "Zone", "Affinité de combat",
             "1re apparition", "Indice 1 Rôle", "Indice 2 Lieu", "Indice 3 Objet", "Difficulté"]
    with open(out, "w", encoding="utf-8-sig") as f:
        f.write(";".join(heads) + "\n")
        for c in data["characters"]:
            f.write(";".join((", ".join(v) if isinstance(v := c.get(k, ""), list) else str(v)).replace(";", ",") for k in cols) + "\n")
    print("CSV :", out)
