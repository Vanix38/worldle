#!/usr/bin/env python3
"""Mode « Faveur » de Hades : bienfaits.tsv -> data/faveurs/hades.json (+ icônes webp).

    python3 scripts/hades/faveur/build.py [--icons DOSSIER]

bienfaits.tsv vient du wiki anglais (hades.fandom.com, pages <Dieu>/Boons) : dieux, type, icône.
Noms FR de Hades II : noms-fr-hades-2.txt. Les noms FR de Hades 1 n'ont pas de source fiable en
ligne : ses bienfaits gardent leur nom anglais. --icons : dossier des icônes du wiki (<id>.png).
"""
import argparse
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = ROOT / "data/faveurs/hades.json"
IMAGES = ROOT / "public/universes/hades/faveurs"

# Hades 1 : ces bienfaits ont le même dessin chez les huit dieux, seule la couleur change.
# L'icône est montrée en noir et blanc : on ne pourrait pas les distinguer.
SHARED_ART_TYPES = {"Attaque", "Technique", "Lancer", "Élan", "Appel"}
ZONES_H2 = ["Érèbe", "Tartare (Hades II)", "Mont Olympe"]
ZONE_H1 = "Tartare (Hades)"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--icons", type=Path)
    args = parser.parse_args()

    universe = json.loads((ROOT / "data/hades.json").read_text(encoding="utf-8"))
    chars = {c["id"]: c for c in universe["characters"]}
    levels = universe["fieldMapping"]["difficulty"]["order"]

    def zone_h2(god: str) -> str:
        labels = [chars[god]["firstAppearance"], *chars[god].get("progressAlso", [])]
        return next(z for z in labels if z in ZONES_H2)

    boons = []
    with open(HERE / "bienfaits.tsv", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            if row["jeu"] == "Hades" and row["type"] in SHARED_ART_TYPES:
                continue
            gods = row["dieux"].split("|")
            boon = {"id": row["id"], "gods": gods, "game": row["jeu"]}
            if row["type"]:
                boon["type"] = row["type"]
            boon["name"] = row["nom_fr"] or row["nom_en"]
            if row["nom_fr"]:
                boon["en"] = row["nom_en"]
            boon["firstAppearance"] = (
                ZONE_H1 if row["jeu"] == "Hades" else max(map(zone_h2, gods), key=ZONES_H2.index)
            )
            boon["difficulty"] = max((chars[g]["difficulty"] for g in gods), key=levels.index)
            boons.append(boon)

    if args.icons:
        from PIL import Image

        IMAGES.mkdir(parents=True, exist_ok=True)
        for boon in boons:
            with Image.open(args.icons / f"{boon['id']}.png") as im:
                im.convert("RGBA").save(IMAGES / f"{boon['id']}.webp", quality=90, method=6)

    missing = [b["id"] for b in boons if not (IMAGES / f"{b['id']}.webp").exists()]
    if missing:
        sys.exit(f"Icônes manquantes : {', '.join(missing)}")
    data = {"source": "hades.fandom.com (icônes, dieux), dexerto.fr (noms FR de Hades II)", "boons": boons}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(boons)} bienfaits")


if __name__ == "__main__":
    main()
