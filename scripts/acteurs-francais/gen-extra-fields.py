"""Génère scripts/extra-fields/acteurs-francais.tsv (nominations César, percée, films, international)."""
import json, os, re, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


nom = json.load(open(os.path.join(HERE, "cesar-nominations.json"), encoding="utf-8"))
films = json.load(open(os.path.join(HERE, "wikidata-films.json"), encoding="utf-8"))
qid = {}
for line in open(os.path.join(HERE, "wikidata.tsv"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    p = line.rstrip("\n").split("\t")
    qid[p[0]] = p[6]
rows = ["id\tcesarNominations\tbreakthrough\tfilms\tinternational"]
for line in open(os.path.join(HERE, "percee-international.tsv"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    name, dec, intl = line.rstrip("\n").split("\t")
    n = films.get(qid[name])
    rows.append("\t".join([slug(name), str(nom.get(name, 0)), f"Années {dec}", str(n) if n else "?", "Oui" if intl == "O" else "Non"]))
open(os.path.join(ROOT, "scripts", "extra-fields", "acteurs-francais.tsv"), "w", encoding="utf-8").write("\n".join(rows) + "\n")
print(len(rows) - 1, "acteurs")
