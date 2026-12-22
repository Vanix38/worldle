#!/usr/bin/env python3
"""Mode « Inspiration » de Bungo Stray Dogs : scripts/bungo-stray-dogs/inspirations.tsv
-> data/inspirations/bungo-stray-dogs.json (+ CSV de revue avec --csv <chemin>).
Avec --images <dossier> (portraits d'origine de Wikimedia Commons, nommés par id de perso), crée aussi
public/universes/bungo-stray-dogs/inspirations/<id perso>.webp."""
import csv, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UNIVERSE = "bungo-stray-dogs"
TSV = os.path.join(ROOT, "scripts", UNIVERSE, "inspirations.tsv")
OUT = os.path.join(ROOT, "data", "inspirations", f"{UNIVERSE}.json")
IMG = os.path.join(ROOT, "public", "universes", UNIVERSE, "inspirations")

# Recadrages (gauche, haut, droite, bas en fraction de l'image) : signature visible = réponse donnée.
CROPS = {"lucy-montgomery": (0.1, 0.05, 0.9, 0.5)}


def arg(name):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else None


rows = []
for line in open(TSV, encoding="utf-8"):
    line = line.rstrip("\n")
    if line.strip() and not line.startswith("#"):
        rows.append([x.strip() for x in line.split("|")])

src = arg("--images")
if src:
    from PIL import Image

    os.makedirs(IMG, exist_ok=True)
    for cid, *_ in rows:
        path = os.path.join(src, cid)
        if not os.path.exists(path):
            continue
        im = Image.open(path)
        im.draft("RGB", (1280, 1280))
        im = im.convert("RGB")
        if cid in CROPS:
            left, top, right, bottom = CROPS[cid]
            im = im.crop((int(left * im.width), int(top * im.height), int(right * im.width), int(bottom * im.height)))
        im.thumbnail((560, 640), Image.LANCZOS)
        im.save(os.path.join(IMG, f"{cid}.webp"), quality=80, method=6)

data = json.load(open(os.path.join(ROOT, "data", f"{UNIVERSE}.json"), encoding="utf-8"))
chars = {c["id"]: c for c in data["characters"]}
entries, review = [], []
for cid, source, job, born, died, works, origin, _file in rows:
    if cid not in chars:
        sys.exit(f"Perso inconnu dans data/{UNIVERSE}.json : {cid}")
    if not os.path.exists(os.path.join(IMG, f"{cid}.webp")):
        print(f"! pas d'image pour {cid}, ignoré")
        continue
    label, works = works.split("=", 1) if "=" in works else ("A écrit", works)
    works = [w.strip() for w in works.split(";")]
    # Le nom de l'écrivain est la réponse : il ne doit apparaître dans rien de ce qui est affiché pendant la partie.
    shown = " ".join([job, *works]).lower()
    leaks = [w for w in (source + " " + chars[cid]["name"]).lower().split() if len(w) > 3 and w in shown]
    if leaks:
        sys.exit(f"{cid} : le nom apparaît dans le métier ou les œuvres ({', '.join(leaks)})")
    entry = {
        "characterId": cid,
        "source": source,
        "franchise": job,
        "facts": [
            {"label": "Dates", "value": f"{born} – {died}"},
            {"label": label, "value": " · ".join(works)},
        ],
    }
    if origin[:1].isupper():
        entry["note"] = f"{origin}."
    elif origin:
        ability = chars[cid]["abilityName"].split(" : ")[0]
        entry["note"] = f"Son don, « {ability} », vient {origin}."
    entries.append(entry)
    review.append([source, job, born, died, " ; ".join(works), chars[cid]["name"], entry.get("note", ""), chars[cid]["difficulty"]])

os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(
        {
            "source": "Dates : Wikidata. Portraits : Wikimedia Commons (fichiers dans scripts/bungo-stray-dogs/inspirations.tsv)",
            "question": "Quel personnage porte le nom de cette personne réelle ?",
            "hideSource": True,
            "clueFields": [
                {"key": "affiliation", "label": "Affiliation"},
                {"key": "role", "label": "Rôle"},
                {"key": "abilityName", "label": "Don"},
            ],
            "entries": entries,
        },
        f, ensure_ascii=False, indent=2)
    f.write("\n")
print(f"{len(entries)} inspirations -> {OUT}")

out_csv = arg("--csv")
if out_csv:
    with open(out_csv, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(["Nom réel", "Métier", "Naissance", "Mort", "Œuvres affichées", "Réponse (perso)", "Note après la réponse", "Difficulté du perso"])
        w.writerows(review)
    print(f"CSV -> {out_csv}")
