#!/usr/bin/env python3
"""Mode « Perk » Dead by Daylight : data/perks/dead-by-daylight.json + icônes.

Source : scripts/dbd/perks.tsv (perso, nom EN, nom FR, exclu). Les talents marqués
« visage » (on voit le visage du perso) ou « texte » ne sont pas gardés.
Icônes : clone de https://github.com/KablHamm/dbd-perk-reels (icons/<killer|survivor>/<slug>.png,
icônes officielles blanches 256 px), converties en webp 192 px dans
public/universes/dead-by-daylight/perks/<slug>.webp.

Usage : python3 scripts/dbd/build-dbd-perks.py <chemin du clone dbd-perk-reels> [--csv sortie.csv]
"""
import csv, json, os, re, sys, unicodedata
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UNIVERSE = "dead-by-daylight"


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s)).strip("-")


def main():
    src = sys.argv[1]
    csv_out = sys.argv[sys.argv.index("--csv") + 1] if "--csv" in sys.argv else None
    universe = json.load(open(os.path.join(ROOT, "data", f"{UNIVERSE}.json"), encoding="utf-8"))
    chars = {c["id"]: c for c in universe["characters"]}
    out_dir = os.path.join(ROOT, "public", "universes", UNIVERSE, "perks")
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        os.remove(os.path.join(out_dir, f))

    rows = []
    with open(os.path.join(ROOT, "scripts", "dbd", "perks.tsv"), encoding="utf-8") as f:
        for line in f:
            if line.startswith("#") or line.startswith("character\t") or not line.strip():
                continue
            char, en, fr, excl = (line.rstrip("\n").split("\t") + [""])[:4]
            rows.append((char, en, fr, excl.strip()))

    data = {}
    for char, en, fr, excl in rows:
        if char not in chars:
            sys.exit(f"perso inconnu : {char}")
        if excl:
            # Gardé sans icône : sert seulement de choix dans la manche bonus (nom du talent).
            data.setdefault(char, []).append({"id": slug(en), "name": fr, "en": en, "hidden": True})
            continue
        side = "killer" if chars[char]["role"] == "Tueur" else "survivor"
        s = slug(en)
        im = Image.open(os.path.join(src, "icons", side, f"{s}.png")).convert("RGBA")
        im = im.resize((192, 192), Image.LANCZOS)
        im.save(os.path.join(out_dir, f"{s}.webp"), "WEBP", quality=85, method=6)
        data.setdefault(char, []).append({"id": s, "name": fr, "en": en})

    out = {
        "source": "Icônes : KablHamm/dbd-perk-reels ; noms FR : deadbydaylight.wiki.gg/fr (Module:Datatable/Loadout)",
        "characters": {k: data[k] for k in chars if k in data},
    }
    os.makedirs(os.path.join(ROOT, "data", "perks"), exist_ok=True)
    with open(os.path.join(ROOT, "data", "perks", f"{UNIVERSE}.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    kept = sum(1 for v in data.values() for p in v if not p.get("hidden"))
    print(f"{kept} talents avec icône / {len(rows)}, {sum(1 for v in data.values() if any(not p.get('hidden') for p in v))} persos jouables")

    if csv_out:
        with open(csv_out, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, delimiter=";")
            w.writerow(["Perso", "Rôle", "Talent (FR)", "Talent (EN)", "Gardé", "Raison"])
            for char, en, fr, excl in rows:
                c = chars[char]
                w.writerow([c["name"], c["role"], fr, en, "non" if excl else "oui",
                            {"visage": "on voit le visage du perso", "texte": "texte sur l'icône"}.get(excl, "")])


if __name__ == "__main__":
    main()
