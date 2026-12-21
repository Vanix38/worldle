"""Génère scripts/extra-fields/the-boys.tsv (colonnes Épisodes, Profession, Âge).
- Épisodes : nombre d'épisodes où le perso apparaît (wiki-snapshot.json, champ episodes).
- Profession et Âge : scripts/the-boys/profession-age.txt (à la main).
Usage : python3 scripts/the-boys/gen-extra-fields.py puis python3 scripts/extra-fields/apply.py the-boys"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_the_boys import slug, VF  # noqa: E402

JOB = {"S": "Super-héros", "E": "Étudiant", "V": "Vought", "G": "Gouvernement", "J": "Justicier", "C": "Civil",
       "K": "Criminel", "M": "Scientifique ou médecin", "P": "Enseignant", "R": "Religieux", "A": "Aucune"}
AGE = {"E": "Enfant", "J": "Jeune", "A": "Adulte", "V": "Âgé"}
snap = json.load(open(os.path.join(HERE, "wiki-snapshot.json"), encoding="utf-8"))
manual = {i: (p, a) for i, p, a in (l.split() for l in open(os.path.join(HERE, "profession-age.txt"), encoding="utf-8") if l.strip())}
rows = ["id\tepisodes\tprofession\tageGroup"]
for line in open(os.path.join(HERE, "roster.tsv"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    title = line.split("|")[0].strip()
    cid = slug(VF.get(title, title))
    p, a = manual[cid]
    rows.append("\t".join([cid, str(snap[title]["episodes"]), JOB[p], AGE[a]]))
open(os.path.join(HERE, "..", "extra-fields", "the-boys.tsv"), "w", encoding="utf-8").write("\n".join(rows) + "\n")
print(len(rows) - 1, "persos")
