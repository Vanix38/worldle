"""Photos du mode « Joueurs pros » LoL.

Entrée : un dossier de photos Leaguepedia nommées <page Leaguepedia>.webp/png (colonne « page » de pros.tsv),
récupérées depuis le navigateur (static.wikia.nocookie.net, scale-to-width-down/420 ; la photo choisie est la plus
récente de la table Cargo PlayerImages, colonne « photo » de pros.tsv).
Sortie : public/universes/league-of-legends/pros/<id>.webp, 400×400, recadrée sur le joueur (haut du buste).
Usage : python3 scripts/lol/pros/build-pro-images.py <dossier>
"""
import os
import sys
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
src = sys.argv[1]
out = os.path.join(root, "public/universes/league-of-legends/pros")
os.makedirs(out, exist_ok=True)
rows = [l.rstrip("\n").split("\t") for l in open(os.path.join(root, "scripts/lol/pros/pros.tsv")) if not l.startswith("#")]
for r in rows:
    pid, page = r[0], r[8]
    f = next(os.path.join(src, page + e) for e in (".webp", ".png", ".jpg") if os.path.exists(os.path.join(src, page + e)))
    im = Image.open(f).convert("RGBA")
    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox() or (0, 0, *im.size)
    im = im.crop(bb)
    w, h = im.size
    if h >= w:
        im = im.crop((0, 0, w, w))
    else:
        c = Image.new("RGBA", (w, w), (0, 0, 0, 0))
        c.paste(im, (0, w - h))
        im = c
    im.resize((400, 400), Image.LANCZOS).save(os.path.join(out, pid + ".webp"), "WEBP", quality=80, method=6)
print(len(rows), "photos")
