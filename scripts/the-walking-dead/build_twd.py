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
JOBS = json.load(open(__file__.rsplit('/', 1)[0] + '/roles_fr.json' if '/' in __file__ else 'roles_fr.json'))['jobs']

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


COUNTRY = {
    'American': 'États-Unis', 'French': 'France', 'Spanish': 'Espagne', 'Mexican': 'Mexique', 'English': 'Royaume-Uni',
    'English/Japanese': 'Royaume-Uni', 'Croatian': 'Croatie', 'South African': 'Afrique du Sud',
}
ANIMALS = {'Belgian Malinois', 'Mustang', 'Bengal Tiger', 'Bloodhound', 'Tabby', 'Grizzly Bear'}


def nationality(eth, cats):
    """Pays d'après le champ « ethnicity » de l'infobox (ex. « African-French » → France)."""
    eth = strip(eth).strip()
    if eth in ANIMALS or 'Animals' in cats:
        return 'Animal'
    if eth in COUNTRY:
        return COUNTRY[eth]
    m = re.search(r'-([A-Za-z ]+)$', eth)
    return COUNTRY.get(m.group(1).strip(), 'Inconnu') if m else 'Inconnu'


AGE_ORDER = ['Enfant', 'Ado', '20 ans', '30 ans', '40 ans', '50 ans', '60 ans et +']
AGE_STEP = {'Early': 2, 'Early to Mid': 3.5, 'Mid': 5, 'Mid to Late': 6.5, 'Late': 8}


def age_bracket(raw):
    """Âge à la 1re apparition : 1re valeur de l'infobox hors flashback (les suivantes sont après des ellipses)."""
    entries = [e for e in re.split(r'<br\s*/?>|\n', raw) if strip(e).strip(' ;')]
    kept = [e for e in entries if not re.search(r'flashback', e, re.I)] or entries
    first = re.split(r';', strip(kept[0]).replace("40's", '40s'))[0].strip() if kept else ''
    if not first or first == 'Unknown':
        return 'Inconnu'
    if re.search(r'month|Newborn|Pre-Teen', first, re.I):
        return 'Enfant'
    m = re.match(r'(\d+)', first)
    if m:
        age = int(m.group(1))
    else:
        parts = re.findall(r'(Early to Mid|Mid to Late|Early|Mid|Late)\s*(\d+0s|Teens)?', first)
        vals, decade = [], None
        for step, dec in reversed(parts):
            decade = dec or decade
            base = 13 if decade == 'Teens' else int(decade[:-1])
            vals.append(base + (AGE_STEP[step] * 0.7 if decade == 'Teens' else AGE_STEP[step]))
        if not vals:
            return 'Inconnu'
        age = sum(vals) / len(vals)
    if age < 13:
        return 'Enfant'
    if age < 20:
        return 'Ado'
    if age >= 60:
        return '60 ans et +'
    return f'{int(age // 10) * 10} ans'


ROLE_CATS = [
    ('Personnage principal', lambda c: c.startswith('Main Characters') or c in ('Protagonist', 'Deuteragonist', 'Tritagonist')),
    ('Leader', lambda c: c == 'Leaders'),
    ('Antagoniste', lambda c: c.startswith('Antagonists') or c in ('Primary Antagonists', 'Secondary Antagonists', 'Tertiary Antagonists')),
    ('Militaire', lambda c: c in ('Military', 'Civic Republic Military', 'Commonwealth Army')),
    ('Médecin', lambda c: c == 'Medics'),
    ('Politicien', lambda c: c == 'Politicians'),
    ('Animal', lambda c: c == 'Animals'),
]


def roles(cats):
    out = [r for r, test in ROLE_CATS if any(test(c) for c in cats)]
    return out or ['Survivant']


