#!/usr/bin/env python3
"""Mode « Miniature » : génère data/thumbnails/<univers>.json et les images depuis miniatures.tsv.

Usage : python3 scripts/miniatures/build.py   (Pillow ; télécharge seulement les images manquantes)

- miniatures.tsv : une ligne par vidéo, choisie à la main parmi les plus vues de la chaîne
  (onglet « Vidéos » > « Populaires », relevé de décembre 2026). Pas de miniature où le nom du
  créateur est écrit, sauf si la colonne « retouche » le cache :
    masque:x0,y0,x1,y1   rectangle noir          (fractions de la largeur / hauteur)
    recadre:x0,y0,x1,y1  ne garde que cette zone
- Images : i.ytimg.com -> public/universes/createurs-de-contenu/thumbnails/<id vidéo>.webp (640x360),
  partagées par les deux univers. Supprimer une image pour la refaire.
"""
import io
import json
import sys
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
IMAGE_UNIVERSE = "createurs-de-contenu"
IMAGES = ROOT / "public/universes" / IMAGE_UNIVERSE / "thumbnails"
PREFIX = {"ytb": "youtubeurs-francais", "twitch": "streamers-francais", "influ": "influenceurs-francais"}
SIZE = (640, 360)


def read_rows():
    rows = []
    for line in (ROOT / "scripts/miniatures/miniatures.tsv").read_text("utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        who, video, year, views, retouch, title, hint = (line.split("\t") + [""] * 7)[:7]
        creators = [(PREFIX[p], slug) for p, slug in (w.split(":", 1) for w in who.split(","))]
        rows.append(dict(creators=creators, video=video, year=int(year), views=views, retouch=retouch, title=title, hint=hint))
    return rows


def download(video):
    for quality in ("maxresdefault", "hq720", "sddefault", "hqdefault"):
        try:
            with urllib.request.urlopen(f"https://i.ytimg.com/vi/{video}/{quality}.jpg", timeout=30) as r:
                return Image.open(io.BytesIO(r.read())).convert("RGB")
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
    raise RuntimeError(f"miniature introuvable : {video}")


def make_image(row):
    out = IMAGES / f"{row['video']}.webp"
    if out.exists():
        return
    im = download(row["video"])
    w, h = im.size
    if w / h < 1.7:  # anciennes miniatures 4:3 : bandes noires en haut et en bas
        nh = round(w * 9 / 16)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    kind, _, coords = row["retouch"].partition(":")
    box = [float(c) for c in coords.split(",")] if coords else None
    if kind == "recadre":
        w, h = im.size
        im = im.crop((round(box[0] * w), round(box[1] * h), round(box[2] * w), round(box[3] * h)))
    im = im.resize(SIZE, Image.LANCZOS)
    if kind == "masque":
        w, h = SIZE
        ImageDraw.Draw(im).rectangle([box[0] * w, box[1] * h, box[2] * w, box[3] * h], fill="black")
    im.save(out, quality=66, method=6)


def build_json(rows, universe, char_id):
    known = {c["id"] for c in json.loads((ROOT / f"data/{universe}.json").read_text("utf-8"))["characters"]}
    entries, accept = {}, {}
    for row in rows:
        ids = [i for i in (char_id(u, s) for u, s in row["creators"]) if i]
        for i in ids:
            if i not in known:
                sys.exit(f"{universe} : créateur inconnu « {i} »")
            thumb = {"video": row["video"], "year": row["year"], "views": row["views"], "title": row["title"]}
            if row["hint"]:
                thumb["hint"] = row["hint"]
            entries.setdefault(i, []).append(thumb)
            if len(ids) > 1:
                accept[i] = [o for o in ids if o != i]
    data = {
        "source": "Miniatures YouTube des vidéos les plus vues de chaque chaîne (décembre 2026), scripts/miniatures/miniatures.tsv.",
        "imageUniverse": IMAGE_UNIVERSE,
        "accept": accept,
        "entries": entries,
    }
    out = ROOT / f"data/thumbnails/{universe}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", "utf-8")
    print(f"{universe} : {len(entries)} créateurs, {sum(map(len, entries.values()))} miniatures")


rows = read_rows()
IMAGES.mkdir(parents=True, exist_ok=True)
with ThreadPoolExecutor(8) as pool:
    list(pool.map(make_image, rows))
wanted = {r["video"] for r in rows}
for f in IMAGES.glob("*.webp"):
    if f.stem not in wanted:
        print("image inutilisée :", f.name)
build_json(rows, "youtubeurs-francais", lambda u, s: s if u == "youtubeurs-francais" else None)
build_json(rows, "createurs-de-contenu", lambda u, s: f"{u}--{s}")
