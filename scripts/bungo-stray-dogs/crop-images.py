# Recadre les images brutes du wiki (<id>.webp) en carrés 400px webp centrés sur la tête.
# Images détourées (fond transparent, corps entier) : carré pris en haut de la silhouette.
# Usage : python3 crop-images.py <brut> <sortie> <planche.png> [crop-overrides.json]
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw
src, dst, sheet = sys.argv[1:4]
ov = json.load(open(sys.argv[4])) if len(sys.argv) > 4 and os.path.exists(sys.argv[4]) else {}
os.makedirs(dst, exist_ok=True)
thumbs = []
for f in sorted(os.listdir(src)):
    id = f.rsplit('.', 1)[0]
    im = Image.open(os.path.join(src, f)).convert('RGBA')
    w, h = im.size
    a = np.array(im)[:, :, 3]
    if id in ov:
        cx, ty, z = ov[id]; s = int(min(w, h) * z)
        x = int(cx * w - s / 2); y = int(ty * h)
    elif (a < 20).mean() > 0.2:
        ys, xs = np.where(a > 40)
        top, bot = ys.min(), ys.max(); bh = bot - top
        s = int(max(0.40 * bh, 60))
        band = a[top:top + int(0.10 * bh)]
        bx = np.where(band > 40)[1]
        cx = bx.mean() if len(bx) else xs.mean()
        x = int(cx - s / 2); y = int(top - 0.04 * s)
    else:
        s = min(w, h); x = (w - s) // 2; y = 0
    bg = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    bg.paste(im.crop((max(0, x), max(0, y), min(w, x + s), min(h, y + s))), (max(0, -x), max(0, -y)))
    c = bg.resize((400, 400), Image.LANCZOS)
    c.save(os.path.join(dst, id + '.webp'), 'WEBP', quality=82)
    t = Image.alpha_composite(Image.new('RGBA', c.size, (60, 60, 60, 255)), c).convert('RGB').resize((120, 120))
    d = ImageDraw.Draw(t); d.rectangle((0, 105, 120, 120), fill=(0, 0, 0)); d.text((2, 106), id[:20], fill=(255, 255, 0))
    thumbs.append(t)
cols = 17; rows = (len(thumbs) + cols - 1) // cols
sh = Image.new('RGB', (cols * 120, rows * 120))
for i, t in enumerate(thumbs): sh.paste(t, ((i % cols) * 120, (i // cols) * 120))
sh.save(sheet); print(len(thumbs))
