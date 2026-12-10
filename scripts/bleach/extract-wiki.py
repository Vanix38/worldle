"""Extrait du dump du wiki Bleach (pages téléchargées par la page « Tout télécharger ») les données utiles
à chaque personnage vu dans l'anime : 1ʳᵉ apparition, apparitions, champs d'infobox, nom FR, images.

Usage : python3 -I scripts/bleach/extract-wiki.py <sortie wiki-data.json> <dossier dump> [<dossier dump> …]
Chaque dossier contient pages-en-*.json et pages-fr.json (+ images/)."""
import json, glob, re, sys, os, collections
out, dirs = sys.argv[1], sys.argv[2:]
en, fr, imgs, have = {}, {}, {}, {}
for d in dirs:
    for f in sorted(glob.glob(d + '/pages-en-*.json')): en.update(json.load(open(f)))
    if os.path.exists(d + '/pages-fr.json'):
        r = json.load(open(d + '/pages-fr.json')); fr.update(r.get('fr', {})); imgs.update(r.get('images', {}))
    if os.path.isdir(d + '/images'):
        for f in os.listdir(d + '/images'): have[f] = os.path.join(d, 'images', f)
redir = {p['from']: t for t, p in en.items() if p.get('from')}
def canon(t):
    t = t.strip().replace('_', ' ')
    t = (t[0].upper() + t[1:]) if t else t
    return redir.get(t, t)
safe = lambda f: re.sub(r'\.(png|webp|gif|jpe?g)$', '', re.sub(r'[^A-Za-z0-9._()-]+', '_', f), flags=re.I) + '.jpg'
def clean(s):
    s = re.sub(r'<ref[^>]*/>|<ref.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'\{\{Qref[^}]*\}\}|\{\{foot[^}]*\}\}', '', s)
    s = re.sub(r'\{\{[Tt]ranslation\|([^|}]*)[^}]*\}\}', r'\1', s)
    s = re.sub(r'\[\[(?:File|Image|Fichier):[^\]]*\]\]', '', s)
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'\[https?://\S+ ([^\]]*)\]', r'\1', s)
    s = re.sub(r"'''?", '', s)
    return re.sub(r'<br\s*/?>', ' / ', s).strip()
def field(head, k):
    m = re.search(r'\n\s*\|\s*' + k + r'\s*=([^\n]*)', head, re.I)
    return clean(m.group(1)) if m else ''

# épisodes et listes d'apparition
eps = {}
for t, p in en.items():
    m = re.search(r'\|\s*episodenumber\s*=\s*(\d+)', p['wikitext'])
    if m and 'Category:Episodes' in p['categories']: eps[int(m.group(1))] = t
app = collections.defaultdict(list)
for n, t in sorted(eps.items()):
    w = en[t]['wikitext']; i = w.find('Characters in Order of Appearance')
    if i < 0: continue
    j = w.find('\n==', i + 5); sec = w[i:j if j > 0 else None]
    for line in sec.split('\n'):
        m = re.match(r'\s*[#*]+\s*\[\[([^\]|#]+)(?:\|[^\]]*)?\]\](.*)', line)
        if m: app[canon(m.group(1))].append([n, clean(m.group(2))])
MOVIES = {'Memories of Nobody': 'Memories of Nobody', 'DiamondDust': 'The DiamondDust Rebellion', 'Diamond Dust': 'The DiamondDust Rebellion', 'Fade to Black': 'Fade to Black', 'Hell Verse': 'The Hell Verse'}
CH = {'Category:Characters', 'Category:Anime Original Characters', 'Category:Movie Original Characters'}
GROUP = {'Category:Organizations', 'Category:Races', 'Category:List', 'Category:Disambiguation'}
data = {}
for t, p in en.items():
    if '/' in t or t.startswith(('File:', 'Category:')): continue
    w = p['wikitext']
    if not (CH & set(p['categories']) or 'Character Template' in w[:5000]) or GROUP & set(p['categories']): continue
    head = w.split('\n==')[0]
    k = head.find('Character Template')
    if k > 0: head = head[k:]  # saute le « Parent Tab Template » (son « height » est une hauteur d'onglet)
    ad = re.search(r'\n\s*\|\s*anime debut\s*=([^\n]*)', head)
    ad = ad.group(1) if ad else ''
    deb = [int(x) for x in re.findall(r'Episode (\d+)', ad)]
    movie = next((v for k, v in MOVIES.items() if k in ad), None)
    ap = app.get(t, [])
    if not deb and not movie and not ap: continue
    lead = clean(re.sub(r'\{\{(?!translation)[^{}]*\}\}', '', w[w.find('}}\n', w.find('Character Template')) + 3:]).split('\n==')[0])[:400] if 'Character Template' in w else ''
    frt = [l['title'] for l in p['langlinks'] if l['lang'] == 'fr']
    frp = fr.get(frt[0]) if frt else None
    frhead = frp['wikitext'].split('\n==')[0] if frp else ''
    files = [f for f in imgs.get(t, []) if safe(f) in have]
    gal = re.search(r'\|\s*image\s*=\s*<gallery>(.*?)</gallery>', head, re.S)
    data[t] = {
        'debut': min(deb + [a[0] for a in ap]) if (deb or ap) else None,
        'debutField': min(deb) if deb else None,
        'movie': movie,
        'appearances': ap,
        'categories': [c[9:] for c in p['categories']],
        'animeOnly': bool({'Category:Anime Original Characters', 'Category:Anime Only'} & set(p['categories'])),
        'movieOnly': 'Category:Movie Original Characters' in p['categories'],
        'deceased': 'Category:Deceased' in p['categories'],
        **{k.replace(' ', '_'): field(head, k) for k in ['race', 'gender', 'height', 'age', 'affiliation', 'previous affiliation', 'occupation', 'previous occupation', 'position', 'previous position', 'profession', 'division', 'previous division', 'team', 'previous team', 'partner', 'relatives', 'shikai', 'bankai', 'resurrección', 'vollstandig', 'epithet', 'doll name', 'fullbring', 'signature skill', 'spirit weapon', 'title', 'manga debut']},
        'lead': lead,
        'frTitle': frt[0] if frt else None,
        'frOccupation': field(frhead, 'occupation'), 'frRace': field(frhead, 'race'), 'frAffiliation': field(frhead, 'affiliation'),
        'images': [have[safe(f)] for f in files],
        'imageLabels': re.findall(r'\n([^|\n]+\.(?:png|jpe?g|gif|webp))\|([^\n]*)', gal.group(1), re.I) if gal else [],
    }
json.dump({'episodes': {n: en[t]['wikitext'] and t for n, t in sorted(eps.items())}, 'characters': data}, open(out, 'w'), ensure_ascii=False, indent=1)
print(len(eps), 'épisodes,', len(data), 'persos de l\'anime,', sum(1 for v in data.values() if v['images']), 'avec image')

# version compacte utilisée par build-bleach.mjs (versionnée dans le dépôt)
def cm(h):
    m = re.search(r'(\d+(?:\.\d+)?)\s*cm', h)
    return round(float(m.group(1))) if m else None
compact = {t: {'gender': v['gender'], 'height': cm(v['height']), 'first': v['debut'], 'movie': v['movie'],
               'episodes': len({a[0] for a in v['appearances']})} for t, v in sorted(data.items())}
json.dump(compact, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'wiki-data.json'), 'w'), ensure_ascii=False, indent=1)
