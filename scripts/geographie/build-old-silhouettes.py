#!/usr/bin/env python3
"""Silhouettes des pays / empires / royaumes disparus (onglet Silhouettes du pack Géographie).

Usage : python3 -I scripts/geographie/build-old-silhouettes.py <dossier geojson historical-basemaps>
(lancer après build-silhouettes.py ; pip install shapely)

- Source : github.com/aourednik/historical-basemaps (GPL-3.0), un fichier world_<année>.geojson
  par date (world_bc500.geojson pour -500). Liste, date et nom dans old-silhouettes.tsv :
  le territoire est celui du fichier de l'année choisie (apogée ou date célèbre).
- Même rendu que build-silhouettes.py (Mercator, petites îles lointaines retirées).
- Écrit public/logo-quiz/geographie/logos/silhouette-ancienne-<id>.svg.
"""
import importlib.util, json, sys
from pathlib import Path
from shapely.geometry import shape
from shapely.ops import transform, unary_union

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("sil", HERE / "build-silhouettes.py")
sil = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sil)


def main():
    src = Path(sys.argv[1])
    for old in sil.OUT.glob("silhouette-ancienne-*"):
        old.unlink()
    cache = {}
    n = 0
    for line in (HERE / "old-silhouettes.tsv").read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        sid, year, names, *_ = line.split("\t")
        fname = f"world_bc{year[1:]}.geojson" if year.startswith("-") else f"world_{year}.geojson"
        if fname not in cache:
            cache[fname] = json.loads((src / fname).read_text(encoding="utf-8"))["features"]
        wanted = set(names.split("|"))
        feats = [f for f in cache[fname] if f["properties"].get("NAME") in wanted and f.get("geometry")]
        if not feats:
            raise SystemExit(f"Introuvable : {names} dans {fname}")
        geom = unary_union([shape(f["geometry"]).buffer(0) for f in feats]).buffer(0)
        geom = sil.unwrap(geom)
        geom = sil.keep_main_parts(geom, sid)
        geom = transform(sil.mercator, geom)
        (sil.OUT / f"silhouette-ancienne-{sid}.svg").write_text(sil.to_svg(geom), encoding="utf-8")
        n += 1
    print("Silhouettes anciennes :", n)


if __name__ == "__main__":
    main()
