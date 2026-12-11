#!/usr/bin/env python3
"""Construit data/world-of-warcraft.json (personnages majeurs de World of Warcraft, Classic → Midnight).

Sources :
- warcraft.wiki.gg (infobox Npcbox : race, faction, statut, image principale), lu via le navigateur
  du PC (le cloud n'y a pas accès) ;
- noms VF : infobulles Wowhead en français (nether.wowhead.com/tooltip/npc/<id>?locale=2).
- scripts/world-of-warcraft/roster.txt : valeurs FR écrites à la main (voir l'en-tête du fichier).

Images : python3 scripts/world-of-warcraft/build_world_of_warcraft.py --images <dossier de .webp nommés par clé>
         (clé = titre warcraft.wiki.gg, « / » remplacé par « _ »), déjà recadrées en carré.
CSV de relecture : --csv <chemin>
"""
import csv, json, os, re, shutil, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.join(ROOT, "scripts", "world-of-warcraft")
DATA = os.path.join(ROOT, "data", "world-of-warcraft.json")
IMG_DIR = os.path.join(ROOT, "public", "universes", "world-of-warcraft", "characters")

EXPANSIONS = [
    ("C", "World of Warcraft (Classic)"), ("BC", "The Burning Crusade"),
    ("W", "Wrath of the Lich King"), ("CA", "Cataclysm"), ("M", "Mists of Pandaria"),
    ("D", "Warlords of Draenor"), ("L", "Legion"), ("B", "Battle for Azeroth"),
    ("S", "Shadowlands"), ("DF", "Dragonflight"), ("T", "The War Within"), ("MN", "Midnight"),
]
LABEL = dict(EXPANSIONS)
RANK = {lbl: i for i, (_, lbl) in enumerate(EXPANSIONS)}
DIFF = {"1": "Très facile", "2": "Facile", "3": "Moyen", "4": "Difficile", "5": "Impossible"}
GENDER = {"H": "Homme", "F": "Femme", "A": "Aucun"}
FACTION = {"A": "Alliance", "H": "Horde", "N": "Neutre", "E": "Ennemi"}
STATUS = {"V": "Vivant", "M": "Mort", "MV": "Mort-vivant", "I": "Inconnu"}


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def timeline(spec, names):
    """« H>E@B » → (valeur finale, chronologie ou None)."""
    parts = spec.split(">")
    steps = [{"value": names[parts[0]]}]
    for p in parts[1:]:
        v, code = p.split("@")
        if code not in LABEL:
            raise SystemExit(f"extension inconnue {code} dans {spec}")
        steps.append({"value": names[v], "from": LABEL[code]})
    return steps[-1]["value"], (steps if len(steps) > 1 else None)


FIELD_MAPPING = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
               "description": "Homme, Femme ou Aucun (Dieux très anciens, naaru, sha, créatures sans genre)."},
    "race": {"header": "Race", "fonction": "Classique",
             "description": "Race d'origine (Humain, Orc, Elfe de la nuit, Dragon, Démon, Gardien titanesque…). Un mort-vivant garde sa race de naissance : c'est le Statut qui dit « Mort-vivant »."},
    "class": {"header": "Classe", "fonction": "Classique",
              "description": "Classe jouable qui correspond au personnage (Guerrier, Mage, Chevalier de la mort, Évocateur…). « Aucune » pour les créatures et entités."},
    "faction": {"header": "Faction", "fonction": "Classique", "columnWidth": "small",
                "description": "Alliance, Horde, Neutre ou Ennemi (adversaire des deux factions). Sans spoiler : un changement de camp n'apparaît qu'une fois l'extension cochée."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue",
                    "description": "Groupes et organisations (Kirin Tor, Fléau, Légion ardente, Chevaliers de la Lame d'ébène, vols draconiques…). Orange si au moins une entrée est commune."},
    "origin": {"header": "Origine", "fonction": "Classique",
               "description": "Continent ou monde d'origine (Royaumes de l'Est, Kalimdor, Norfendre, Pandarie, Draenor, Argus, Ombreterre, Néant distordant…)."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small",
               "description": "Vivant, Mort, Mort-vivant ou Inconnu, d'après l'histoire du jeu. Sans spoiler : la mort n'apparaît qu'une fois l'extension cochée."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison",
                        "order": [lbl for _, lbl in EXPANSIONS],
                        "description": "Extension où le personnage apparaît pour la première fois dans World of Warcraft (même s'il existait dans Warcraft I à III). ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                   "order": list(DIFF.values()),
                   "description": "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    "aliases": {"header": "Alias", "fonction": "Recherche",
                "description": "Noms VO, titres et surnoms, utilisés pour la recherche."},
    "hint1": {"header": "Indice 1", "fonction": "Indice", "hint": {"prompt": "Titre", "icon": "FaCrown"},
              "description": "Titre ou fonction du personnage."},
    "hint2": {"header": "Indice 2", "fonction": "Indice", "hint": {"prompt": "Rôle", "icon": "FaScroll"},
              "description": "Son rôle dans l'histoire de Warcraft."},
}

