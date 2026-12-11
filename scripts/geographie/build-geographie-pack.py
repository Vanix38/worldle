#!/usr/bin/env python3
"""Construit le pack Icônes « Géographie » (drapeaux).

Usage : python3 -I scripts/geographie/build-geographie-pack.py <world-countries/package> <dossier drapeaux anciens>
(lancer d'abord build-silhouettes.py : les silhouettes présentes sont ajoutées à l'onglet « Silhouettes »)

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


def entry(logo_id, name, aliases, difficulty):
    e = {"id": logo_id, "name": name}
    if aliases:
        e["aliases"] = aliases
    e["difficulty"] = difficulty
    return e


def main():
    wc_dir, old_dir = Path(sys.argv[1]), Path(sys.argv[2])
    countries = {c["cca3"]: c for c in json.loads((wc_dir / "countries.json").read_text(encoding="utf-8"))}
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.iterdir():
        if not old.name.startswith("silhouette-"):
            old.unlink()

    by_continent = {cid: [] for cid, _, _ in CONTINENTS}
    sil_by_continent = {cid: [] for cid, _, _ in CONTINENTS}
    easy = {c: lvl for lvl, codes in SILHOUETTE_EASY.items() for c in codes.split()}
    region_to_id = {region: cid for cid, _, region in CONTINENTS}
    for cca3, name, aliases, difficulty, *_ in read_tsv(HERE / "countries.tsv"):
        c = countries[cca3]
        logo_id = c["cca2"].lower()
        if cca3 in CURRENT_OVERRIDES:
            copy_flag(find_source(old_dir, CURRENT_OVERRIDES[cca3]), logo_id)
        else:
            copy_flag(wc_dir / "data" / f"{cca3.lower()}.svg", logo_id)
        alias_list = [a for a in aliases.split("|") if a]
        by_continent[region_to_id[c["region"]]].append(entry(logo_id, name, alias_list, difficulty))
        # Silhouette (générée par build-silhouettes.py ; absente pour les micro-États).
        sil_id = f"silhouette-{logo_id}"
        if (OUT_SIL_DIR / f"{sil_id}.svg").exists():
            sil_diff = easy.get(cca3) or DIFFICULTIES[min(DIFFICULTIES.index(difficulty) + 1, 4)]
            sil_by_continent[region_to_id[c["region"]]].append(entry(sil_id, name, alias_list, sil_diff))

    by_old = {key: [] for _, _, key in OLD_SECTIONS}
    for n, (stem, section, name, aliases, difficulty, _commons) in enumerate(read_tsv(HERE / "old-flags.tsv"), 1):
        logo_id = f"ancien-{n:02d}"
        copy_flag(find_source(old_dir, stem), logo_id)
        alias_list = [a for a in aliases.split("|") if a]
        by_old[section].append(entry(logo_id, name, alias_list, difficulty))

    sections = (
        [{"id": cid, "name": label, "logos": by_continent[cid]} for cid, label, _ in CONTINENTS]
        + [{"id": sid, "name": label, "logos": by_old[key]} for sid, label, key in OLD_SECTIONS]
        + [{"id": f"silhouettes-{cid}", "name": label, "logos": sil_by_continent[cid]} for cid, label, _ in CONTINENTS]
    )
    tabs = [
        {"id": "drapeaux", "name": "Drapeaux", "sections": [cid for cid, _, _ in CONTINENTS] + [sid for sid, _, _ in OLD_SECTIONS]},
        {"id": "silhouettes", "name": "Silhouettes", "sections": [f"silhouettes-{cid}" for cid, _, _ in CONTINENTS]},
    ]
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


if __name__ == "__main__":
    main()
