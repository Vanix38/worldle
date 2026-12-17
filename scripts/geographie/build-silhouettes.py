#!/usr/bin/env python3
"""Silhouettes des pays pour le pack Icônes « Géographie » (onglet Silhouettes).

Usage : python3 scripts/geographie/build-silhouettes.py <world-countries/package> <kosovo.geo.json> <disputed.geojson>
(pip install shapely)

- Contours : data/<cca3>.geo.json du paquet npm `world-countries` ; le Kosovo (absent
  du paquet) vient de `world-atlas` countries-50m (topojson → GeoJSON).
- États partiellement reconnus de territories.tsv (Abkhazie, Transnistrie…) : Natural Earth
  ne_10m_admin_0_disputed_areas.geojson (github.com/nvkelso/natural-earth-vector, dossier geojson),
  champ BRK_NAME → silhouette-territoire-<id>.svg.
- Projection de Mercator (la forme que l'on connaît sur les cartes), antiméridien géré.
- Les îles minuscules ou lointaines sont retirées (Canaries, Galápagos, Hawaï…), pour
  garder la forme reconnaissable du pays.
- Écrit public/logo-quiz/geographie/logos/silhouette-<cca2>.svg (forme sombre, fond transparent).
"""
import json, math, sys, warnings
from pathlib import Path
from shapely.geometry import shape, Polygon, MultiPolygon
from shapely.ops import transform, unary_union

warnings.filterwarnings("ignore", category=DeprecationWarning)

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
OUT = ROOT / "public" / "logo-quiz" / "geographie" / "logos"
FILL = "#1d222b"
SIZE = 1000  # côté de la boîte de dessin (viewBox)

# Micro-États / poussières d'îles : silhouette illisible, pas de carte.
EXCLUDED = {"VAT", "MCO", "NRU", "TUV", "MHL", "KIR", "MDV", "FSM", "PLW", "SYC", "TON", "STP"}
# Pays dont on garde seulement le plus gros morceau (ex. États-Unis sans l'Alaska).
LARGEST_ONLY = {"USA"}
# territories.tsv id → BRK_NAME de Natural Earth.
NE_NAMES = {
    "abkhazie": "Abkhazia",
    "ossetie-du-sud": "South Ossetia",
    "transnistrie": "Transnistria",
    "chypre-du-nord": "N. Cyprus",
    "somaliland": "Somaliland",
}


def mercator(lon, lat, z=None):
    lat = max(min(lat, 85), -85)
    return lon, math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def unwrap(geom):
    """Pays à cheval sur l'antiméridien (Russie, Fidji…) : longitudes négatives + 360."""
    minx, _, maxx, _ = geom.bounds
    if maxx - minx <= 180:
        return geom
    return transform(lambda x, y, z=None: (x + 360 if x < 0 else x, y), geom)


def polygons(geom):
    return list(geom.geoms) if isinstance(geom, MultiPolygon) else [geom]


def keep_main_parts(geom, cca3):
    parts = sorted(polygons(geom), key=lambda p: p.area, reverse=True)
    main = parts[0]
    if cca3 in LARGEST_ONLY:
        return main
    minx, miny, maxx, maxy = main.bounds
    diag = math.hypot(maxx - minx, maxy - miny)
    kept = [main]
    for p in parts[1:]:
        ratio = p.area / main.area
        if ratio >= 0.10:
            kept.append(p)
            continue
        if ratio < 0.0005:
            continue
        near = min(p.distance(k) for k in kept) <= 0.3 * diag
        if near:
            kept.append(p)
    return unary_union(kept)


def to_svg(geom):
    minx, miny, maxx, maxy = geom.bounds
    w, h = maxx - minx, maxy - miny
    scale = SIZE / max(w, h)
    tol = max(w, h) * 0.0012
    geom = geom.simplify(tol, preserve_topology=True)
    vw, vh = round(w * scale), round(h * scale)
    d = []
    for poly in polygons(geom):
        for ring in [poly.exterior, *poly.interiors]:
            pts = [(round((x - minx) * scale, 1), round((maxy - y) * scale, 1)) for x, y in ring.coords]
            if len(pts) < 4:
                continue
            d.append("M" + " ".join(f"{x:g} {y:g}" for x, y in pts[:-1]) + "Z")
    pad = 20
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {vw + 2 * pad} {vh + 2 * pad}">'
        f'<path fill="{FILL}" fill-rule="evenodd" d="{"".join(d)}"/></svg>\n'
    )


def main():
    wc = Path(sys.argv[1])
    kosovo = json.loads(Path(sys.argv[2]).read_text())
    disputed = json.loads(Path(sys.argv[3]).read_text())["features"]
    countries = {c["cca3"]: c for c in json.loads((wc / "countries.json").read_text(encoding="utf-8"))}
    for old in OUT.glob("silhouette-*"):
        if not old.name.startswith("silhouette-ancienne-"):  # build-old-silhouettes.py
            old.unlink()
    n = 0
    for line in (HERE / "countries.tsv").read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        cca3 = line.split("\t")[0]
        if cca3 in EXCLUDED:
            continue
        if cca3 == "UNK":
            feats = kosovo["features"]
        else:
            feats = json.loads((wc / "data" / f"{cca3.lower()}.geo.json").read_text())["features"]
        geom = unary_union([shape(f["geometry"]) for f in feats if f.get("geometry")]).buffer(0)
        geom = unwrap(geom)
        geom = keep_main_parts(geom, cca3)
        geom = transform(mercator, geom)
        cca2 = countries[cca3]["cca2"].lower()
        (OUT / f"silhouette-{cca2}.svg").write_text(to_svg(geom), encoding="utf-8")
        n += 1
    for tid, ne_name in NE_NAMES.items():
        feats = [f for f in disputed if f["properties"].get("BRK_NAME") == ne_name]
        geom = unary_union([shape(f["geometry"]) for f in feats]).buffer(0)
        geom = transform(mercator, keep_main_parts(geom, tid))
        (OUT / f"silhouette-territoire-{tid}.svg").write_text(to_svg(geom), encoding="utf-8")
        n += 1
    print("Silhouettes :", n)


if __name__ == "__main__":
    main()
