#!/usr/bin/env python3
"""Construit data/demons-souls.json depuis scripts/demons-souls/roster.txt.

- Images : public/universes/demons-souls/characters/<id>.webp (prepare-images.py).
  Un perso sans image est retiré (règle Vanix).
Usage : python3 scripts/demons-souls/build-demons-souls.py [--csv chemin.csv]
"""
import csv, json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
IMG = os.path.join(ROOT, "public", "universes", "demons-souls", "characters")

WORLDS = {
    "N": "Le Nexus", "P": "Palais de Boletaria", "F": "Le Nexus",
    "1": "Palais de Boletaria", "2": "Tunnel de Rochecroc", "3": "Tour de Latria",
    "4": "Sanctuaire des tempêtes", "5": "Val fangeux",
}
WORLD_ORDER = ["Le Nexus", "Palais de Boletaria", "Tunnel de Rochecroc", "Tour de Latria",
               "Sanctuaire des tempêtes", "Val fangeux"]
STEPS = {
    "P": "Prologue", "N": "Le Nexus",
    "11": "1-1 Palais de Boletaria", "12": "1-2 Archipierre de la Phalange",
    "13": "1-3 Archipierre du Chevalier de la tour", "14": "1-4 Archipierre du Transperceur",
    "21": "2-1 Tunnel de Rochecroc", "22": "2-2 Archipierre de l'Araignée cuirassée",
    "23": "2-3 Archipierre du Rôdeur enflammé",
    "31": "3-1 Tour de Latria", "32": "3-2 Archipierre de l'Idole des fous",
    "33": "3-3 Archipierre de l'Anthropophage",
    "41": "4-1 Sanctuaire des tempêtes", "42": "4-2 Archipierre du Juge",
    "43": "4-3 Archipierre du Vieux héros",
    "51": "5-1 Val fangeux", "52": "5-2 Archipierre du Seigneur des sangsues",
    "53": "5-3 Archipierre du Colosse impur",
    "F": "Fin (sous le Nexus)",
}
ORDER = {
    "Prologue et Nexus": [STEPS["P"], STEPS["N"]],
    "Monde 1 · Palais de Boletaria": [STEPS[k] for k in ("11", "12", "13", "14")],
    "Monde 2 · Tunnel de Rochecroc": [STEPS[k] for k in ("21", "22", "23")],
    "Monde 3 · Tour de Latria": [STEPS[k] for k in ("31", "32", "33")],
    "Monde 4 · Sanctuaire des tempêtes": [STEPS[k] for k in ("41", "42", "43")],
    "Monde 5 · Val fangeux": [STEPS[k] for k in ("51", "52", "53")],
    "Fin": [STEPS["F"]],
}
FLAT = [v for g in ORDER.values() for v in g]


def slug(s):
    s = unicodedata.normalize("NFD", s.replace("œ", "oe").replace("Œ", "Oe")).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def split(v):
    return [x.strip() for x in v.split("|") if x.strip()]


def rows():
    for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line.strip() or line.startswith("#"):
            continue
        c = line.split(";")
        if len(c) != 15:
            sys.exit(f"Ligne invalide ({len(c)} colonnes) : {line[:60]}")
        yield c


