# Recadre les images du wiki (webp ≤ 480 px rapatriées via le navigateur) en carrés 400 px webp.
# Les rendus détourés (PNG transparents) sont recadrés sur leur contenu puis posés sur un fond sombre.
# Usage : python3 -I crop-images.py <dossier images brutes> ids.json <sortie> <planche.png> [crop-overrides.json]
import sys, os, json, re
from PIL import Image, ImageDraw
src, idsf, dst, sheet = sys.argv[1:5]
ov = json.load(open(sys.argv[5])) if len(sys.argv) > 5 and os.path.exists(sys.argv[5]) else {}
ids = json.load(open(idsf))
os.makedirs(dst, exist_ok=True)
BG = (24, 28, 44)
thumbs = []
for title, id in sorted(ids.items(), key=lambda x: x[1]):
    f = os.path.join(src, re.sub(r'[^A-Za-z0-9]+', '_', title) + '.webp')
    if not os.path.exists(f): print('SANS IMAGE', title); continue
    im = Image.open(f).convert('RGBA')
    a = im.getchannel('A')
    if a.getextrema()[0] < 250:
        bb = a.point(lambda v: 255 if v > 24 else 0).getbbox()
        if bb: im = im.crop(bb)
        bg = Image.new('RGBA', im.size, BG + (255,)); bg.alpha_composite(im); im = bg
    im = im.convert('RGB')
    w, h = im.size; s = min(w, h)
    if id in ov:
        cx, ty, z = ov[id]; s = int(s * z)
        x = max(0, min(w - s, int(cx * w - s / 2))); y = max(0, min(h - s, int(ty * h)))
    elif h > 1.15 * w:
        s = w; x = 0; y = int(h * 0.01)
    else:
        x = (w - s) // 2; y = 0
    c = im.crop((x, y, x + s, y + s)).resize((400, 400), Image.LANCZOS)
    c.save(os.path.join(dst, id + '.webp'), 'WEBP', quality=82)
    t = c.resize((120, 120)); d = ImageDraw.Draw(t); d.rectangle((0, 105, 120, 120), fill=(0, 0, 0)); d.text((2, 106), id[:20], fill=(255, 255, 0))
    thumbs.append(t)
cols = 20; rows = (len(thumbs) + cols - 1) // cols
sh = Image.new('RGB', (cols * 120, rows * 120))
for i, t in enumerate(thumbs): sh.paste(t, ((i % cols) * 120, (i // cols) * 120))
sh.save(sheet)
print(len(thumbs))
