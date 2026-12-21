#!/usr/bin/env python3
"""Génère data/humoristes-francais.json depuis scripts/humoristes-francais/roster.tsv.

Colonnes du TSV (séparateur « | ») :
  id, name, gender, birthYear, birthPlace, status, breakthrough, style (;), group (;),
  hint1, hint2, difficulty, aliases (;), wikidata, commonsFile

- Genre, année et lieu de naissance, statut : Wikidata (lieu = région française, ou pays si né à l'étranger).
- Percée, style, collectif, indices, difficulté : écrits à la main.
- Photos : Wikimedia Commons (crédits dans photo-credits.json), recadrées en 400×400 webp
  dans public/universes/humoristes-francais/characters/<id>.webp.

Usage : python3 scripts/humoristes-francais/build.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).resolve().parent / "roster.tsv"
OUT = ROOT / "data" / "humoristes-francais.json"

DECADES = [f"Années {y}" for y in range(1930, 2030, 10)]
DIFFICULTY = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]
STYLES = ["Stand-up", "Sketchs", "Imitations", "Chroniques", "Canulars", "Humour musical"]


def split(v: str) -> list[str]:
    return [x.strip() for x in v.split(";") if x.strip()]


def main() -> None:
    lines = SRC.read_text(encoding="utf-8").splitlines()
    header = lines[0].split("|")
    chars = []
    for line in lines[1:]:
        if not line.strip():
            continue
        r = dict(zip(header, line.split("|")))
        styles = split(r["style"])
        assert all(s in STYLES for s in styles), (r["id"], styles)
        assert r["breakthrough"] in DECADES, r["id"]
        assert r["difficulty"] in DIFFICULTY, r["id"]
        c = {
            "id": r["id"],
            "name": r["name"],
        }
        aliases = split(r["aliases"])
        if aliases:
            c["aliases"] = aliases
        c.update(
            {
                "gender": r["gender"],
                "birthYear": int(r["birthYear"]),
                "birthPlace": r["birthPlace"],
                "status": r["status"],
                "breakthrough": r["breakthrough"],
                "style": styles,
                "group": split(r["group"]) or ["Aucun"],
                "hint1": r["hint1"],
                "hint2": r["hint2"],
                "difficulty": r["difficulty"],
            }
        )
        chars.append(c)

    chars.sort(key=lambda c: c["name"])
    ids = [c["id"] for c in chars]
    assert len(ids) == len(set(ids)), "ids en double"
    for c in chars:
        img = ROOT / "public" / "universes" / "humoristes-francais" / "characters" / f"{c['id']}.webp"
        assert img.exists(), f"photo manquante : {c['id']}"

    n = len(chars)
    prevalence = {
        k: round(sum(1 for c in chars if c.get(k)) / n, 3)
        for k in ["gender", "birthYear", "birthPlace", "status", "breakthrough", "style", "group", "hint1", "hint2", "difficulty", "aliases"]
    }

    data = {
        "id": "humoristes-francais",
        "name": "Humoristes français",
        "category": "personnalites",
        "hintInterval": 5,
        "fieldMapping": {
            "gender": {
                "header": "Genre",
                "fonction": "Classique",
                "columnWidth": "small",
                "description": "Homme ou Femme.",
            },
            "birthYear": {
                "header": "Naissance",
                "fonction": "ComparaisonChiffre",
                "columnWidth": "small",
                "description": "Année de naissance (Wikidata) ; la flèche indique s'il ou elle est né(e) avant ou après.",
            },
            "birthPlace": {
                "header": "Lieu de naissance",
                "fonction": "Classique",
                "description": "Région française de naissance (Wikidata), ou le pays pour les humoristes nés à l'étranger (Algérie, Maroc, Belgique…).",
            },
            "status": {
                "header": "Statut",
                "fonction": "Classique",
                "columnWidth": "small",
                "description": "Vivant ou Mort.",
            },
            "breakthrough": {
                "header": "Percée",
                "fonction": "Comparaison",
                "columnWidth": "medium",
                "description": "Décennie où l'humoriste est devenu(e) connu(e) du grand public (flèche avant/après).",
                "order": DECADES,
            },
            "style": {
                "header": "Style",
                "fonction": "Multivalue",
                "description": "Stand-up, Sketchs (personnages, one-man-show), Imitations, Chroniques (radio/télé), Canulars (caméras cachées, faux appels) ou Humour musical. Orange si un style est commun.",
            },
            "group": {
                "header": "Troupe / tremplin",
                "fonction": "Multivalue",
                "description": "Duo, troupe ou émission-tremplin collective : Les Inconnus, Les Nuls, Les Robins des Bois, Jamel Comedy Club, Le Petit Théâtre de Bouvard, On n'demande qu'à en rire, Les Grosses Têtes, chroniqueurs de France Inter… « Aucun » sinon. Orange si un collectif est commun.",
            },
            "hint1": {
                "header": "Spectacle ou sketch",
                "fonction": "Indice",
                "description": "Indice 1 : un spectacle, sketch ou personnage culte.",
                "hint": {"prompt": "Spectacle ou sketch culte", "icon": "FaMicrophone", "order": 1},
            },
            "hint2": {
                "header": "Signe distinctif",
                "fonction": "Indice",
                "description": "Indice 2 : un film, une émission ou un signe distinctif.",
                "hint": {"prompt": "Film, émission ou signe distinctif", "icon": "FaTheaterMasks", "order": 2},
            },
            "difficulty": {
                "header": "Difficulté",
                "fonction": "Comparaison",
                "columnWidth": "small",
                "order": DIFFICULTY,
            },
            "aliases": {
                "header": "Alias",
                "fonction": "Recherche",
                "description": "Vrai nom des humoristes à nom de scène (recherche uniquement).",
            },
        },
        "fieldPrevalence": prevalence,
        "characters": chars,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)} : {n} humoristes")


if __name__ == "__main__":
    main()
    import subprocess, sys
    subprocess.run([sys.executable, str(ROOT / "scripts" / "humoristes-francais" / "gen-extra-fields.py")], check=True)
    subprocess.run([sys.executable, str(ROOT / "scripts" / "extra-fields" / "apply.py"), "humoristes-francais"], check=True)
