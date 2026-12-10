"""Build data/the-walking-dead.json from the Walking Dead Wiki snapshot.

Usage: python3 build_twd.py <wiki-snapshot.json> <ids.json> <overrides.json> <out.json> <communities.json>

communities.json comes from communities.py (guessed community timeline per wiki page);
overrides.json « community » (a timeline) replaces it for a character.
"""
import json, re, sys, datetime, collections, unicodedata

snap = json.load(open(sys.argv[1]))
ids = json.load(open(sys.argv[2]))
ov = json.load(open(sys.argv[3]))
OUT = sys.argv[4]
COMM = json.load(open(sys.argv[5]))

SER = {
    'TV Series Episodes': ('TWD', 'The Walking Dead'),
    'Fear the Walking Dead Episodes': ('Fear', 'Fear the Walking Dead'),
    'World Beyond Episodes': ('World Beyond', 'World Beyond'),
    'Dead City Episodes': ('Dead City', 'Dead City'),
    'Daryl Dixon Episodes': ('Daryl Dixon', 'Daryl Dixon'),
    'The Ones Who Live Episodes': ('TOWL', 'The Ones Who Live'),
    'Tales of the Walking Dead Episodes': ('Tales', 'Tales of the Walking Dead'),
}


def pdate(s):
    m = re.search(r'([A-Z][a-z]+)\s+(\d+),\s*(\d{4})', s)
    return datetime.datetime.strptime(' '.join(m.groups()), '%B %d %Y').date()


EPS = {}
for t, (cat, sea, num, air) in snap['eps'].items():
    short, full = SER[cat]
    EPS[t] = dict(short=short, full=full, season=int(sea), num=int(num), air=pdate(air))


def label(e):
    return f"{e['short']} S{e['season']}, ép. {e['num']}"


def group(e):
    return f"{e['full']} saison {e['season']}"


# Season groups ordered by premiere date, episodes by number inside.
seasons = collections.defaultdict(list)
for e in EPS.values():
    seasons[group(e)].append(e)
season_order = sorted(seasons, key=lambda g: min(e['air'] for e in seasons[g]))
ORDER = {g: [label(e) for e in sorted(seasons[g], key=lambda e: e['num'])] for g in season_order}
RANK = {}
for g in season_order:
    for lab in ORDER[g]:
        RANK[lab] = len(RANK)

BAD = re.compile(r'Archiv|Photograph|Voice Only|Video Tape|Ultrasound|Drawing|Zombified Voice|Voice;', re.I)

GROUPS = {
    'Alexandria Safe-Zone': 'Alexandria', 'Hilltop Colony': 'Hilltop', 'The Kingdom': 'Le Royaume',
    'Oceanside': 'Oceanside', 'The Saviors': 'Sauveurs', 'The Sanctuary': 'Sauveurs',
    'The Whisperers': 'Chuchoteurs', 'The Commonwealth': 'Commonwealth', 'Commonwealth Army': 'Commonwealth',
    "Rick's Group": 'Groupe de Rick', 'The Prison': 'La Prison', 'Woodbury': 'Woodbury',
    'Terminus': 'Terminus', 'Greene Family Farm': 'Ferme des Greene', 'Atlanta Survivor Camp': "Camp d'Atlanta",
    'Civic Republic of Philadelphia': 'République civique', 'Civic Republic Military': 'République civique',
    'The Pioneers': 'Pionniers', "Madison's Group": 'Groupe de Madison', "Morgan's Group": 'Groupe de Morgan',
    'Broke Jaw Ranch': 'Broke Jaw Ranch', 'PADRE': 'PADRE', 'The Proctors': 'Proctors',
    'Union of Hope': "Union de l'Espoir", 'The Caravan': 'La Caravane', 'Valley Town': 'Valley Town',
    'Campus Colony': 'Campus Colony', 'The Endlings': 'Endlings', 'New Babylon Federation': 'Nouvelle Babylone',
    'The Burazi': 'Nouvelle Babylone', 'Gonzalez Dam': 'Barrage Gonzalez', 'Dell Diamond Baseball Stadium': 'Stade Dell Diamond',
    "Strand's Tower": 'Tour de Strand', 'Abigail Vineyard': 'Vignoble Abigail', 'Tank Town': 'Tank Town',
    'The Gearheads': 'Gearheads', 'Demimonde': 'Demimonde', 'El Alcázar': "L'Alcázar", 'The Claimers': 'Claimers',
    'The Wardens': 'Wardens', 'The Vultures (Fear)': 'Vautours', 'Rosarito Beach Hotel': 'Hôtel Rosarito',
    'Abraham\'s Group': "Groupe d'Abraham", 'Magna\'s Group': 'Groupe de Magna', 'The Bricks': 'The Bricks',
    'Cold Storage': 'Cold Storage', 'Abbey of Saint Bernadette': 'Abbaye de Sainte-Bernadette',
    'La Colonia': 'La Colonia', 'El Bazar': 'El Bazar', 'Hopi Tribe': 'Tribu Hopi', 'The Reapers': 'Faucheurs',
    'Meridian': 'Meridian', "Martinez' Camp": 'Camp de Martinez', 'Grady Memorial Hospital': 'Hôpital Grady',
    "Daryl's Group": 'Groupe de Daryl', "Maggie's Community": 'Communauté de Maggie', 'MADRE': 'MADRE',
}

