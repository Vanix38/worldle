"""Génère scripts/extra-fields/humoristes-francais.tsv (révélé par, spectacles, films)."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
films = json.loads((HERE / "wikidata-films.json").read_text(encoding="utf-8"))
lines = (HERE / "roster.tsv").read_text(encoding="utf-8").splitlines()
head = lines[0].split("|")
qid = {r[0]: r[head.index("wikidata")] for r in (l.split("|") for l in lines[1:] if l.strip())}
rows = ["id\trevealedBy\tshows\tfilms"]
for l in (HERE / "revele-spectacles.tsv").read_text(encoding="utf-8").splitlines():
    if l.startswith("#") or not l.strip():
        continue
    i, rev, shows = l.split("\t")
    rows.append(f"{i}\t{rev}\t{shows}\t{films.get(qid[i], 0)}")
(ROOT / "scripts" / "extra-fields" / "humoristes-francais.tsv").write_text("\n".join(rows) + "\n", encoding="utf-8")
print(len(rows) - 1, "humoristes")
