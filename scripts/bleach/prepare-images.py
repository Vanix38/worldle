# Copie la meilleure image d'infobox de chaque perso du roster vers <sortie>/<id>.jpg :
# image de l'anime (« EpNNN… » ou films) de l'époque d'avant l'ellipse, sinon la première trouvée.
# Usage : python3 -I prepare-images.py <wiki-full.json (extract-wiki.py)> roster.tsv <sortie> [<dossier d'images en plus> …]
import sys, os, json, re, shutil
full, roster, dst, *extra = sys.argv[1:]
d = json.load(open(full))['characters']
os.makedirs(dst, exist_ok=True)
safe = lambda f: re.sub(r'\.(png|webp|gif|jpe?g)$', '', re.sub(r'[^A-Za-z0-9._()-]+', '_', f), flags=re.I) + '.jpg'
pool = {}
for e in extra:
    for f in os.listdir(e): pool[f] = os.path.join(e, f)
OVERRIDE = {  # titre -> image préférée (nom « sûr » .jpg, cherchée aussi dans les dossiers en plus)
    'Grand Fisher': 'Ep9GrandFisher.jpg', 'Haineko (Zanpakutō spirit)': 'Haineko_Mughsot_(ep262).jpg',
    'Hōzukimaru (Zanpakutō spirit)': 'Hozikamru_(spirit)_Ep265.jpg', 'Kazeshini (Zanpakutō spirit)': 'Kazeshini_Full_Body_(ep260).jpg',
    'Minazuki (Zanpakutō spirit)': 'Minazukispirit.jpg', 'Hisagomaru (Zanpakutō spirit)': 'Hisagomaru.jpg',
    'Suzumebachi (Zanpakutō spirit)': 'Suzumebachi_Mugshot.jpg', 'Tenken (Zanpakutō spirit)': 'Tenken_(spirit)_Mugshot.jpg',
    'Wabisuke (Zanpakutō spirit)': 'Wabisuke_(spirit)_full_shot.jpg', 'Kokutō': 'THVKokutoProfile.jpg', 'Murakumo': 'THVMurakumoProfile.jpg',
    'Masayoshi': 'Episode315Masayoshi.jpg', 'Mayu': 'Episode315Mayu.jpg', 'Oscar Joaquín de la Rosa': 'Abuelo_(ep249).jpg',
    'Ginrei Kuchiki': 'Ginreikuchiki.jpg', 'Shinta Seko': 'Seko_Shinta.jpg', 'Sugama': 'Sugama.jpg',
    'Tapeworm Hollow': 'Ep314TapewormHollowProfile.jpg', 'Lisa Yadōmaru': 'Ep123LisaProfile.jpg',
}
n = 0
for line in open(roster):
    if line.startswith('#') or not line.strip(): continue
    c = line.rstrip('\n').split('\t'); t, id = c[0], c[1]
    v = d[t]
    labs = {safe(a.strip()): b.strip() for a, b in v['imageLabels']}
    cands = {os.path.basename(p): p for p in v['images']}
    for a, _ in v['imageLabels']:
        if safe(a.strip()) in pool: cands[safe(a.strip())] = pool[safe(a.strip())]
    def score(f):
        l = labs.get(f, ''); s = 0
        if re.match(r'(Ep\d|Episode\d|MON|DDR|FTB|THV|HV)', f): s -= 20
        s += {'2001': 0, '2003': 1, '2013': 9, '2015': 10}.get(l, 3)
        if re.search(r'post-war|NBFH|hollow|young|child|youth|adjuchas|alt', f + ' ' + l, re.I): s += 8
        return s
    if OVERRIDE.get(t) in pool: cands[OVERRIDE[t]] = pool[OVERRIDE[t]]
    best = (OVERRIDE.get(t) if OVERRIDE.get(t) in cands else None) or (sorted(cands, key=score)[0] if cands else None)
    if not best: print('SANS IMAGE', t); continue
    shutil.copy(cands[best], os.path.join(dst, id + '.jpg')); n += 1
print(n, 'images')