STATUS = {'Alive': 'Vivant', 'Dead': 'Mort', 'Undead': 'Mort', 'Unknown': 'Inconnu'}


def strip(s):
    s = re.sub(r'<ref[^>]*/>|<ref[\s\S]*?</ref>', '', s)
    s = re.sub(r'\{\{[^{}]*\}\}', '', s)
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'<[^>]+>', ';', s)
    return s.replace("'''", '').replace("''", '').strip()


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def initials(name):
    return '. '.join(w[0].upper() for w in re.split(r'[\s-]+', name) if w and w[0].isalpha()) + '.'


chars = []
for title, imgid in ids.items():
    c = snap['chars'][title]
    f = c['f']
    o = ov.get(title, {})
    if o.get('drop'):
        continue
    apps = []
    for a in c['apps']:
        ser, sea, ep, note = a.split('¦')
        if ep in EPS and not BAD.search(note):
            apps.append(label(EPS[ep]))
    apps = sorted(set(apps), key=RANK.get)
    if not apps:
        print('no apps', title)
        continue
    name = o.get('name') or re.sub(r'^Dr\.\s+', '', strip(f.get('name', title)))
    series = sorted({lab.split(' S')[0] for lab in apps})
    full = {v[0]: v[1] for v in SER.values()}
    series_full = sorted({full[s] for s in series}, key=lambda s: [v[1] for v in SER.values()].index(s))
    status = STATUS.get(f.get('status', '').strip(), 'Inconnu')
    ch = {'id': slug(name), 'name': name, '_img': imgid, '_title': title}
    al = []
    for a in re.split(r';|\n', strip(f.get('aliases', ''))):
        a = re.sub(r'\(.*?\)', '', a).strip(' *,')
        if a and a.lower() != name.lower() and len(a) < 40:
            al.append(a)
    full_name = strip(f.get('name', ''))
    if full_name and full_name != name:
        al.insert(0, full_name)
    al += o.get('aliases', [])
    if al:
        ch['aliases'] = list(dict.fromkeys(al))
    ch['firstAppearance'] = o.get('first') or apps[0]
    ch['series'] = series_full
    ch['gender'] = {'Male': 'Homme', 'Female': 'Femme'}.get(f.get('gender', '').strip(), 'Inconnu')
    tl = o.get('community') or COMM.get(title) or [{'value': 'Aucun'}]
    ch['community'] = tl[-1]['value']
    if len(tl) > 1:
        ch['communityTimeline'] = tl
    ch['status'] = o.get('status') or status
    if ch['status'] == 'Mort' and 'statusTimeline' not in o:
        m = re.search(r'\[\[([^\]|]*)', f.get('death episode', ''))
        dep = m and m.group(1)
        if dep in EPS:
            dl = label(EPS[dep])
            if RANK[dl] > RANK[ch['firstAppearance']]:
                ch['statusTimeline'] = [{'value': 'Vivant'}, {'value': 'Mort', 'from': dl}]
    n = len(apps)
    diff = 'Très facile' if n >= 50 else 'Facile' if n >= 20 else 'Moyen' if n >= 9 else 'Difficile' if n >= 4 else 'Impossible'
    ch['difficulty'] = o.get('difficulty') or diff
    actor = strip(f.get('actor', '')).split(';')[0].strip()
    ch['hint1'] = actor or 'Inconnu'
    ch['hint2'] = initials(name)
    ch['_n'] = n
    ch['_title'] = title
    chars.append(ch)

