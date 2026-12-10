"""Lit le dump du wiki Bleach (pages-en-*.json) et calcule, pour chaque perso, ses apparitions à l'écran.
Usage : python3 scripts/bleach/appearances.py <dossier du dump> <sortie json>"""
import json, glob, re, sys, collections
src, out = sys.argv[1], sys.argv[2]
en = {}
for f in sorted(glob.glob(src + '/pages-en-*.json')): en.update(json.load(open(f)))
# redirections : titre demandé -> titre réel
redir = {p['from']: t for t, p in en.items() if p.get('from')}
def canon(t):
    t = t.strip().replace('_', ' ')
    t = t[0].upper() + t[1:] if t else t
    return redir.get(t, t)
eps = {}
for t, p in en.items():
    m = re.search(r'\|episodenumber\s*=\s*(\d+)', p['wikitext'])
    if m and 'Category:Episodes' in p['categories']: eps[int(m.group(1))] = t
SKIP = re.compile(r'\((?:mentioned|voice|picture|photo|image|portrait|silhouette|statue|drawing|corpse|name only|cameo in picture)', re.I)
app = collections.defaultdict(list)  # perso -> [(ep, note)]
for n, t in sorted(eps.items()):
    w = en[t]['wikitext']
    i = w.find('Characters in Order of Appearance')
    if i < 0: continue
    sec = w[i:].split('\n==', 1)[0] if '\n==' in w[i:] else w[i:]
    sec = w[i:w.find('\n==', i + 5)] if w.find('\n==', i + 5) > 0 else w[i:]
    for line in sec.split('\n'):
        m = re.match(r'\s*[#*]+\s*\[\[([^\]|#]+)(?:\|[^\]]*)?\]\](.*)', line)
        if not m: continue
        note = m.group(2).strip()
        app[canon(m.group(1))].append((n, note))
json.dump({'episodes': {n: t for n, t in eps.items()}, 'appearances': app}, open(out, 'w'), ensure_ascii=False)
print(len(eps), 'épisodes,', len(app), 'persos cités')
