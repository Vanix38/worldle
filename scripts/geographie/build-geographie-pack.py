#!/usr/bin/env python3
"""Construit le pack Icônes « Géographie » (drapeaux).

Usage : python3 -I scripts/geographie/build-geographie-pack.py <world-countries/package> <dossier drapeaux anciens>
(lancer d'abord build-silhouettes.py : les silhouettes présentes sont ajoutées à l'onglet « Silhouettes »)
Option : --territoires <dossier> = drapeaux des États partiellement reconnus absents du
paquet npm (<id>.svg, zip de project-files/geographie-territoires/telecharger-drapeaux-territoires.html,
liste territories.tsv). Sans l'option, les fichiers territoire-*.svg déjà présents sont gardés.
Les lignes de countries.tsv dont la 5e colonne vaut « territoires » (Palestine, Kosovo, Taïwan,
Sahara occidental) vont dans la section « Territoires et États partiellement reconnus »
(drapeaux et silhouettes) au lieu de leur continent.
Option : --monuments <dossier> = photos des monuments (NN.jpg, depuis
project-files/geographie-monuments/telecharger-monuments.html) pour l'onglet « Monuments » :
une photo d'un monument célèbre, il faut deviner le PAYS (monuments.tsv).

- Drapeaux actuels : paquet npm `world-countries` (countries.json + data/<cca3>.svg),
  noms / alias / difficulté dans countries.tsv, continent = `region` du paquet.
- Drapeaux anciens (+ drapeaux actuels de l'Afghanistan et de la Syrie, plus récents
  sur Commons) : fichiers Wikimedia Commons (colonne « commons file » de old-flags.tsv),
  téléchargés via le navigateur intégré : <id>.svg, ou <id>.webp (720 px) pour les gros SVG.
  Le dossier doit contenir aussi afg.* et syr.*.
"""
import json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
PACK = "geographie"
OUT_DIR = ROOT / "public" / "logo-quiz" / PACK / "logos"
OUT_SIL_DIR = OUT_DIR
OUT_JSON = ROOT / "data" / "logo-quiz" / f"{PACK}.json"

CONTINENTS = [
    ("europe", "Europe", "Europe"),
    ("afrique", "Afrique", "Africa"),
    ("asie", "Asie", "Asia"),
    ("ameriques", "Amériques", "Americas"),
    ("oceanie", "Océanie", "Oceania"),
]
TERRITORIES = ("territoires", "Territoires et États partiellement reconnus")
# Silhouettes anciennes (old-silhouettes.tsv, build-old-silhouettes.py) : une section par époque.
OLD_SIL_PERIODS = [
    ("silhouettes-antiquite", "Silhouettes anciennes – Antiquité", -10**6, 500),
    ("silhouettes-moyen-age", "Silhouettes anciennes – Moyen Âge", 500, 1492),
    ("silhouettes-epoque-moderne", "Silhouettes anciennes – Époque moderne", 1492, 1815),
    ("silhouettes-xixe-xxe", "Silhouettes anciennes – XIXᵉ et XXᵉ siècles", 1815, 10**6),
]
OLD_SECTIONS = [
    ("pays-disparus", "Drapeaux anciens – Pays disparus", "disparus"),
    ("anciens-drapeaux", "Drapeaux anciens – Pays actuels", "actuels"),
]
# Silhouettes les plus connues (sinon : difficulté du drapeau + 1 cran).
SILHOUETTE_EASY = {
    "Très facile": "ITA FRA USA AUS JPN GBR CHL BRA ESP IND CAN RUS CHN MEX ARG GRC",
    "Facile": "DEU PRT IRL ISL NOR SWE FIN EGY ZAF MDG NZL KOR VNM TUR SAU IDN PHL PER COL CUB THA KAZ UKR POL MAR DNK NLD CHE BEL AUT ISR",
}
DIFFICULTIES = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]
# Drapeaux actuels pris sur Commons (le paquet npm a encore l'ancien).
CURRENT_OVERRIDES = {"AFG": "afg", "SYR": "syr"}


