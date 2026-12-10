"""Extrait du dump du wiki Jujutsu Kaisen (pages.json EN + pages-fr.json FR) une ligne par perso
vu dans l'anime (champ debutanime = épisode ou film 0, hors « (Mentioned) »).
Usage : python3 extract-wiki.py <dossier du zip> > wiki.tsv"""
import json, re, sys, os
D = sys.argv[1]
p = json.load(open(os.path.join(D, 'pages.json')))
fr = json.load(open(os.path.join(D, 'pages-fr.json')))

def field(w, k):
    m = re.search(r'\|\s*' + k + r'\s*=(.*?)(?=\n\s*\||\n\}\})', w, re.S)
    return m.group(1).strip() if m else ''

def clean(s):
    s = re.sub(r'\{\{(Ref|Qref|Sub)[^{}]*\}\}', '', s)
    s = re.sub(r'<ref.*?(/>|</ref>)', '', s, flags=re.S)
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'<br\s*/?>', ' / ', s)
    s = re.sub(r'<[^>]+>', '', s)
    s = re.sub(r"''+", '', s)
    return re.sub(r'\s+', ' ', s).strip(' /')

def first_ep(da):
    da = re.sub(r'\(Mentioned\)', 'MENTIONED', da)
    opts = []
    for m in re.finditer(r'(Episode (\d+)|Jujutsu Kaisen 0: The Movie)(\s*MENTIONED)?', da):
        if m.group(3): continue
        opts.append(int(m.group(2)) if m.group(2) else 0)
    if not opts: return ''
    # le film 0 sort entre la saison 1 (ép. 24) et la saison 2 (ép. 25) : on garde l'apparition la plus tôt
    key = lambda n: 24.5 if n == 0 else n
    n = min(opts, key=key)
    return 'Film' if n == 0 else str(n)

out = []
for t, v in p.items():
    w = v['wikitext']
    if not re.search(r'Character.Infobox', w): continue
    da = field(w, 'debutanime')
    m1 = re.search(r'\|\s*debutanime\s*=(.*)', w)
    if not re.search(r'Episode|Movie', da) and m1: da = m1.group(1)
    ep = first_ep(da)
    if not ep: continue
    frt = next((l['title'] for l in v['langlinks'] if l['lang'] == 'fr'), '')
    fw = fr.get(frt, {}).get('wikitext', '')
    out.append([t, ep, clean(field(w, 'gender')), clean(field(w, 'race')), clean(field(w, 'status')),
                clean(field(w, 'age'))[:40], clean(field(w, 'height'))[:30], clean(field(w, 'affiliation'))[:120],
                clean(field(w, 'class'))[:40], clean(field(w, 'occupation'))[:80],
                frt, clean(field(fw, 'sort'))[:80], clean(field(fw, 'rang'))[:40], clean(field(fw, 'affiliation'))[:120],
                clean(field(fw, 'espèce'))[:40], clean(field(fw, 'alias'))[:100]])
print('\t'.join(['page', 'ep', 'gender', 'race', 'status', 'age', 'height', 'affiliation', 'class', 'occupation',
                 'fr', 'sort', 'rang', 'affiliation_fr', 'espece', 'alias_fr']))
for r in sorted(out, key=lambda r: (24.5 if r[1] == 'Film' else int(r[1]), r[0])):
    print('\t'.join(r))
