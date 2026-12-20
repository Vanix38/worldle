"""Construit data/footballeurs.json depuis roster.tsv (saisie à la main) + wikidata.json (naissance, décès, clubs).
Usage : python3 scripts/footballeurs/build.py [--csv chemin]"""
import json, re, unicodedata, os, sys
from collections import Counter
D = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, D)
from countries import stints
wd = json.load(open(os.path.join(D, 'wikidata.json'), encoding='utf-8'))
P, C = wd['P'], wd['C']
# Joueurs retirés : pas de photo libre exploitable
DROP = set(json.load(open(os.path.join(D, 'drop.json'), encoding='utf-8'))) if os.path.exists(os.path.join(D, 'drop.json')) else set()
# Ballons d'or (France Football), 1956-2026
BALLON = {"Lionel Messi": 8, "Cristiano Ronaldo": 5, "Michel Platini": 3, "Johan Cruyff": 3, "Marco van Basten": 3,
          "Franz Beckenbauer": 2, "Karl-Heinz Rummenigge": 2, "Alfredo Di Stéfano": 2, "Ronaldo": 2,
          **{n: 1 for n in ["Raymond Kopa", "Lev Yachine", "Eusébio", "Bobby Charlton", "George Best", "Gerd Müller",
                            "Oleg Blokhine", "Paolo Rossi", "Ruud Gullit", "Lothar Matthäus", "Jean-Pierre Papin",
                            "Roberto Baggio", "Hristo Stoitchkov", "George Weah", "Zinédine Zidane", "Rivaldo", "Luís Figo",
                            "Michael Owen", "Pavel Nedvěd", "Andriy Shevchenko", "Ronaldinho", "Fabio Cannavaro", "Kaká",
                            "Luka Modrić", "Karim Benzema", "Rodri", "Ousmane Dembélé", "Harry Kane"]}}
CONTINENT = {}
for cont, pays in {
    "Europe": "France,Espagne,Angleterre,Allemagne,Italie,Portugal,Pays-Bas,Belgique,Croatie,Suède,Danemark,Pologne,Norvège,Ukraine,Russie,Serbie,Tchéquie,Pays de Galles,Écosse,Irlande du Nord,Irlande,Hongrie,Bulgarie,Turquie,Bosnie-Herzégovine,Autriche,Suisse,Géorgie,Slovénie,Roumanie,Slovaquie",
    "Amérique du Sud": "Brésil,Argentine,Uruguay,Colombie,Chili",
    "Amérique du Nord": "Mexique,États-Unis,Canada,Costa Rica",
    "Afrique": "Égypte,Sénégal,Cameroun,Côte d'Ivoire,Ghana,Nigeria,Maroc,Algérie,Libéria,Togo,Gabon,Mali,Guinée",
    "Asie": "Corée du Sud,Japon,Iran,Arabie saoudite",
    "Océanie": "Australie"}.items():
    for p in pays.split(','): CONTINENT[p] = cont
# Passages en club sans match enregistré sur Wikidata mais bien réels (transferts récents, clubs historiques)
WEAK_OK = {("Mohamed Salah", "Turquie"), ("Ederson (footballer, born 1993)", "Turquie"), ("Rafael Leão", "Turquie"),
           ("João Félix", "Arabie saoudite"), ("Thomas Müller", "Canada"), ("Marc-André ter Stegen", "Pays-Bas"),
           ("George Weah", "Libéria"), ("George Weah", "Cameroun"), ("George Weah", "Émirats arabes unis"),
           ("Kaoru Mitoma", "Japon"), ("Kaoru Mitoma", "Angleterre"), ("Kaoru Mitoma", "Belgique"),
           ("Hakim Ziyech", "Brésil"), ("Riyad Mahrez", "Qatar"), ("Rabah Madjer", "Portugal"), ("Mehdi Taremi", "Émirats arabes unis"),
           ("Emmanuel Adebayor", "Togo"), ("Dragan Stojković", "Italie"), ("David Alaba", "Italie"), ("Kingsley Coman", "Arabie saoudite"),
           ("Bradley Barcola", "Angleterre"), ("Mario Balotelli", "Émirats arabes unis"), ("Gabriel Martinelli", "Arabie saoudite"),
           ("Firmino", "Qatar"), ("Firmino", "Arabie saoudite"), ("Sébastien Haller", "Japon"), ("Naby Keïta", "Guinée"),
           ("Nani", "Kazakhstan")}
EXTRA = {"Alessandro Del Piero": ["Inde"], "Roberto Carlos": ["Inde"], "Diego Forlán": ["Inde"], "Tim Cahill": ["Inde"],
         "Dimitar Berbatov": ["Inde"], "David Trezeguet": ["Inde"], "Nicolas Anelka": ["Inde"], "Alessandro Nesta": ["Inde"],
         "Marco Materazzi": ["Inde"]}
