#!/usr/bin/env python3
"""Mode « Inspiration » d'Invincible : scripts/invincible/inspirations.tsv -> data/inspirations/invincible.json
(+ CSV de revue avec --csv <chemin>). Images : public/universes/invincible/inspirations/<id perso>.webp
(couvertures sans texte de DC/Marvel Database, etc., récupérées via le navigateur)."""
import csv, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TSV = os.path.join(ROOT, "scripts", "invincible", "inspirations.tsv")
OUT = os.path.join(ROOT, "data", "inspirations", "invincible.json")
IMG = os.path.join(ROOT, "public", "universes", "invincible", "inspirations")

chars = {c["id"]: c for c in json.load(open(os.path.join(ROOT, "data", "invincible.json")))["characters"]}
entries = []
for line in open(TSV, encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip() or line.startswith("#"):
        continue
    cid, source, franchise, wiki, note = [x.strip() for x in line.split("|")]
    if cid not in chars:
        sys.exit(f"Perso inconnu dans data/invincible.json : {cid}")
    if not os.path.exists(os.path.join(IMG, f"{cid}.webp")):
        print(f"! pas d'image pour {cid}, ignoré")
        continue
    entries.append({"characterId": cid, "source": source, "franchise": franchise, "note": note})

if len({e["source"] for e in entries}) != len(entries):
    sys.exit("Un perso source est utilisé deux fois")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump(
    {"source": "Wiki de la série (amazon-invincible.fandom.com, sections Trivia « based on / parody of »)", "entries": entries},
    open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(f"{len(entries)} inspirations -> {OUT}")

if "--csv" in sys.argv:
    path = sys.argv[sys.argv.index("--csv") + 1]
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Perso affiché", "Œuvre", "Réponse (Invincible)", "Ce que dit le wiki de la série", "Difficulté du perso"])
        for e in entries:
            c = chars[e["characterId"]]
            w.writerow([e["source"], e["franchise"], c["name"], e["note"], c.get("difficulty", "")])
    print(f"CSV -> {path}")
