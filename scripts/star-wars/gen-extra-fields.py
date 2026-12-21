"""Génère scripts/extra-fields/star-wars.tsv (colonnes Arme, Ère, Apparitions).
- Arme : scripts/star-wars/armes.txt (à la main, codes S sabre laser, T arme de tir, B arme blanche, A aucune).
- Ère et Apparitions : calculées depuis appearances.json (œuvres et épisodes où le perso apparaît).
Usage : python3 scripts/star-wars/gen-extra-fields.py puis python3 scripts/extra-fields/apply.py star-wars"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_star_wars import slug, FIRST_OVERRIDE  # noqa: E402

WEAPON = {"S": "Sabre laser", "T": "Arme de tir", "B": "Arme blanche", "A": "Aucune"}
ERAS = ["Haute République", "Chute de la République", "Règne de l'Empire", "Nouvelle République", "Premier Ordre"]
ERA_OF = {"AC": 0, "I": 1, "II": 1, "III": 1, "SOLO": 2, "R1": 2, "IV": 2, "V": 2, "VI": 2, "OW": 2, "AN1": 2, "AN2": 2,
          "MA1": 3, "MA2": 3, "MA3": 3, "BB": 3, "AH": 3, "SC": 3, "VII": 4, "VIII": 4, "IX": 4}
# Ajouts des éditions spéciales (1997) ignorés, comme pour la 1ʳᵉ apparition
SKIP = {("Jabba Desilijic Tiure", "IV"), ("Boba Fett", "IV")}

app = json.load(open(os.path.join(HERE, "appearances.json"), encoding="utf-8"))
weapons = dict(l.split() for l in open(os.path.join(HERE, "armes.txt"), encoding="utf-8") if l.strip())
rows = ["id\tweapon\tera\tappearances"]
for line in open(os.path.join(HERE, "roster.txt"), encoding="utf-8"):
    if not line.strip() or line.startswith("#"):
        continue
    key, name = line.split("|")[:2]
    cid = slug(name)
    codes = [c for c in dict.fromkeys(app.get(key, [])) if (key, c) not in SKIP]
    if key in FIRST_OVERRIDE and FIRST_OVERRIDE[key] not in codes:
        codes.append(FIRST_OVERRIDE[key])
    eras = sorted({ERA_OF[c.split(".")[0]] for c in codes})
    w = ";".join(WEAPON[x] for x in weapons[cid].split(","))
    rows.append("\t".join([cid, w, ";".join(ERAS[e] for e in eras), str(len(codes))]))
open(os.path.join(HERE, "..", "extra-fields", "star-wars.tsv"), "w", encoding="utf-8").write("\n".join(rows) + "\n")
print(len(rows) - 1, "persos")
