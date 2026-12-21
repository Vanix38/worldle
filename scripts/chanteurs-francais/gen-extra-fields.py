"""Génère scripts/extra-fields/chanteurs-francais.tsv (albums studio, instrument, premier album)."""
import json, re, unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def norm(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


data = json.loads((ROOT / "data" / "chanteurs-francais.json").read_text(encoding="utf-8"))
by_name = {c["name"]: c for c in data["characters"]}
title_to_name = {}
for l in (HERE / "roster.tsv").read_text(encoding="utf-8").splitlines():
    if l.startswith("#") or not l.strip():
        continue
    p = l.split("\t")
    title_to_name[p[1]] = p[0]
rows = ["id\tstudioAlbums\tinstrument\tfirstAlbum"]
for l in (HERE / "albums-instrument.tsv").read_text(encoding="utf-8").splitlines():
    if l.startswith("#") or not l.strip():
        continue
    title, albums, instr, first, year = l.split("\t")
    name = title_to_name.get(title)
    if name not in by_name:
        continue
    c = by_name[name]
    # Un album éponyme donnerait la réponse : on le masque.
    words = set(norm(first).split())
    names = [name] + c.get("aliases", [])
    if any(w in words for n in names for w in norm(n).split() if len(w) >= 4 or norm(n) == w):
        first = "Album à son nom"
    rows.append(f"{c['id']}\t{albums}\t{instr}\t{first} ({year})")
(ROOT / "scripts" / "extra-fields" / "chanteurs-francais.tsv").write_text("\n".join(rows) + "\n", encoding="utf-8")
print(len(rows) - 1, "chanteurs")
