"""Construit data/clair-obscur.json + images + CSV de relecture.

Les monstres (Nevrons et Créations de Renoir, sauf les Nevrons qui parlent : KEEP_NEVRONS)
ne sont plus dans le jeu de base (Vanix, 12-09) : ils vont dans data/nevrons/clair-obscur.json
(mode « Nevrons », image dans public/universes/clair-obscur/nevrons/).

Usage : python3 scripts/clair-obscur/build.py <dossier du zip textes (en.json)> <dossier du zip images> [csv]
Sources : clair-obscur.fandom.com (EN, dump via la page téléphone), roster.tsv saisi à la main.
"""
import json, re, sys, os, unicodedata, csv
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
TXT, IMG = sys.argv[1], sys.argv[2]
CSV_OUT = sys.argv[3] if len(sys.argv) > 3 else None
en = json.load(open(os.path.join(TXT, 'en.json')))
P = en['pages']

ORDER = {
    "Prologue": ["Lumière (Prologue)"],
    "Acte I": ["Vallons fleuris", "Océan suspendu", "Sanctuaire ancien", "Village des Gestrals", "Nid d'Esquie", "Falaises de Rochevague"],
    "Acte II": ["Terres oubliées", "Gare de Monoco", "Vieille Lumière", "Visages", "Sirène", "Le Monolithe"],
    "Acte III": ["Lumière (Acte III)", "Fins"],
    "Zones optionnelles": ["Campement", "Rives obscures", "Moisson dorée", "Feuilles Ambrées", "Grotte côtière", "Grotte de Rochevague",
                           "Arène Secrète des Gestrals", "Petit Bourgeon", "Caverne Écrasante", "Glacier Ardent", "La Fontaine",
                           "Dunes de Sirène", "Sylve cramoisie", "L'Atelier", "L'Aspirante", "Manoir Suspendu", "Esquisses de Verso",
                           "Esquisses de Renoir", "Tour Sans Fin", "Le Continent"],
}
FLAT = [x for g in ORDER.values() for x in g]
MAIN = [x for k, g in ORDER.items() if k != "Zones optionnelles" for x in g]

# Lieu du wiki EN -> zone VF (wiki FR « French: » / monster-soluce). None = ignoré.
LOC = {
    "Lumière": "Lumière", "Spring Meadows": "Vallons fleuris", "Indigo Tree": "Vallons fleuris", "Flying Waters": "Océan suspendu",
    "Ancient Sanctuary": "Sanctuaire ancien", "Gestral Village": "Village des Gestrals", "Esquie's Nest": "Nid d'Esquie",
    "Stone Wave Cliffs": "Falaises de Rochevague", "Forgotten Battlefield": "Terres oubliées", "Monoco's Station": "Gare de Monoco",
    "Old Lumière": "Vieille Lumière", "Visages' Island": "Visages", "Sirène's Coliseum": "Sirène", "Monolith": "Le Monolithe",
    "The Reacher": "L'Aspirante", "Yellow Harvest": "Moisson dorée", "Falling Leaves": "Feuilles Ambrées", "Frozen Hearts": "Glacier Ardent",
    "Coastal Cave": "Grotte côtière", "Stone Wave Cliffs Cave": "Grotte de Rochevague", "Crushing Cavern": "Caverne Écrasante",
    "The Small Bourgeon": "Petit Bourgeon", "Hidden Gestral Arena": "Arène Secrète des Gestrals", "Verso's Drafts": "Esquisses de Verso",
    "Renoir's Drafts": "Esquisses de Renoir", "Flying Manor": "Manoir Suspendu", "Endless Tower": "Tour Sans Fin",
    "The Fountain": "La Fontaine", "Painting Workshop": "L'Atelier", "Sirène's Dress": "Dunes de Sirène", "Crimson Forest": "Sylve cramoisie",
    "Dark Shores": "Rives obscures", "Isle of the Eyes": "Visages",
}
MULTI_HOSTS = {"Tour Sans Fin", "Manoir Suspendu"}  # lieux de défi qui réunissent presque tous les ennemis
ELEM = {"Fire": "Feu", "Ice": "Glace", "Lightning": "Foudre", "Earth": "Terre", "Light": "Clair", "Dark": "Obscur", "Physical": "Physique", "Void": "Néant"}
WEAK_OVERRIDE = {"Mask Keeper": ["Obscur"]}
# Nevrons qui parlent : restent dans le jeu de base. Les autres monstres vont au mode « Nevrons ».
KEEP_NEVRONS = {"amphorien-inacheve", "bruleur-inacheve", "cruleur-inacheve"}
MONSTER_SPECIES = {"Nevron", "Création de Renoir"}


