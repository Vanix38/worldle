"""Artworks officiels (PokeAPI/sprites, official-artwork) -> public/universes/pokemon/characters/<id>.webp 400 px.

    python3 scripts/pokemon/fetch-images.py
"""
import io, json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "public/universes/pokemon/characters")
URL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{}.png"
numbers = json.load(open(os.path.join(ROOT, "scripts/pokemon/numbers.json")))
os.makedirs(OUT, exist_ok=True)

def one(item):
    pid, num = item
    dest = os.path.join(OUT, f"{pid}.webp")
    if os.path.exists(dest):
        return None
    for attempt in range(4):
        try:
            data = urllib.request.urlopen(URL.format(num), timeout=60).read()
            break
        except Exception as e:
            err = e
    else:
        return f"{pid}: {err}"
    im = Image.open(io.BytesIO(data)).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    side = max(w, h)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, ((side - w) // 2, (side - h) // 2))
    canvas = canvas.resize((400, 400), Image.LANCZOS)
    canvas.save(dest, "WEBP", quality=82, method=6)
    return None

with ThreadPoolExecutor(16) as ex:
    errors = [e for e in ex.map(one, numbers.items()) if e]
print(len(os.listdir(OUT)), "images ;", len(errors), "erreurs")
for e in errors:
    print(e, file=sys.stderr)
