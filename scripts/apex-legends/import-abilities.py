"""Icônes de compétences Apex (zip de la page telecharger-apex-legends.html) -> public/universes/apex-legends/abilities/<id>-<passif|tactique|ultime>.webp
Glyphes du wiki (SVG noirs) recolorés en blanc, 128 px. Usage : python3 -I import-abilities.py <dossier dézippé>
Icônes exclues (visage de la légende) : EXCLUDE."""
import csv, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = sys.argv[1]
OUT = os.path.join(ROOT, "public/universes/apex-legends/abilities")
EXCLUDE = {("caustic", "passif"), ("mirage", "ultime"), ("revenant", "passif"), ("revenant", "ultime")}
os.makedirs(OUT, exist_ok=True)
safe = lambda s: re.sub(r"[^A-Za-z0-9._-]+", "_", s)
rows = list(csv.DictReader(open(os.path.join(ROOT, "scripts/apex-legends/legends.tsv"), encoding="utf-8"), delimiter="\t"))
n = 0
for r in rows:
    folder = os.path.join(SRC, "abilities", r["wiki"].replace(" ", "_").lower())
    for slot, en in (("passif", r["passiveEn"]), ("tactique", r["tacticalEn"]), ("ultime", r["ultimateEn"])):
        dst = os.path.join(OUT, f"{r['id']}-{slot}.webp")
        if (r["id"], slot) in EXCLUDE:
            if os.path.exists(dst): os.remove(dst)
            continue
        src = os.path.join(folder, safe(en + ".svg") + ".png")
        if not os.path.exists(src):
            print("manque", r["id"], slot, src); continue
        im = Image.open(src).convert("RGBA")
        alpha = im.split()[3]
        bbox = alpha.getbbox()
        white = Image.new("RGBA", im.size, (255, 255, 255, 255)); white.putalpha(alpha)
        white = white.crop(bbox)
        side = max(white.size); canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        canvas.paste(white, ((side - white.width) // 2, (side - white.height) // 2))
        canvas.resize((128, 128), Image.LANCZOS).save(dst, "WEBP", quality=90, method=6)
        n += 1
print(n, "icônes")