def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')


def infobox_field(w, key):
    m = re.search(r'\|\s*' + key + r'\s*=(.*?)(?=\n\s*\||\n\}\}|\|\s*\w+\s*=)', w, re.S)
    return m.group(1) if m else ''


def weakness(t):
    if t in WEAK_OVERRIDE:
        return WEAK_OVERRIDE[t]
    raw = infobox_field(P[t]['wikitext'], 'weakness')
    out = []
    for e in re.findall(r'\{\{(?:E|Element)\|([A-Za-z]+)', raw) + re.findall(r'^\s*([A-Z][a-z]+)\s*$', raw):
        v = ELEM.get(e)
        if v and v not in out:
            out.append(v)
    return out


def links(w):
    return {re.sub(r'#.*', '', m).strip().replace('_', ' ') for m in re.findall(r'\[\[([^\]|]+)', w)}


LOCPAGES = [t for t, p in P.items() if re.search(r'\{\{\s*Location', p['wikitext'])]
REV = {}
for L in LOCPAGES:
    for t in links(P[L]['wikitext']):
        REV.setdefault(t, set()).add(L)


def auto_zones(t):
    names = REV.get(t, set()) or (links(P[t]['wikitext']) & set(LOCPAGES))
    z = []
    for n in sorted(names, key=lambda n: FLAT.index(LOC[n]) if LOC.get(n) in FLAT else 99):
        v = LOC.get(n)
        if v and v not in z:
            z.append(v)
    keep = [v for v in z if v not in MULTI_HOSTS]
    return keep or z


def label_of(zone):
    return {"Lumière": "Lumière (Prologue)"}.get(zone, zone)


def timeline(spec):
    if not spec:
        return None
    steps = []
    for i, part in enumerate(spec.split('>')):
        val, _, frm = part.partition('@')
        vals = val.split(',')
        step = {"value": vals if len(vals) > 1 else vals[0]}
        if frm:
            assert frm in FLAT, frm
            step["from"] = frm
        steps.append(step)
    return steps


chars, monsters, csvrows, problems = [], [], [], []
seen_ids = set()
for line in open(os.path.join(HERE, 'roster.tsv'), encoding='utf-8'):
    if line.startswith('#') or not line.strip():
        continue
    f = line.rstrip('\n').split('\t')
    wiki, name, alias, gender, species, cat, aff, zones, first, status, stl, atl, h1, h2, h3, diff = f
    cid = slug(name)
    assert cid not in seen_ids, cid
    seen_ids.add(cid)
    z = [x for x in zones.split(',') if x] if zones else auto_zones(wiki)
    if not first:
        mains = [label_of(x) for x in z if label_of(x) in MAIN]
        first = mains[0] if mains else (label_of(z[0]) if z else '')
    if first not in FLAT:
        problems.append(f'{name}: 1re apparition inconnue « {first} »')
    weak = weakness(wiki) if species not in ('Humain', 'Gestral', 'Grandis', 'Créature') or cat.startswith('Boss') else []
    affl = [x for x in aff.split(',') if x]
    c = {"id": cid, "name": name, "aliases": [a for a in alias.split('|') if a and a != name],
         "gender": gender, "species": species, "category": cat, "affiliation": affl,
         "zone": [x.replace('Lumière (Prologue)', 'Lumière') for x in z] or ["Aucune"], "weakness": weak or ["Aucune"],
         "status": status, "firstAppearance": first, "hint1": h1, "hint2": h2, "hint3": h3, "difficulty": diff}
    if stl:
        c["statusTimeline"] = timeline(stl)
    if atl:
        c["affiliationTimeline"] = [{**s, "value": s["value"] if isinstance(s["value"], list) else [s["value"]]} for s in timeline(atl)]
    # image
    src = os.path.join(IMG, re.sub(r'[^A-Za-z0-9._()-]+', '_', wiki) + '.webp')
    alt = os.path.join(HERE, 'images', cid + '.webp')
    if os.path.exists(alt):
        src = alt
    if not os.path.exists(src):
        problems.append(f'{name}: pas d\'image ({wiki}) → retiré')
        continue
    monster = species in MONSTER_SPECIES and cid not in KEEP_NEVRONS
    folder = 'public/universes/clair-obscur/' + ('nevrons' if monster else 'characters')
    im = Image.open(src).convert('RGBA')
    im.thumbnail((512, 512))
    os.makedirs(os.path.join(ROOT, folder), exist_ok=True)
    im.save(os.path.join(ROOT, folder, cid + '.webp'), 'WEBP', quality=86)
    if monster:
        monsters.append(c)
        continue
    chars.append(c)
    csvrows.append([name, ' / '.join(c['aliases']), gender, species, cat, ', '.join(affl), ', '.join(c['zone']), ', '.join(c['weakness']),
                    status, stl, atl, first, h1, h2, h3, diff, wiki])

