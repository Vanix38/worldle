"""Construit data/joueurs-nba.json depuis joueurs.tsv (saisie à la main) + wikidata.json (naissance, décès, taille, pays de naissance, photo).
joueurs.tsv : nom|équipe emblématique|poste|bagues|MVP|A (en activité) ou R (retraité)|difficulté|numéro|fait marquant|surnoms
Usage : python3 scripts/joueurs-nba/build.py"""
import json, re, unicodedata, os
from collections import Counter
D = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(D, '..', '..')
wd = json.load(open(os.path.join(D, 'wikidata.json'), encoding='utf-8'))
DROP = {"Amen Thompson"}  # pas de photo libre sur Commons
# Tailles absentes, incohérentes ou en pieds sur Wikidata (taille officielle NBA)
HEIGHT_FIX = {"Alex Caruso": 196, "Franz Wagner": 208, "LaMelo Ball": 201}
COUNTRY_FIX = {"République populaire de Chine": "Chine", "îles Vierges des États-Unis": "Îles Vierges des États-Unis",
               "République du Congo": "Congo"}
COUNTRY_PICK = {"Rudy Gobert": "France"}
DISPLAY = {"Ron Artest": "Metta World Peace"}
def slug(n):
    s = unicodedata.normalize('NFKD', n).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
def height(name, hs):
    if name in HEIGHT_FIX: return HEIGHT_FIX[name]
    for x in hs:
        a, u = x.split()
        if u == 'Q174728': return round(float(a))
        if u == 'Q11573': return round(float(a) * 100)
    for x in hs:
        a, u = x.split()
        if u == 'Q218593': return round(float(a) * 2.54)
    return "?"
chars = []
for line in open(os.path.join(D, 'joueurs.tsv'), encoding='utf-8'):
    name, team, pos, rings, mvp, st, diff, num, fact, aliases = line.rstrip('\n').split('|')
    if name in DROP: continue
    w = wd[name]
    display = DISPLAY.get(name, name)
    al = [a for a in aliases.split(',') if a and a != display]
    if display != name: al.insert(0, name)
    country = COUNTRY_PICK.get(name) or w['c'][0]
    country = COUNTRY_FIX.get(country, country)
    status = "Décédé" if w["d"] else {"A": "En NBA", "H": "Hors NBA", "R": "Retraité"}[st]
    c = {"id": slug(display), "name": display}
    if al: c["aliases"] = al
    c.update({"team": team, "position": pos, "birthCountry": country, "height": height(name, w['h']),
              "birthYear": int(w['b'][0][:4]), "rings": int(rings), "mvp": int(mvp), "career": status,
              "jersey": "n°" + num, "fact": fact, "difficulty": diff})
    chars.append(c)
chars.sort(key=lambda c: c['name'])
assert len({c['id'] for c in chars}) == len(chars)
FM = {
  "team": {"header": "Équipe", "fonction": "Classique", "description": "Franchise emblématique du joueur (celle où il a le plus marqué l'histoire), sous son nom de l'époque (Seattle SuperSonics, New Jersey Nets…)."},
  "position": {"header": "Poste", "fonction": "Classique", "columnWidth": "medium", "description": "Poste principal : Meneur, Arrière, Ailier, Ailier fort ou Pivot."},
  "birthCountry": {"header": "Pays de naissance", "fonction": "Classique", "description": "Pays de naissance d'après Wikidata (attention : Tony Parker est né en Belgique, Kyrie Irving en Australie…)."},
  "height": {"header": "Taille", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Taille en cm d'après Wikidata ; la flèche indique s'il est plus grand ou plus petit."},
  "birthYear": {"header": "Né en", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Année de naissance ; la flèche indique si le joueur est né avant ou après."},
  "rings": {"header": "Bagues", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre de titres NBA remportés comme joueur (titre 2026 des Knicks compris)."},
  "mvp": {"header": "MVP", "fonction": "ComparaisonChiffre", "columnWidth": "small", "description": "Nombre de titres de MVP de la saison régulière (jusqu'à 2026)."},
  "career": {"header": "Statut", "fonction": "Classique", "columnWidth": "medium", "description": "En NBA (sous contrat NBA en 2026-2027), Hors NBA (pas retraité mais sans équipe NBA : Europe, agent libre…), Retraité ou Décédé."},
  "jersey": {"header": "Numéro", "fonction": "Indice", "description": "Indice 1 : numéro de maillot emblématique.", "hint": {"prompt": "Numéro de maillot", "icon": "FaTshirt", "order": 1}},
  "fact": {"header": "Fait marquant", "fonction": "Indice", "description": "Indice 2 : un exploit ou un fait marquant de sa carrière.", "hint": {"prompt": "Fait marquant", "icon": "FaTrophy", "order": 2}},
  "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"]},
  "aliases": {"header": "Surnoms", "fonction": "Recherche", "description": "Surnoms et orthographes alternatives (recherche uniquement)."},
}
prev = {k: round(sum(1 for c in chars if c.get(k) not in (None, "?", [])) / len(chars), 3) for k in FM}
out = {"id": "joueurs-nba", "name": "Joueurs NBA", "category": "personnalites", "hintInterval": 5,
       "gridFields": ["team", "position", "birthCountry", "career", "rings"],
       "fieldMapping": FM, "fieldPrevalence": prev, "characters": chars}
json.dump(out, open(os.path.join(ROOT, 'data', 'joueurs-nba.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(len(chars), 'joueurs')
for k in ("team", "position", "birthCountry", "career", "difficulty", "rings", "mvp"):
    print(k, Counter(c[k] for c in chars).most_common())
