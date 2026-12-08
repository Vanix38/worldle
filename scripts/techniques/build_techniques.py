"""Mode « Technique » : construit data/techniques/<univers>.json et les vidéos.

Usage : python3 scripts/techniques/build_techniques.py <univers> <dossier des GIFs bruts>

- scripts/techniques/<univers>.tsv : perso <TAB> technique (VF) <TAB> fichier source (GIF ou WebP animé)
- vidéos mp4 (h264, sans son, 360 px, 8 s max) dans public/universes/<univers>/techniques/<hash>.mp4
  Le nom est un hash : il ne doit pas donner le perso.
Les fichiers bruts viennent des wikis fandom / Tenor, téléchargés via le navigateur (browser-grab.js).
"""
import hashlib, json, os, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
uni, raw = sys.argv[1], sys.argv[2]
tsv = os.path.join(ROOT, 'scripts', 'techniques', f'{uni}.tsv')
out_dir = os.path.join(ROOT, 'public', 'universes', uni, 'techniques')
os.makedirs(out_dir, exist_ok=True)
chars = {c['id'] for c in json.load(open(os.path.join(ROOT, 'data', f'{uni}.json')))['characters']}
result, missing, used = {}, [], set()
source = None
for line in open(tsv, encoding='utf-8'):
    line = line.rstrip('\n')
    if line.startswith('# source:'):
        source = line[len('# source:'):].strip()
    if not line.strip() or line.startswith('#'):
        continue
    cid, name, src = line.split('\t')[:3]
    if cid not in chars:
        sys.exit(f'perso inconnu : {cid}')
    path = os.path.join(raw, src)
    if not os.path.exists(path):
        missing.append(src)
        continue
    h = hashlib.sha1(f'{uni}|{src}'.encode()).hexdigest()[:12]
    dst = os.path.join(out_dir, f'{h}.mp4')
    used.add(f'{h}.mp4')
    if not os.path.exists(dst):
        subprocess.run([sys.executable, os.path.join(ROOT, 'scripts', 'techniques', 'gif_to_mp4.py'), path, dst], check=True)
    result.setdefault(cid, []).append({'name': name, 'file': f'{h}.mp4'})
for f in os.listdir(out_dir):
    if f not in used:
        os.remove(os.path.join(out_dir, f))
data = {'source': source or '', 'characters': dict(sorted(result.items()))}
os.makedirs(os.path.join(ROOT, 'data', 'techniques'), exist_ok=True)
with open(os.path.join(ROOT, 'data', 'techniques', f'{uni}.json'), 'w', encoding='utf-8') as fh:
    json.dump(data, fh, ensure_ascii=False, indent=2)
    fh.write('\n')
size = sum(os.path.getsize(os.path.join(out_dir, f)) for f in used)
print(f'{uni}: {len(used)} vidéos, {len(result)} persos, {size/1e6:.1f} Mo, manquants: {missing}')