def read_tsv(path):
    rows = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        rows.append(line.split("\t"))
    return rows


def clean_svg(text):
    """Retire ce qui peut donner la réponse (titre, métadonnées, commentaires)."""
    text = re.sub(r"<\?xml[^>]*\?>", "", text)
    text = re.sub(r"<!DOCTYPE[^>]*>", "", text, flags=re.S)
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    for tag in ("title", "desc", "metadata"):
        text = re.sub(rf"<{tag}\b[^>]*>.*?</{tag}>", "", text, flags=re.S)
        text = re.sub(rf"<{tag}\b[^>]*/>", "", text)
    # Métadonnées d'éditeur (Inkscape) : nom du fichier source, etc.
    text = re.sub(r"<sodipodi:namedview\b.*?(/>|</sodipodi:namedview>)", "", text, flags=re.S)
    text = re.sub(r'\s(?:sodipodi|inkscape):[\w-]+="[^"]*"', "", text)
    return text.strip() + "\n"


def copy_flag(src: Path, logo_id: str):
    for old in OUT_DIR.glob(f"{logo_id}.*"):
        old.unlink()
    if src.suffix == ".svg":
        (OUT_DIR / f"{logo_id}.svg").write_text(clean_svg(src.read_text(encoding="utf-8")), encoding="utf-8")
    else:
        shutil.copyfile(src, OUT_DIR / f"{logo_id}{src.suffix}")


def find_source(folder: Path, stem: str) -> Path:
    for ext in (".svg", ".webp", ".png"):
        p = folder / f"{stem}{ext}"
        if p.exists():
            return p
    raise SystemExit(f"Fichier manquant : {folder}/{stem}.*")


def to_webp(src: Path, dest: Path):
    """Photo de monument → webp 720 px de large max (pip pillow)."""
    from PIL import Image

    im = Image.open(src).convert("RGB")
    im.thumbnail((720, 720))
    im.save(dest, "WEBP", quality=80)


def entry(logo_id, name, aliases, difficulty):
    e = {"id": logo_id, "name": name}
    if aliases:
        e["aliases"] = aliases
    e["difficulty"] = difficulty
    return e


