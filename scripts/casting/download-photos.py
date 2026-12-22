"""Mode « Casting » : télécharge les photos TMDB des TSV (colonnes 3 et 4) en webp 360 × 540.

    python3 scripts/casting/download-photos.py

Ne retélécharge pas une photo déjà présente. Demande Pillow et curl.
"""
import io
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]


def fetch(job):
    out, photo = job
    if out.exists():
        return
    raw = subprocess.run(
        ["curl", "-sf", "--retry", "3", f"https://image.tmdb.org/t/p/h632/{photo}"], capture_output=True, check=True
    ).stdout
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = im.size
    if w * 3 > h * 2:  # trop large : recadrage centré ; trop haut : on garde le haut (le visage)
        nw = h * 2 // 3
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        im = im.crop((0, 0, w, min(h, w * 3 // 2)))
    if im.width > 360:
        im = im.resize((360, 540), Image.LANCZOS)
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, quality=76, method=6)


jobs = {}
for tsv in sorted((ROOT / "scripts/casting").glob("*.tsv")):
    for line in tsv.read_text(encoding="utf-8").splitlines():
        if line and not line.startswith("#"):
            cols = line.split("\t")
            jobs[ROOT / f"public/universes/{tsv.stem}/casting/{cols[2]}.webp"] = cols[3]
with ThreadPoolExecutor(8) as pool:
    list(pool.map(fetch, jobs.items()))
print(f"{len(jobs)} photos")