CSV_COLS = ["clé wiki", "id", "nom", "alias", "genre", "race", "classe", "faction", "affiliation",
            "origine", "statut", "1re apparition", "difficulté", "indice 1 (titre)", "indice 2 (rôle)"]


def build(images=None, csv_path=None):
    chars, ids, rows = [], set(), []
    for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
        line = line.rstrip("\n")
        if not line or line.startswith("#"):
            continue
        f = line.split("|")
        if len(f) != 14:
            raise SystemExit(f"{len(f)} champs : {line}")
        key, name, aliases, g, race, cls, fac, aff, origin, status, first, diff, title, role = f
        cid = slug(name)
        if cid in ids:
            raise SystemExit(f"id en double : {cid}")
        ids.add(cid)
        c = {"id": cid, "name": name}
        al = [a for a in aliases.split(";") if a and a != name]
        if key not in al and key != name:
            al.append(key)
        if al:
            c["aliases"] = al
        c["firstAppearance"] = LABEL[first]
        c["gender"] = GENDER[g]
        c["race"] = race
        c["class"] = cls
        c["faction"], ft = timeline(fac, FACTION)
        rank0 = RANK[c["firstAppearance"]]
        # Changement de camp dans l'extension de la 1ʳᵉ apparition : on ne peut pas le cacher, valeur finale seule.
        if ft and all(RANK[s["from"]] > rank0 for s in ft[1:]):
            c["factionTimeline"] = ft
        c["affiliation"] = [a for a in aff.split(";") if a]
        c["origin"] = origin
        c["status"], st = timeline(status, STATUS)
        if st and all(RANK[s["from"]] > rank0 for s in st[1:]):
            c["statusTimeline"] = st
        c["difficulty"] = DIFF[diff]
        c["hint1"] = title
        c["hint2"] = role
        if images:
            src = os.path.join(images, key.replace("/", "_") + ".webp")
            if not os.path.exists(src):
                print(f"pas d'image, retiré : {key}")
                ids.discard(cid)
                continue
            os.makedirs(IMG_DIR, exist_ok=True)
            shutil.copyfile(src, os.path.join(IMG_DIR, cid + ".webp"))
        chars.append(c)
        rows.append([key, cid, name, "; ".join(c.get("aliases", [])), c["gender"], race, cls,
                     " > ".join(s["value"] + (f" ({s['from']})" if "from" in s else "") for s in ft) if ft else c["faction"],
                     "; ".join(c["affiliation"]), origin,
                     " > ".join(s["value"] + (f" ({s['from']})" if "from" in s else "") for s in st) if st else c["status"],
                     c["firstAppearance"], c["difficulty"], title, role])
    chars.sort(key=lambda c: (RANK[c["firstAppearance"]], list(DIFF.values()).index(c["difficulty"]), c["name"]))
    fm = json.loads(json.dumps(FIELD_MAPPING))
    n = len(chars)
    prev = {k: round(sum(1 for c in chars if c.get(k)) / n, 3) for k in fm}
    out = {"id": "world-of-warcraft", "name": "World of Warcraft", "category": "jeux-video",
           "fieldMapping": fm, "fieldPrevalence": prev, "characters": chars}
    with open(DATA, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print(f"{n} persos → {DATA}")
    if csv_path:
        os.makedirs(os.path.dirname(csv_path), exist_ok=True)
        with open(csv_path, "w", encoding="utf-8-sig", newline="") as fh:
            w = csv.writer(fh, delimiter=";")
            w.writerow(CSV_COLS)
            w.writerows(rows)
        print(f"CSV → {csv_path}")


if __name__ == "__main__":
    img = sys.argv[sys.argv.index("--images") + 1] if "--images" in sys.argv else None
    csvp = sys.argv[sys.argv.index("--csv") + 1] if "--csv" in sys.argv else None
    build(img, csvp)