OVERRIDE = {"João Félix": ["Angleterre", "Arabie saoudite", "Espagne", "Italie", "Portugal"]}  # Wikidata vandalisé (Roumanie, Soudan)
def club_countries(t):
    if t in OVERRIDE: return OVERRIDE[t]
    sure, weak = set(), set()
    for s, c, cs, m in stints(P[t], C):
        for x in cs:
            if x.startswith('?'): continue
            (sure if m else weak).add(x)
    out = sure | {x for x in weak if (t, x) in WEAK_OK} | set(EXTRA.get(t, []))
    return sorted(out)
def slug(n):
    s = unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
chars = []
for line in open(os.path.join(D, 'roster.tsv'), encoding='utf-8'):
    if line.startswith('#'): continue
    t, name, nat, pos, st, wc, diff, club, fact, aliases = line.rstrip('\n').split('|')
    if name in DROP: continue
    p = P[t]
    career = "Décédé" if p.get('d') else {"A": "En activité", "R": "Retraité"}[st]
    cc = club_countries(t)
    assert cc, t
    c = {"id": slug(name), "name": name}
    al = [a for a in aliases.split(',') if a and a != name]
    if al: c["aliases"] = al
    c.update({"position": pos, "nationality": nat, "continent": CONTINENT[nat], "clubCountries": cc,
              "birthYear": int(p['b'][1:5]), "ballonDor": BALLON.get(name, 0), "worldCup": {"O": "Oui", "N": "Non"}[wc],
              "career": career, "club": club, "fact": fact, "difficulty": diff})
    chars.append(c)
chars.sort(key=lambda c: c['name'])
assert len({c['id'] for c in chars}) == len(chars)
missing = set(BALLON) - {c['name'] for c in chars}
assert not missing, missing
FM = {
  "position": {"header": "Poste", "fonction": "Classique", "columnWidth": "small", "description": "Gardien, Défenseur, Milieu ou Attaquant (poste principal de carrière)."},
  "nationality": {"header": "Sélection", "fonction": "Classique", "description": "Équipe nationale (pour l'URSS et la Yougoslavie, le pays actuel du joueur)."},
  "continent": {"header": "Continent", "fonction": "Classique", "columnWidth": "medium", "description": "Continent de la sélection."},
  "clubCountries": {"header": "Pays des clubs", "fonction": "Multivalue", "description": "Pays de tous les clubs où il a joué en professionnel (Angleterre et Écosse séparées, Monaco compte pour la France). Vert si identique, orange si au moins un pays en commun. D'après Wikidata."},
  "birthYear": {"header": "Naissance", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Année de naissance ; la flèche indique si le joueur est né avant ou après."},
  "ballonDor": {"header": "Ballons d'or", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre de Ballons d'or France Football remportés (jusqu'à l'édition 2026) ; la flèche indique s'il en a plus ou moins."},
  "worldCup": {"header": "Champion du monde", "fonction": "Classique", "columnWidth": "medium", "description": "Oui s'il faisait partie d'une équipe championne du monde (Coupe du monde 2026 comprise, remportée par l'Espagne)."},
  "career": {"header": "Statut", "fonction": "Classique", "columnWidth": "medium", "description": "En activité (sous contrat ou sans club mais pas retraité), Retraité ou Décédé. Les entraîneurs comptent comme retraités."},
  "club": {"header": "Club emblématique", "fonction": "Indice", "description": "Indice 1 : le club qui l'a rendu célèbre.", "hint": {"prompt": "Club emblématique", "icon": "FaShieldAlt", "order": 1}},
  "fact": {"header": "Fait marquant", "fonction": "Indice", "description": "Indice 2 : un exploit ou un fait marquant de sa carrière.", "hint": {"prompt": "Fait marquant", "icon": "FaTrophy", "order": 2}},
  "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]},
  "aliases": {"header": "Surnoms", "fonction": "Recherche", "description": "Surnoms et orthographes alternatives (recherche uniquement)."},
}
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "?", [])) / len(chars), 3) for k in FM}
out = {"id": "footballeurs", "name": "Footballeurs", "category": "personnalites", "hintInterval": 5,
       "gridFields": ["position", "nationality", "continent", "clubCountries", "worldCup", "career"],
       "fieldMapping": FM, "fieldPrevalence": prev, "characters": chars}
root = os.path.join(D, '..', '..')
json.dump(out, open(os.path.join(root, 'data', 'footballeurs.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(chars), 'footballeurs')
print(Counter(c['difficulty'] for c in chars)); print(Counter(c['career'] for c in chars)); print(Counter(c['position'] for c in chars))
print(Counter(x for c in chars for x in c['clubCountries']).most_common())
if '--csv' in sys.argv:
    import csv
    f = open(sys.argv[sys.argv.index('--csv') + 1], 'w', encoding='utf-8-sig', newline='')
    w = csv.writer(f, delimiter=';')
    keys = ["name", "position", "nationality", "continent", "clubCountries", "birthYear", "ballonDor", "worldCup", "career", "club", "fact", "difficulty", "aliases"]
    w.writerow([FM[k]["header"] if k in FM else "Nom" for k in keys])
    for c in chars: w.writerow([", ".join(c[k]) if isinstance(c.get(k), list) else c.get(k, "") for k in keys])
