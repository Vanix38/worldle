#!/usr/bin/env python3
"""Mode « Arrêt sur image » : construit data/arret/<univers>.json et les images webp.

  python3 scripts/arret/build-arret.py [--cache DOSSIER] [univers ...]

Source : scripts/arret/source/<univers>.json, une ligne par épisode ou film :
  label   libellé exact de `fieldMapping.firstAppearance.order` de l'univers (= la réponse) ;
  tmdb    page TMDB d'où viennent les images (tv/…/season/…/episode/… ou movie/…) ;
  title   titre français de l'épisode, montré avec la réponse (absent : inconnu ou déjà dans le libellé) ;
  images  fichiers TMDB choisis à la main (vraies images de l'œuvre : ni affiche, ni titre, ni générique).

Les images sont servies sous un nom haché, qui ne dit rien de l'épisode :
public/universes/<univers>/stills/<id>.webp. Celles déjà présentes ne sont pas retéléchargées ;
celles qui ne sont plus dans la source sont supprimées.
"""
import argparse
import hashlib
import io
import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "scripts/arret/source"
IMAGE_URL = "https://image.tmdb.org/t/p/w780/"
WIDTH, HEIGHT, QUALITY = 640, 360, 60


def flatten(order):
    if isinstance(order, list):
        return list(order)
    return [label for value in order.values() for label in flatten(value)]


def fetch(name: str, cache: Path | None) -> bytes:
    cached = cache / name if cache else None
    if cached and cached.exists():
        return cached.read_bytes()
    for attempt in range(4):
        try:
            with urllib.request.urlopen(IMAGE_URL + name, timeout=30) as res:
                data = res.read()
            break
        except OSError:
            if attempt == 3:
                raise
            time.sleep(2**attempt)
    if cached:
        cached.parent.mkdir(parents=True, exist_ok=True)
        cached.write_bytes(data)
    return data


def make_still(name: str, out: Path, cache: Path | None) -> None:
    if out.exists():
        return
    im = Image.open(io.BytesIO(fetch(name, cache))).convert("RGB")
    # Recadrage centré en 16:9 (certaines images de films sont un peu plus larges ou plus hautes).
    ratio = WIDTH / HEIGHT
    w, h = im.size
    if w / h > ratio:
        cw = round(h * ratio)
        im = im.crop(((w - cw) // 2, 0, (w - cw) // 2 + cw, h))
    else:
        ch = round(w / ratio)
        im = im.crop((0, (h - ch) // 2, w, (h - ch) // 2 + ch))
    im.resize((WIDTH, HEIGHT), Image.LANCZOS).save(out, "WEBP", quality=QUALITY, method=6)


def build(universe: str, cache: Path | None) -> None:
    entries = json.loads((SOURCE / f"{universe}.json").read_text("utf-8"))
    data = json.loads((ROOT / f"data/{universe}.json").read_text("utf-8"))
    order = flatten(data["fieldMapping"]["firstAppearance"]["order"])
    unknown = [e["label"] for e in entries if e["label"] not in order]
    if unknown:
        raise SystemExit(f"{universe} : libellés absents de firstAppearance.order : {unknown}")

    out_dir = ROOT / f"public/universes/{universe}/stills"
    out_dir.mkdir(parents=True, exist_ok=True)
    jobs, stills, titles = [], [], {}
    for entry in sorted(entries, key=lambda e: order.index(e["label"])):
        if entry.get("title"):
            titles[entry["label"]] = entry["title"]
        for name in entry["images"]:
            still_id = hashlib.sha1(name.encode()).hexdigest()[:12]
            stills.append({"id": still_id, "label": entry["label"]})
            jobs.append((name, out_dir / f"{still_id}.webp"))
    ids = {s["id"] for s in stills}
    if len(ids) != len(stills):
        raise SystemExit(f"{universe} : une image sert à deux réponses")
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda job: make_still(*job, cache), jobs))
    for old in out_dir.glob("*.webp"):
        if old.stem not in ids:
            old.unlink()

    lines = ",\n".join("    " + json.dumps(s, ensure_ascii=False) for s in stills)
    out = ROOT / f"data/arret/{universe}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(
        f'{{\n  "titles": {json.dumps(titles, ensure_ascii=False, indent=4)[:-1]}  }},\n  "stills": [\n{lines}\n  ]\n}}\n'
        if titles
        else f'{{\n  "stills": [\n{lines}\n  ]\n}}\n',
        "utf-8",
    )
    size = sum(f.stat().st_size for f in out_dir.glob("*.webp")) / 1e6
    print(f"{universe} : {len(entries)} réponses, {len(stills)} images, {size:.1f} Mo")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cache", type=Path, help="dossier où garder les images d'origine")
    parser.add_argument("universes", nargs="*")
    args = parser.parse_args()
    for universe in args.universes or sorted(p.stem for p in SOURCE.glob("*.json")):
        build(universe, args.cache)