if __name__ == "__main__":
    chars, removed, seen = [], [], set()
    for key, name, aliases, gender, typ, species, aff, worlds, first, combat, role, lieu, objet, diff, _img in rows():
        cid = slug(name)
        if cid in seen:
            sys.exit(f"id en double : {cid}")
        seen.add(cid)
        regs = sorted({WORLDS[w[0]] for w in split(worlds)}, key=WORLD_ORDER.index)
        ch = {"id": cid, "name": name}
        al = [a for a in split(aliases) if a != name]
        if key != name and key not in al:
            al.append(key)  # nom anglais
        if al:
            ch["aliases"] = al
        ch.update({
            "gender": gender, "type": typ, "species": split(species), "affiliation": split(aff),
            "region": regs, "combat": split(combat), "firstAppearance": STEPS[first],
            "role": role, "place": lieu, "item": objet, "difficulty": diff,
        })
        for h in ("role", "place", "item"):
            for n in [name] + al:
                if len(n) > 3 and n.lower() in ch[h].lower():
                    print(f"⚠ indice {h} de {name} contient « {n} »")
        if not os.path.exists(os.path.join(IMG, cid + ".webp")):
            removed.append(name)
            continue
        chars.append(ch)

    fieldMapping = {
        "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
                   "description": "Homme, Femme ou Aucun (démons, dragons, entités)."},
        "type": {"header": "Type", "fonction": "Classique", "columnWidth": "small",
                 "description": "PNJ, Boss, ou PNJ et boss (PNJ qu'on peut aussi affronter : Garl Vinland, Satsuki, Yurt…)."},
        "species": {"header": "Espèce", "fonction": "Multivalue",
                    "description": "Humain, Démon, Dragon, Dregling, Monumental… Orange si une espèce est commune."},
        "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                        "description": "Royaume de Boletaria, Royaume de Latria, Église de Dieu, Crocs jumeaux, Gardiens de l'Ancien, Assassins… « Aucune » sinon. Orange si une affiliation est commune."},
        "region": {"header": "Monde", "fonction": "Multivalue",
                   "description": "Mondes où on le croise (le Nexus et les 5 archipierres). Orange si un monde est commun."},
        "combat": {"header": "Affinité de combat", "fonction": "Multivalue",
                   "description": "Physique, Magie, Miracles, Feu, Poison, Saignement… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune."},
        "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium",
                            "order": ORDER,
                            "description": "Zone (archipierre) où on le croise pour la première fois, dans l'ordre des mondes 1 à 5 (flèche avant/après)."},
        "role": {"header": "Rôle", "fonction": "Indice", "description": "Indice 1 : rôle dans le jeu.",
                 "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
        "place": {"header": "Lieu", "fonction": "Indice", "description": "Indice 2 : lieu précis de la rencontre.",
                  "hint": {"prompt": "Lieu", "icon": "FaMapMarkerAlt", "order": 2}},
        "item": {"header": "Objet", "fonction": "Indice", "description": "Indice 3 : objet ou âme de démon lié au personnage.",
                 "hint": {"prompt": "Objet", "icon": "FaGem", "order": 3}},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                       "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                       "description": "Facilité à deviner le personnage (notoriété)."},
        "aliases": {"header": "Alias", "fonction": "Recherche",
                    "description": "Nom anglais, surnoms et autres formes (recherche uniquement)."},
    }
    for c in chars:
        if c["firstAppearance"] not in FLAT:
            sys.exit(f"1ʳᵉ apparition hors ordre : {c['name']}")
        if c["difficulty"] not in fieldMapping["difficulty"]["order"]:
            sys.exit(f"Difficulté inconnue : {c['name']}")
    prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "?", [])) / len(chars), 3) for k in fieldMapping}
    data = {"id": "demons-souls", "name": "Demon's Souls", "hintInterval": 5, "fieldMapping": fieldMapping,
            "fieldPrevalence": prev, "characters": sorted(chars, key=lambda c: c["name"].lower())}
    with open(os.path.join(ROOT, "data", "demons-souls.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(chars), "personnages écrits ; retirés (sans image) :", removed or "aucun")

    if "--csv" in sys.argv:
        path = sys.argv[sys.argv.index("--csv") + 1]
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["Nom", "Alias", "Genre", "Type", "Espèce", "Affiliation", "Monde", "1re apparition",
                        "Combat", "Indice rôle", "Indice lieu", "Indice objet", "Difficulté"])
            for c in data["characters"]:
                w.writerow([c["name"], " | ".join(c.get("aliases", [])), c["gender"], c["type"],
                            " | ".join(c["species"]), " | ".join(c["affiliation"]), " | ".join(c["region"]),
                            c["firstAppearance"], " | ".join(c["combat"]), c["role"], c["place"], c["item"],
                            c["difficulty"]])
        print("CSV :", path)