FM = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme d'après le wiki ; « Aucun » pour les Nevrons et quand le wiki ne dit rien."},
    "species": {"header": "Espèce", "fonction": "Classique", "description": "Humain, Gestral, Axon, Nevron (seulement ceux qui parlent : Amphorien, Bruleur et Cruleur inachevés), Grandis, Créature (Esquie, François) ou Entité (la Peintresse)."},
    "category": {"header": "Catégorie", "fonction": "Classique", "description": "Personnage jouable, Allié, PNJ, Marchand, Boss, Boss optionnel ou Ennemi."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Expédition 33, Expédition Zéro, Lumière, Famille Dessendre, Gestrals, Nevrons, Axons, Grandis… Orange si une affiliation est commune. Sans spoiler : une affiliation révélée plus tard n'apparaît qu'une fois la zone cochée."},
    "zone": {"header": "Zone", "fonction": "Multivalue", "description": "Zones où on le croise (noms VF du jeu). Orange si une zone est commune."},
    "weakness": {"header": "Faiblesse", "fonction": "Multivalue", "description": "Faiblesse(s) élémentaire(s) d'après le wiki : Physique, Feu, Glace, Foudre, Terre, Clair, Obscur. « Aucune » pour les alliés et quand le wiki n'en donne pas."},
    "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small", "description": "Vivant, Mort ou Selon la fin (sort qui dépend de la fin choisie). Sans spoiler : le statut affiché est celui connu à la dernière zone cochée."},
    "firstAppearance": {"header": "1ʳᵉ apparition", "fonction": "Comparaison", "columnWidth": "medium",
                        "description": "Zone où on le rencontre pour la première fois, rangée par acte. Sert à « Qu'as-tu déjà vu ? ». Les zones optionnelles ne comptent que si tu les coches.",
                        "nonChronologicalGroups": ["Zones optionnelles"], "order": ORDER},
    "hint1": {"header": "Rôle", "fonction": "Indice", "description": "Indice 1 : rôle dans l'histoire, sans spoiler.", "hint": {"prompt": "Rôle", "icon": "FaUserTag", "order": 1}},
    "hint2": {"header": "Capacité", "fonction": "Indice", "description": "Indice 2 : capacité, attaque ou action marquante.", "hint": {"prompt": "Capacité", "icon": "FaBolt", "order": 2}},
    "hint3": {"header": "Signe distinctif", "fonction": "Indice", "description": "Indice 3 : apparence reconnaissable.", "hint": {"prompt": "Signe distinctif", "icon": "FaEye", "order": 3}},
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"], "description": "Facilité à deviner le personnage (importance dans le jeu)."},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Noms anglais et surnoms (recherche uniquement)."},
}
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, [], '', ['Aucune'], 'Aucun')) / len(chars), 3) for k in FM}
prev = {k: (1 if k not in ('aliases',) and v > 0 else v) for k, v in prev.items()}
data = {"id": "clair-obscur", "name": "Clair Obscur : Expedition 33", "hintInterval": 5, "fieldPrevalence": prev,
        "fieldMapping": FM, "characters": sorted(chars, key=lambda c: c['name'])}
json.dump(data, open(os.path.join(ROOT, 'data/clair-obscur.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
if CSV_OUT:
    with open(CSV_OUT, 'w', encoding='utf-8-sig', newline='') as fh:
        w = csv.writer(fh, delimiter=';')
        w.writerow(['Nom', 'Alias', 'Genre', 'Espèce', 'Catégorie', 'Affiliation', 'Zones', 'Faiblesse', 'Statut', 'Statut sans spoiler',
                    'Affiliation sans spoiler', '1re apparition', 'Indice 1 Rôle', 'Indice 2 Capacité', 'Indice 3 Signe', 'Difficulté', 'Page wiki EN'])
        w.writerows(sorted(csvrows))
os.makedirs(os.path.join(ROOT, 'data/nevrons'), exist_ok=True)
json.dump({"source": "Wiki Fandom Clair Obscur (rendus des ennemis), noms VF : clairobscurdle.fr / monster-soluce",
           "nevrons": sorted(monsters, key=lambda c: c['name'])},
          open(os.path.join(ROOT, 'data/nevrons/clair-obscur.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(chars), 'persos,', len(monsters), 'monstres (mode Nevrons)')
print('\n'.join(problems))
