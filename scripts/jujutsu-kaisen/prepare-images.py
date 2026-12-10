# Copie une image par perso du roster vers <sortie>/<id>.<ext> (version anime de préférence).
# Sources : zip principal (images/<fichier wiki>, liste images.json) et zip de rattrapage
# (images/<page wiki>.<ext>, telecharger-jujutsu-kaisen-images.html).
# Usage : python3 -I prepare-images.py <zip principal extrait> <zip rattrapage extrait ou -> roster.txt <sortie>
import sys, os, json, re, shutil
main, retry, roster, dst = sys.argv[1:5]
safe = lambda f: re.sub(r'[^A-Za-z0-9._()-]+', '_', f)
im = json.load(open(os.path.join(main, 'images.json')))
os.makedirs(dst, exist_ok=True)
n = 0
for line in open(roster):
    if line.startswith('#') or not line.strip(): continue
    f = line.split('|'); id, page = f[0], f[2]
    cands = []
    if retry != '-':
        for ext in ('png', 'jpg', 'jpeg', 'webp'):
            p = os.path.join(retry, 'images', safe(page) + '.' + ext)
            if os.path.exists(p): cands.append((0, p))
    for i, fn in enumerate(im.get(page, [])):
        p = os.path.join(main, 'images', safe(fn))
        if os.path.exists(p): cands.append((1 + (0 if 'anime' in fn.lower() else 5) + i, p))
    if not cands: print('SANS IMAGE', id); continue
    src = sorted(cands)[0][1]
    shutil.copy(src, os.path.join(dst, id + '.' + src.rsplit('.', 1)[1].lower())); n += 1
print(n, 'images')
