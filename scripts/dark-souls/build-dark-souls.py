#!/usr/bin/env python3
"""Construit data/dark-souls.json depuis scripts/dark-souls/roster.txt (Dark Souls Remastered + DLC Artorias of the Abyss).

Même schéma de colonnes qu'Elden Ring (futur univers « From Software » commun).
- Noms VF : textes FR du jeu quand une source existe (boss, zones, serments), sinon traduction à vérifier (voir PR).
- Images : public/universes/dark-souls/characters/<id>.webp. Avec --images <dossier>, copie <clé wiki>.webp
  (images 400 px du wiki Fandom EN) vers ce dossier. Un perso sans image est retiré (règle Vanix).
- Les lignes après « ## ===== Artorias » sont du DLC : leur 1ʳᵉ apparition = 1ʳᵉ zone du DLC listée.
Usage : python3 scripts/dark-souls/build-dark-souls.py [--images dossier] [--csv chemin.csv]
"""
import json, os, re, shutil, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
UID = "dark-souls"
IMG = os.path.join(ROOT, "public", "universes", UID, "characters")

ZONES = {
    "A": "Refuge nord des Mort-vivants", "F": "Sanctuaire du Lige-feu", "B": "Village des Mort-vivants",
    "P": "Paroisse des Mort-vivants", "J": "Jardin de Noiresouche", "K": "Bassin de Noiresouche",
    "D": "Profondeurs", "H": "Hameau du Crépuscule", "G": "Grande Carcasse", "L": "Lac de cendres",
    "S": "Forteresse de Sen", "O": "Anor Londo", "W": "Monde peint d'Ariamis",
    "N": "Ruines de la Nouvelle Londo", "V": "Vallée des Drakes", "R": "Archives du Duc",
    "C": "Grotte de cristal", "T": "Catacombes", "Z": "Tombeau des Géants", "E": "Ruines démoniaques",
    "I": "Izalith la Perdue", "X": "Kiln de la Première Flamme",
    "o1": "Sanctuaire d'Oolacile", "o2": "Forêt royale", "o3": "Ville d'Oolacile", "o4": "Gouffre des Abysses",
}
BASE = [ZONES[k] for k in "A F B P J K D H G L S O W N V R C T Z E I X".split()]
DLC = [ZONES[k] for k in ("o1", "o2", "o3", "o4")]
ORDER = {"Jeu de base": BASE, "Artorias of the Abyss": DLC}
FLAT = BASE + DLC

def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

def split(v):
    return [x.strip() for x in v.split("|") if x.strip()]

img_src = sys.argv[sys.argv.index("--images") + 1] if "--images" in sys.argv else None
os.makedirs(IMG, exist_ok=True)
chars, removed, seen, dlc = [], [], set(), False
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    line = line.rstrip("\n")
    if line.startswith("## ====="):
        dlc = "Artorias" in line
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
    first = next(r for r in regs if r in DLC) if dlc else regs[0]
    ch = {"id": cid, "name": name}
    al = [a for a in split(aliases) if a != name]
    if key != name and key not in al:
        al.append(key)  # nom anglais
    if al:
        ch["aliases"] = al
    ch.update({
        "gender": gender, "type": typ, "species": split(species), "affiliation": split(aff),
        "region": regs, "combat": split(combat),
        "work": "Artorias of the Abyss" if dlc else "Jeu de base",
        "firstAppearance": first, "role": role, "place": lieu, "item": objet, "difficulty": diff,
    })
    for k in ("role", "place", "item"):
        for part in re.split(r"[ ,]+", name):
            if len(part) > 3 and part.lower() not in {"chevalier", "démon", "dragon", "seigneur", "sorcière", "marchand", "gardien"} and part.lower() in ch[k].lower():
                print(f"⚠ indice {k} de {name} contient « {part} »")
    dst = os.path.join(IMG, cid + ".webp")
    if img_src:
        src = os.path.join(img_src, key + ".webp")
        if os.path.exists(src):
            shutil.copyfile(src, dst)
    if not os.path.exists(dst):
        removed.append(name)
        continue
    chars.append(ch)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (démons, dragons, créatures)."},
    "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
             "description": "PNJ, Boss, ou PNJ et boss (PNJ qu'on peut affronter ou invoquer : Solaire, Lautrec, Patches…)."},
    "species": {"header": "Espèce", "fonction": "Multivalue",
                "description": "Humain, Mort-vivant, Dieu, Démon, Dragon, Géant, Serpent primordial, Lignée d'Izalith… Orange si une espèce est commune."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Serments (Guerrier solaire, Voie immaculée, Lame de la Lune noire, Spectre sombre…), Famille de Gwyn, Chevaliers de Gwyn, Seigneurs, Izalith, Oolacile… « Aucune » sinon. Orange si une affiliation est commune."},
    "region": {"header": "Zone", "fonction": "Multivalue",
               "description": "Zones où on le croise. Orange si une zone est commune."},
    "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
               "description": "Physique, Magie, Miracles, Pyromancie, Feu, Foudre, Ténèbres, Poison, Saignement, Malédiction… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
    "work": {"header": "Œuvre", "fonction": "Comparaison", "columnWidth": "medium",
             "order": ["Jeu de base", "Artorias of the Abyss"],
             "description": "Jeu de base ou DLC Artorias of the Abyss."},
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
data = {"id": UID, "name": "Dark Souls", "hintInterval": 5, "fieldMapping": fieldMapping,
        "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
with open(os.path.join(ROOT, "data", UID + ".json"), "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(chars)} personnages écrits dans data/{UID}.json")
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
            f.write(";".join((", ".join(c.get(k, [])) if isinstance(c.get(k), list) else str(c.get(k, ""))).replace(";", ",") for k in cols) + "\n")
    print("CSV :", out)