# Disambiguate same display names with the series of first appearance.
cnt = collections.Counter(c['name'] for c in chars)
for c in chars:
    if cnt[c['name']] > 1:
        short = c['firstAppearance'].split(' S')[0]
        c.setdefault('aliases', []).insert(0, c['name'])
        c['name'] = f"{c['name']} ({short})"
        c['id'] = slug(c['name'])
assert len({c['id'] for c in chars}) == len(chars), collections.Counter(c['id'] for c in chars).most_common(3)

chars.sort(key=lambda c: (-c['_n'], c['name']))
fm = {
    'series': {'header': 'Séries', 'fonction': 'Multivalue',
               'description': 'Séries de la franchise où le personnage apparaît à l\'écran (The Walking Dead, Fear the Walking Dead, World Beyond, Dead City, Daryl Dixon, The Ones Who Live, Tales of the Walking Dead). Orange si une série est commune.'},
    'gender': {'header': 'Genre', 'fonction': 'Classique', 'columnWidth': 'small', 'description': 'Homme ou Femme.'},
    'community': {'header': 'Communauté', 'fonction': 'Classique',
                  'description': "Communauté ou groupe dont le personnage fait partie (Alexandria, Hilltop, Sauveurs, Chuchoteurs, Commonwealth, République civique…), « Aucun » sinon. Sans spoiler : c'est sa communauté au dernier épisode que tu as coché, elle change s'il en rejoint une autre plus tard."},
    'status': {'header': 'Statut', 'fonction': 'Classique', 'columnWidth': 'small',
               'description': "Vivant, Mort ou Inconnu (les morts revenus en rôdeur comptent comme Mort). Sans spoiler : un personnage mort après sa 1ʳᵉ apparition reste Vivant tant que l'épisode de sa mort n'est pas coché."},
    'firstAppearance': {'header': '1ʳᵉ apparition', 'fonction': 'Comparaison', 'order': ORDER,
                        'description': "Épisode de la 1ʳᵉ apparition à l'écran, toutes séries confondues, dans l'ordre de diffusion. ↑ = plus tôt ; ↓ = plus tard. Sert aussi au filtre « Qu'as-tu déjà vu ? »."},
    'difficulty': {'header': 'Difficulté', 'fonction': 'Comparaison', 'columnWidth': 'small',
                   'order': ['Très facile', 'Facile', 'Moyen', 'Difficile', 'Impossible'],
                   'description': "Facilité à deviner le personnage (nombre d'épisodes). Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
    'aliases': {'header': 'Alias', 'fonction': 'Recherche', 'description': 'Noms complets, surnoms et titres, utilisés pour la recherche.'},
    'hint1': {'header': 'Indice 1', 'fonction': 'Indice', 'hint': {'prompt': 'Interprète', 'icon': 'FaTheaterMasks'},
              'description': "Acteur ou actrice qui joue le personnage."},
    'hint2': {'header': 'Indice 2', 'fonction': 'Indice', 'hint': {'prompt': 'Initiales', 'icon': 'FaFont'},
              'description': 'Initiales du nom du personnage.'},
}
out_chars = []
for c in chars:
    out_chars.append({k: v for k, v in c.items() if not k.startswith('_')})
prev = {k: round(sum(1 for c in out_chars if c.get(k) not in (None, [], '')) / len(out_chars), 3) for k in fm}
out = {'id': 'the-walking-dead', 'name': 'The Walking Dead', 'fieldMapping': fm, 'fieldPrevalence': prev, 'characters': out_chars}
json.dump(out, open(OUT, 'w'), ensure_ascii=False, indent=2)
json.dump({c['id']: c['_img'] for c in chars}, open('imgmap.json', 'w'), indent=0)
if len(sys.argv) > 6:
    json.dump([[c['_title'], c['name'], c['_n'], c.get('communityTimeline') or [{'value': c['community']}]] for c in chars], open(sys.argv[6], 'w'), ensure_ascii=False)
print(len(out_chars), collections.Counter(c['difficulty'] for c in out_chars), sum(1 for c in out_chars if 'statusTimeline' in c))
