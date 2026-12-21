"""Construit data/sportifs-francais.json depuis sportifs.tsv (saisie à la main) + wikidata.json (naissance, lieu, taille).
Usage : python3 scripts/sportifs-francais/build.py"""
import json, re, unicodedata, os
D = os.path.dirname(__file__)
wd = json.load(open(os.path.join(D, 'wikidata.json')))
DROP = {"Frédérique Jossinet", "Mickaël Mawem"}  # pas de photo exploitable
# Lieux de naissance absents ou trop vagues sur Wikidata
PLACE_FIX = {"Franck Ribéry": "Hauts-de-France", "Jean-Pierre Papin": "Hauts-de-France", "Michael Olise": "Royaume-Uni",
             "Damian Penaud": "Nouvelle-Aquitaine", "Thomas Ramos (rugby à XV)": "Occitanie", "Fabrice Santoro": "Polynésie française",
             "Maxime Grousset": "Nouvelle-Calédonie", "Rudy Gobert": "Hauts-de-France"}
OLD_REGIONS = {"Provence-Côte d'Azur-Corse", "région Alsace", "Rhône-Alpes", "Aquitaine"}
SPORT_FIX = {"Patinage": "Patinage artistique"}
def sport_of(sport, spec):
    if sport == "Sports de combat":
        for k in ("Boxe", "MMA", "Taekwondo"):
            if spec.startswith(k): return k
    if sport == "Ski" and spec.startswith("Snowboard"): return "Snowboard"
    return SPORT_FIX.get(sport, sport)
def slug(n):
    n = re.sub(r' \(.*\)', '', n)
    s = unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
def height(h):
    for x in h or []:
        a, u = x.split()
        v = float(a)
        if u == 'Q174728': return round(v)
        if u == 'Q11573': return round(v * 100)
    return "?"
chars = []
for line in open(os.path.join(D, 'sportifs.tsv'), encoding='utf-8'):
    name, sport, status, gold, diff, spec, fact, aliases = line.rstrip('\n').split('|')
    if name in DROP: continue
    w = wd[name]
    p = w['pob']
    if name in PLACE_FIX: place = PLACE_FIX[name]
    else:
        regs = [r for r in p.get('r', []) if r not in OLD_REGIONS]
        place = regs[0] if regs else (p['c'][0] if p.get('c') else '?')
        if place == 'France': raise SystemExit('lieu vague: ' + name)
    display = re.sub(r' \(.*\)', '', name)
    al = [a for a in aliases.split(',') if a and a != display]
    gender = {"Q6581097": "Homme", "Q6581072": "Femme"}[w['g']]
    c = {"id": slug(name), "name": display}
    if al: c["aliases"] = al
    c.update({"sport": sport_of(sport, spec), "gender": gender, "birthYear": int(w['b'][1:5]),
              "birthPlace": place, "height": height(w['h']), "career": status, "olympicGold": gold,
              "specialty": spec, "fact": fact, "difficulty": diff})
    chars.append(c)
chars.sort(key=lambda c: c['name'])
FM = {
  "sport": {"header": "Sport", "fonction": "Classique", "description": "Sport principal (le rugby compte le XV et le 7, le ski regroupe alpin, bosses, freestyle et combiné nordique)."},
  "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme."},
  "birthYear": {"header": "Naissance", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Année de naissance ; la flèche indique si le sportif est né avant ou après."},
  "birthPlace": {"header": "Lieu de naissance", "fonction": "Classique", "description": "Région française de naissance (outre-mer compris : Guadeloupe, Martinique, Guyane, La Réunion, Polynésie française, Nouvelle-Calédonie), sinon pays de naissance. D'après Wikidata."},
  "height": {"header": "Taille", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Taille en cm d'après Wikidata ; « ? » si inconnue."},
  "career": {"header": "Statut", "fonction": "Classique", "columnWidth": "medium", "description": "En activité (encore en compétition, ou arbitre en activité), Retraité ou Décédé. Les entraîneurs comptent comme retraités."},
  "olympicGold": {"header": "Champion olympique", "fonction": "Classique", "columnWidth": "medium", "description": "Oui si le sportif a déjà gagné au moins une médaille d'or aux Jeux olympiques (ou paralympiques), épreuves par équipes comprises."},
  "specialty": {"header": "Spécialité", "fonction": "Indice", "description": "Indice 1 : poste ou discipline.", "hint": {"prompt": "Poste ou discipline", "icon": "FaRunning", "order": 1}},
  "fact": {"header": "Fait marquant", "fonction": "Indice", "description": "Indice 2 : un exploit ou un fait marquant de sa carrière.", "hint": {"prompt": "Fait marquant", "icon": "FaTrophy", "order": 2}},
  "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]},
  "aliases": {"header": "Surnoms", "fonction": "Recherche", "description": "Surnoms et orthographes alternatives (recherche uniquement)."},
}
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "?", [])) / len(chars), 3) for k in FM}
out = {"id": "sportifs-francais", "name": "Sportifs français", "category": "personnalites", "hintInterval": 5,
       "gridFields": ["sport", "gender", "birthPlace", "career", "olympicGold"],
       "fieldMapping": FM, "fieldPrevalence": prev, "characters": chars}
root = os.path.join(D, '..', '..')
json.dump(out, open(os.path.join(root, 'data', 'sportifs-francais.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(chars), 'sportifs')
import subprocess, sys
subprocess.run([sys.executable, os.path.join(root, 'scripts', 'extra-fields', 'apply.py'), 'sportifs-francais'], check=True)
from collections import Counter
print(Counter(c['sport'] for c in chars)); print(Counter(c['difficulty'] for c in chars)); print(Counter(c['birthPlace'] for c in chars).most_common(40))
