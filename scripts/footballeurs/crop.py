"""Recadre les photos brutes (/tmp/fb/raw/<Qid>.jpg) sur le visage -> public/universes/footballeurs/characters/<id>.webp (320x320).
Usage : python3 scripts/footballeurs/crop.py"""
import cv2, os, json, sys
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(D, '..', '..')
RAW = '/tmp/fb/raw'; OUT = os.path.join(ROOT, 'public/universes/footballeurs/characters')
wd = json.load(open(os.path.join(D, 'wikidata.json')))['P']
data = json.load(open(os.path.join(ROOT, 'data/footballeurs.json')))
roster = {l.split('|')[1]: l.split('|')[0] for l in open(os.path.join(D, 'roster.tsv'), encoding='utf-8') if not l.startswith('#')}
# Recadrages manuels : fraction (cx, cy, côté) de l'image brute
MANUAL = json.load(open(os.path.join(D, 'crops.json'))) if os.path.exists(os.path.join(D, 'crops.json')) else {}
casc = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
nof = []
for c in data['characters']:
    q = wd[roster[c['name']]]['q']; f = f'{RAW}/{q}.jpg'
    im = Image.open(f).convert('RGB'); w, h = im.size
    if c['id'] in MANUAL:
        fx, fy, fs = MANUAL[c['id']]; side = fs * min(w, h); cx, cy = fx * w, fy * h
        x0 = max(0, min(w - side, cx - side / 2)); y0 = max(0, min(h - side, cy - side / 2))
    else:
        g = cv2.cvtColor(cv2.imread(f), cv2.COLOR_BGR2GRAY)
        fs = casc.detectMultiScale(g, 1.1, 5, minSize=(int(w * 0.06), int(w * 0.06)))
        if not len(fs): fs = casc.detectMultiScale(g, 1.05, 3, minSize=(int(w * 0.04), int(w * 0.04)))
        if len(fs):
            x, y, fw, fh = max(fs, key=lambda r: r[2] * r[3]); cx, cy = x + fw / 2, y + fh / 2
            side = min(w, h, max(fw * 2.6, min(w, h) * 0.45))
        else:
            nof.append(c['id']); cx = w / 2; side = min(w, h); cy = side / 2 if h > w else h / 2
        x0 = max(0, min(w - side, cx - side / 2)); y0 = max(0, min(h - side, cy - side * 0.45))
    im.crop((int(x0), int(y0), int(x0 + side), int(y0 + side))).resize((320, 320), Image.LANCZOS).save(f"{OUT}/{c['id']}.webp", 'WEBP', quality=82)
print(len(data['characters']), 'noface', nof)