FEM = {'Écrivain': 'Écrivaine', 'Éducateur': 'Éducatrice', 'Vendeur': 'Vendeuse', 'Homme d\'affaires': 'Femme d\'affaires',
       'Soigneur': 'Soigneuse', 'Assistant': 'Assistante', 'Conseiller': 'Conseillère', 'Fermier': 'Fermière', 'Adjoint du shérif': 'Adjointe du shérif',
       'Étudiant': 'Étudiante', 'Lycéen': 'Lycéenne', 'Écolier': 'Écolière', 'Collégien': 'Collégienne', 'Infirmier': 'Infirmière',
       'Policier': 'Policière', 'Serveur': 'Serveuse', 'Chanteur': 'Chanteuse', 'Coiffeur': 'Coiffeuse', 'Professeur': 'Professeure',
       'Chercheur': 'Chercheuse', 'Avocat': 'Avocate', 'Retraité': 'Retraitée', 'Employé': 'Employée', 'Ouvrier': 'Ouvrière',
       'Mécanicien': 'Mécanicienne', 'Pharmacien': 'Pharmacienne', 'Généticien': 'Généticienne', 'Musicien': 'Musicienne',
       'Ingénieur': 'Ingénieure', 'Chirurgien': 'Chirurgienne', 'Vétérinaire': 'Vétérinaire', 'Élève policier': 'Élève policière',
       'Barman': 'Barmaid', 'Comédien': 'Comédienne', 'Entraîneur': 'Entraîneuse', 'Psychiatre': 'Psychiatre', 'Soldat': 'Soldate',
       'Homme politique': 'Femme politique', 'Routier': 'Routière', 'Interne': 'Interne', 'Livreur': 'Livreuse', 'Magicien': 'Magicienne',
       'Gérant': 'Gérante', 'Directeur': 'Directrice', 'Documentariste': 'Documentariste', 'Critique': 'Critique', 'Marin': 'Marin'}


def job(occ, cats, gender):
    """Métier avant l'apocalypse (dernière entrée de la section Pre-Apocalypse de l'infobox, la plus récente)."""
    o = re.sub(r'<ref[^>]*/>|<ref[\s\S]*?</ref>', '', occ)
    for _ in range(3):
        o = re.sub(r'\{\{[^{}]*\}\}', '', o)
    o = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', o)
    o = re.sub(r'<[^>]+>', '\n', o).replace("'''", '')
    m = re.search(r'Pre-Apocalypse(.*?)(Post-Apocalypse|$)', o, re.S)
    items = [i.strip(' *:;').replace("\'\'", '') for i in m.group(1).split('\n') if i.strip(' *:;&')] if m else []
    items = [i for i in items if not i.startswith('Pre ')]
    if not items:
        return ('Née' if gender == 'Femme' else 'Né') + ' après l\'apocalypse' if 'Born Into the Apocalypse' in cats or 'Babies' in cats else 'Inconnu'
    first = re.sub(r'^(Former|Assumed|Possible)\s+', '', items[-1])
    fr = JOBS.get(first)
    if fr is None:
        print('job?', first)
        return 'Inconnu'
    if gender == 'Femme':
        for m_, f_ in FEM.items():
            if fr.startswith(m_):
                fr = f_ + fr[len(m_):]
                break
    return fr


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
    cats = c['cats']
    ch['nationality'] = o.get('nationality') or nationality(f.get('ethnicity', ''), cats)
    ch['ageGroup'] = o.get('ageGroup') or age_bracket(f.get('age', ''))
    ch['role'] = o.get('role') or roles(cats)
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
    ch['hint1'] = initials(name)
    ch['hint2'] = o.get('job') or job(f.get('occupation', ''), cats, ch['gender'])
    ch['hint3'] = actor or 'Inconnu'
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
    'nationality': {'header': 'Nationalité', 'fonction': 'Classique',
                    'description': "Pays d'origine du personnage (États-Unis, France, Espagne, Mexique…), d'après le wiki. « Animal » pour les animaux."},
    'ageGroup': {'header': "Tranche d'âge", 'fonction': 'Comparaison', 'columnWidth': 'small', 'order': AGE_ORDER,
                 'description': "Âge du personnage à sa 1ʳᵉ apparition, d'après le wiki : Enfant (< 13 ans), Ado, 20 ans, 30 ans, 40 ans, 50 ans, 60 ans et +. ↑ = plus vieux ; ↓ = plus jeune."},
    'role': {'header': 'Rôle', 'fonction': 'Multivalue',
             'description': "Rôle du personnage dans les séries, d'après les catégories du wiki : Personnage principal, Leader, Antagoniste, Militaire, Médecin, Politicien, Animal ; « Survivant » sinon. Orange si au moins un rôle est commun."},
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
    'hint1': {'header': 'Indice 1', 'fonction': 'Indice', 'hint': {'prompt': 'Initiales', 'icon': 'FaFont'},
              'description': 'Initiales du nom du personnage.'},
    'hint2': {'header': 'Indice 2', 'fonction': 'Indice', 'hint': {'prompt': "Métier avant l'apocalypse", 'icon': 'FaBriefcase'},
              'description': "Métier ou activité du personnage avant l'apocalypse, d'après le wiki (« Né après l'apocalypse » ou « Inconnu » sinon)."},
    'hint3': {'header': 'Indice 3', 'fonction': 'Indice', 'hint': {'prompt': 'Interprète', 'icon': 'FaTheaterMasks'},
              'description': "Acteur ou actrice qui joue le personnage."},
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
