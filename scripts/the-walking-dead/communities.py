"""Guess each character's community over time (spoiler-free « Communauté » column).

Usage: python3 communities.py <wiki-snapshot.json> <wiki-sections.json> <out communities.json>

wiki-sections.json = for each character page, the ==Post-Apocalypse== headings in order:
[level, heading text, {link target: count}]. For every season (or episode) section, the
community linked most often (among the communities the wiki lists for the character) becomes
the character's current community, dated at the character's first episode of that season.
Main characters are then corrected by hand in overrides.json (key « community »).
"""
import json, re, sys, collections
sys.path.insert(0, __file__.rsplit('/', 1)[0])

snap = json.load(open(sys.argv[1]))
secs = json.load(open(sys.argv[2]))
OUT = sys.argv[3]

LINK = [
    (r'Alexandria', 'Alexandria'), (r'Hilltop', 'Hilltop'), (r'Kingdom', 'Le Royaume'),
    (r'^The Sanctuary \(TV|Savior', 'Sauveurs'), (r'Whisperer', 'Chuchoteurs'),
    (r'Commonwealth', 'Commonwealth'), (r'Oceanside', 'Oceanside'), (r'Prison', 'La Prison'),
    (r'Woodbury', 'Woodbury'), (r'Terminus', 'Terminus'), (r'Greene Family Farm', 'Ferme des Greene'),
    (r'Atlanta Survivor Camp', "Camp d'Atlanta"), (r'Civic Republic|CRM', 'République civique'),
    (r'Pioneer', 'Pionniers'), (r'PADRE', 'PADRE'), (r'Union of Hope|Union Soldier', "Union de l'Espoir"),
    (r'Broke Jaw', 'Broke Jaw Ranch'), (r'Caravan', 'La Caravane'), (r'Valley Town', 'Valley Town'),
    (r'Campus Colony', 'Campus Colony'), (r'Endling', 'Endlings'), (r'Babylon|Buraz', 'Nouvelle Babylone'),
    (r'Gonzalez Dam', 'Barrage Gonzalez'), (r'Dell Diamond', 'Stade Dell Diamond'),
    (r"Strand's Tower|Tower Resident", 'Tour de Strand'), (r'Abigail', 'Vignoble Abigail'),
    (r'Tank Town', 'Tank Town'), (r'Gearhead', 'Gearheads'), (r'Demimonde', 'Demimonde'),
    (r'Alcázar', "L'Alcázar"), (r'Claimer', 'Claimers'), (r'Warden', 'Wardens'), (r'Vultures', 'Vautours'),
    (r'Rosarito', 'Hôtel Rosarito'), (r'Cold Storage', 'Cold Storage'), (r'Abbey', 'Abbaye de Sainte-Bernadette'),
    (r'La Colonia', 'La Colonia'), (r'El Bazar', 'El Bazar'), (r'Hopi', 'Tribu Hopi'), (r'Reaper', 'Faucheurs'),
    (r'Meridian', 'Meridian'), (r'Grady Memorial', 'Hôpital Grady'), (r'MADRE', 'MADRE'), (r'Bricks', 'The Bricks'),
    (r'Proctor', 'Proctors'),
]
LINK = [(re.compile(p), v) for p, v in LINK]

# Re-use the build script's tables (episodes, labels, GROUPS).
import importlib.util
src = open(__file__.rsplit('/', 1)[0] + '/build_twd.py').read()
head = src.split('\nchars = []')[0]
ns = {'__file__': __file__}
sys_argv = sys.argv
sys.argv = ["x", sys_argv[1], "/dev/null", "/dev/null", "/dev/null", "/dev/null"]
exec(head.replace("ids = json.load(open(sys.argv[2]))", "ids = {}").replace("ov = json.load(open(sys.argv[3]))", "ov = {}").replace("COMM = json.load(open(sys.argv[5]))", "COMM = {}"), ns)
sys.argv = sys_argv
EPS, RANK, label, BAD, GROUPS, SER = ns['EPS'], ns['RANK'], ns['label'], ns['BAD'], ns['GROUPS'], ns['SER']
SHORT = {'TV Series': 'TWD', 'Fear': 'Fear', 'World Beyond': 'World Beyond', 'Dead City': 'Dead City',
         'Daryl Series': 'Daryl Dixon', 'The Ones Who Live': 'TOWL', 'Tales': 'Tales'}


def comm(target):
    for p, v in LINK:
        if p.search(target):
            return v
    return None


labs = {v: k for k, v in RANK.items()}
out = {}
for title, s in secs.items():
    c = snap['chars'].get(title)
    if not c:
        continue
    allowed = {GROUPS[x] for x in c['cats'] if x in GROUPS and not GROUPS[x].startswith(('Groupe ', 'Camp de', 'Communauté de'))}
    apps = []
    for a in c['apps']:
        ser, sea, ep, note = a.split('¦')
        if ep in EPS and not BAD.search(note):
            apps.append(label(EPS[ep]))
    apps = sorted(set(apps), key=RANK.get)
    if not apps:
        continue
    steps = []  # (rank, community)
    date = None
    for lv, h, links in s:
        m = re.match(r'Season (\d+) \((.+)\)$', h)
        if m and m.group(2) in SHORT:
            pre = f"{SHORT[m.group(2)]} S{m.group(1)}, ép. "
            mine = [a for a in apps if a.startswith(pre)]
            date = mine[0] if mine else None
        elif h in EPS:
            lab = label(EPS[h])
            date = lab if lab in apps else date
        elif lv == 3:
            date = None
        if date is None:
            continue
        cnt = collections.Counter()
        for k, v in links.items():
            g = comm(k)
            if g in allowed:
                cnt[g] += v
        if cnt:
            best = max(cnt.values())
            top = [g for g, v in cnt.items() if v == best]
            prev = steps[-1][1] if steps else None
            g = prev if prev in top else sorted(top)[0]
            steps.append((RANK[date], g))
    steps.sort()
    tl = []
    for r, g in steps:
        if tl and tl[-1][1] == g:
            continue
        tl.append((r, g))
    # Drop short back-and-forth (A → B → A within 4 episodes): usually a visit, not a move.
    i = 1
    while i < len(tl) - 1:
        if tl[i - 1][1] == tl[i + 1][1] and tl[i + 1][0] - tl[i][0] <= 4:
            del tl[i:i + 2]
            i = max(1, i - 1)
        else:
            i += 1
    first = RANK[apps[0]]
    season = lambda r: labs[r].split(', ')[0]
    # One community only: already a member at debut, unless the wiki shows them joining
    # during their first season.
    if len(allowed) == 1 and not (tl and tl[0][0] > first and season(tl[0][0]) == season(first)):
        out[title] = [{'value': next(iter(allowed))}]
        continue
    if not tl:
        val = sorted(allowed)[0] if len(allowed) == 1 else 'Aucun'
        out[title] = [{'value': val}]
        continue
    res = [{'value': tl[0][1] if tl[0][0] <= first else 'Aucun'}]
    if tl[0][0] > first:
        res.append({'value': tl[0][1], 'from': labs[tl[0][0]]})
    for r, g in tl[1:]:
        res.append({'value': g, 'from': labs[r]})
    out[title] = res
json.dump(out, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(len(out), sum(1 for v in out.values() if len(v) > 1))