def main():
    args = sys.argv[1:]
    monuments_dir = territories_dir = None
    if "--territoires" in args:
        i = args.index("--territoires")
        territories_dir = Path(args[i + 1])
        del args[i : i + 2]
    if "--monuments" in args:
        i = args.index("--monuments")
        monuments_dir = Path(args[i + 1])
        del args[i : i + 2]
    wc_dir, old_dir = Path(args[0]), Path(args[1])
    countries = {c["cca3"]: c for c in json.loads((wc_dir / "countries.json").read_text(encoding="utf-8"))}
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.iterdir():
        keep = old.name.startswith("silhouette-")
        keep |= monuments_dir is None and old.name.startswith("monument-")
        keep |= territories_dir is None and old.name.startswith("territoire-")
        if not keep:
            old.unlink()

    by_continent = {cid: [] for cid, _, _ in CONTINENTS}
    by_continent[TERRITORIES[0]] = []
    sil_by_continent = {cid: [] for cid, _, _ in CONTINENTS}
    sil_by_continent[TERRITORIES[0]] = []
    easy = {c: lvl for lvl, codes in SILHOUETTE_EASY.items() for c in codes.split()}
    region_to_id = {region: cid for cid, _, region in CONTINENTS}
    for cca3, name, aliases, difficulty, *rest in read_tsv(HERE / "countries.tsv"):
        c = countries[cca3]
        group = rest[0] if rest and rest[0] else region_to_id[c["region"]]
        logo_id = c["cca2"].lower()
        if cca3 in CURRENT_OVERRIDES:
            copy_flag(find_source(old_dir, CURRENT_OVERRIDES[cca3]), logo_id)
        else:
            copy_flag(wc_dir / "data" / f"{cca3.lower()}.svg", logo_id)
        alias_list = [a for a in aliases.split("|") if a]
        by_continent[group].append(entry(logo_id, name, alias_list, difficulty))
        # Silhouette (générée par build-silhouettes.py ; absente pour les micro-États).
        sil_id = f"silhouette-{logo_id}"
        if (OUT_SIL_DIR / f"{sil_id}.svg").exists():
            sil_diff = easy.get(cca3) or DIFFICULTIES[min(DIFFICULTIES.index(difficulty) + 1, 4)]
            sil_by_continent[group].append(entry(sil_id, name, alias_list, sil_diff))

    # États partiellement reconnus absents du paquet npm (drapeaux Commons).
    for tid, name, aliases, difficulty, _commons in read_tsv(HERE / "territories.tsv"):
        logo_id = f"territoire-{tid}"
        if territories_dir is not None:
            copy_flag(find_source(territories_dir, tid), logo_id)
        elif not (OUT_DIR / f"{logo_id}.svg").exists():
            print("Drapeau manquant :", tid)
            continue
        alias_list = [a for a in aliases.split("|") if a]
        by_continent[TERRITORIES[0]].append(entry(logo_id, name, alias_list, difficulty))
        sil_id = f"silhouette-{logo_id}"
        if (OUT_SIL_DIR / f"{sil_id}.svg").exists():
            sil_diff = DIFFICULTIES[min(DIFFICULTIES.index(difficulty) + 1, 4)]
            sil_by_continent[TERRITORIES[0]].append(entry(sil_id, name, alias_list, sil_diff))

    by_old = {key: [] for _, _, key in OLD_SECTIONS}
    for n, (stem, section, name, aliases, difficulty, _commons) in enumerate(read_tsv(HERE / "old-flags.tsv"), 1):
        logo_id = f"ancien-{n:02d}"
        copy_flag(find_source(old_dir, stem), logo_id)
        alias_list = [a for a in aliases.split("|") if a]
        by_old[section].append(entry(logo_id, name, alias_list, difficulty))

    # Monuments : photo → pays (même nom / alias que le drapeau du pays).
    country_rows = {r[0]: r for r in read_tsv(HERE / "countries.tsv")}
    mon_by_continent = {cid: [] for cid, _, _ in CONTINENTS}
    for n, title, cca3, difficulty in read_tsv(HERE / "monuments.tsv"):
        mon_id = f"monument-{int(n):02d}"
        if monuments_dir is not None:
            src = next((p for p in monuments_dir.glob(f"{int(n):02d}.*") if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")), None)
            if src is None:
                print("Monument sans photo :", n, title)
                continue
            for old in OUT_DIR.glob(f"{mon_id}.*"):
                old.unlink()
            to_webp(src, OUT_DIR / f"{mon_id}.webp")
        elif not (OUT_DIR / f"{mon_id}.webp").exists():
            continue
        _, name, aliases, *_ = country_rows[cca3]
        alias_list = [a for a in aliases.split("|") if a]
        mon_by_continent[region_to_id[countries[cca3]["region"]]].append(entry(mon_id, name, alias_list, difficulty))

    # Silhouettes de pays / empires disparus, de la plus ancienne à la plus récente.
    old_sil = {sid: [] for sid, *_ in OLD_SIL_PERIODS}
    rows = sorted(read_tsv(HERE / "old-silhouettes.tsv"), key=lambda r: int(r[1]))
    for sid, year, _names, name, aliases, difficulty in rows:
        logo_id = f"silhouette-ancienne-{sid}"
        if not (OUT_SIL_DIR / f"{logo_id}.svg").exists():
            print("Silhouette ancienne manquante :", sid)
            continue
        period = next(p for p, _, lo, hi in OLD_SIL_PERIODS if lo <= int(year) < hi)
        old_sil[period].append(entry(logo_id, name, [a for a in aliases.split("|") if a], difficulty))

    sections = (
        [{"id": cid, "name": label, "logos": by_continent[cid]} for cid, label, _ in CONTINENTS]
        + [{"id": TERRITORIES[0], "name": TERRITORIES[1], "logos": by_continent[TERRITORIES[0]]}]
        + [{"id": sid, "name": label, "logos": by_old[key]} for sid, label, key in OLD_SECTIONS]
        + [{"id": f"silhouettes-{cid}", "name": label, "logos": sil_by_continent[cid]} for cid, label, _ in CONTINENTS]
        + [{"id": f"silhouettes-{TERRITORIES[0]}", "name": TERRITORIES[1], "logos": sil_by_continent[TERRITORIES[0]]}]
        + [{"id": sid, "name": label, "logos": old_sil[sid]} for sid, label, _, _ in OLD_SIL_PERIODS]
        + [{"id": f"monuments-{cid}", "name": label, "logos": mon_by_continent[cid]} for cid, label, _ in CONTINENTS]
    )
    sections = [sec for sec in sections if sec["logos"]]
    present = {sec["id"] for sec in sections}
    tabs = [
        {"id": "drapeaux", "name": "Drapeaux", "sections": [cid for cid, _, _ in CONTINENTS] + [TERRITORIES[0]] + [sid for sid, _, _ in OLD_SECTIONS]},
        {"id": "silhouettes", "name": "Silhouettes", "sections": [f"silhouettes-{cid}" for cid, _, _ in CONTINENTS] + [f"silhouettes-{TERRITORIES[0]}"] + [sid for sid, *_ in OLD_SIL_PERIODS]},
        {"id": "monuments", "name": "Monuments", "sections": [f"monuments-{cid}" for cid, _, _ in CONTINENTS]},
    ]
    for tab in tabs:
        tab["sections"] = [sid for sid in tab["sections"] if sid in present]
    tabs = [tab for tab in tabs if tab["sections"]]
    head = {
        "id": PACK,
        "name": "Géographie",
        "description": "Drapeaux (actuels et anciens) et silhouettes des pays du monde",
        "kind": "brands",
        "decoyLetterCount": 8,
    }

    # Une ligne par icône (même format que les autres packs).
    lines = ["{"]
    for k, v in head.items():
        lines.append(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},")
    lines.append('  "tabs": [')
    for ti, tab in enumerate(tabs):
        comma = "," if ti < len(tabs) - 1 else ""
        lines.append(f"    {json.dumps(tab, ensure_ascii=False)}{comma}")
    lines.append("  ],")
    lines.append('  "sections": [')
    for si, sec in enumerate(sections):
        lines.append("    {")
        lines.append(f'      "id": {json.dumps(sec["id"])},')
        lines.append(f'      "name": {json.dumps(sec["name"], ensure_ascii=False)},')
        lines.append('      "logos": [')
        for li, logo in enumerate(sec["logos"]):
            comma = "," if li < len(sec["logos"]) - 1 else ""
            lines.append(f"        {json.dumps(logo, ensure_ascii=False)}{comma}")
        lines.append("      ]")
        lines.append("    }" + ("," if si < len(sections) - 1 else ""))
    lines.append("  ]")
    lines.append("}")
    OUT_JSON.write_text("\n".join(lines) + "\n", encoding="utf-8")

    total = sum(len(v) for v in by_continent.values())
    print("Pays :", total, {k: len(v) for k, v in by_continent.items()})
    print("Anciens :", {k: len(v) for k, v in by_old.items()})
    print("Silhouettes :", {k: len(v) for k, v in sil_by_continent.items()})
    print("Silhouettes anciennes :", {k: len(v) for k, v in old_sil.items()})
    print("Monuments :", {k: len(v) for k, v in mon_by_continent.items()})


if __name__ == "__main__":
    main()
