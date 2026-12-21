#!/usr/bin/env python3
"""Construit data/chanteurs-francais.json à partir de :
- roster.tsv      : nom affiché, article fr.wikipedia, difficulté
- wikidata-facts.json : genre, naissance, décès, lieu de naissance, nationalité, nom de naissance, débuts (Wikidata, 12-2026)
- styles.tsv      : styles musicaux (choisis à la main)
- hints.tsv       : indice 1 « Autre chanson », indice 2 « Tube »
Corrections manuelles : dictionnaires FIX_* ci-dessous.
Usage : python3 scripts/chanteurs-francais/build_chanteurs_francais.py [--csv chemin.csv]
"""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))

def tsv(name):
    rows = []
    for line in open(os.path.join(HERE, name), encoding="utf-8"):
        if line.startswith("#") or not line.strip():
            continue
        rows.append(line.rstrip("\n").split("\t"))
    return rows

def slug(s):
    if s == "-M-":
        return "m"
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

facts = json.load(open(os.path.join(HERE, "wikidata-facts.json"), encoding="utf-8"))
styles = {r[0]: [x.strip() for x in r[1].split(",")] for r in tsv("styles.tsv")}
hints = {r[0]: (r[1], r[2]) for r in tsv("hints.tsv")}

COUNTRY = {"royaume d'Italie": "Italie", "Palestine mandataire": "Israël"}
REGION = {"région Alsace": None, "Aquitaine": None, "Rhône-Alpes": None, "Provence-Côte d'Azur-Corse": None}
# Nationalités corrigées (double nationalité absente ou fausse sur Wikidata)
FIX_NAT = {
    "Dalida": ["Italie", "France"],
    "Damso": ["Belgique", "République démocratique du Congo"],
    "Soolking": ["Algérie", "France"],
    "Lartiste": ["Maroc", "France"],
    "Corneille": ["Canada", "Rwanda"],
}
# Lieu de naissance manquant sur Wikidata (région)
FIX_BIRTHPLACE = {"Shy'm": "Île-de-France", "La Fouine": "Île-de-France"}
# Début de carrière manquant ou multiple sur Wikidata
FIX_START = {
    "Eddy Mitchell": 1961, "Gérald de Palmas": 1994, "Cali": 2003, "Lacrim": 2010, "PLK": 2014,
    "Renan Luce": 2006, "Michel Berger": 1963, "Gaëtan Roussel": 1994, "Oxmo Puccino": 1995,
    "Boris Vian": 1954, "Gaël Faye": 2009, "Patrick Bruel": 1979,
}
FIX_BIRTH = {"Eddy de Pretto": 1993}
# Genre : Wikidata indique transmasculinité / genre fluide ; les deux artistes se présentent au masculin.
FIX_GENDER = {"Christine and the Queens": "Homme", "Bilal Hassani": "Homme"}
EXTRA_ALIASES = {
    "Gims": ["Maître Gims"], "-M-": ["M", "Matthieu Chedid"], "Amir": ["Amir Haddad"],
    "Christine and the Queens": ["Chris", "Redcar", "Héloïse Letissier"], "M. Pokora": ["Matt Pokora"],
    "Nicola Sirkis": ["Indochine"], "JoeyStarr": ["Joey Starr", "NTM"], "Kool Shen": ["NTM"],
    "Akhenaton": ["IAM"], "Jean-Louis Aubert": ["Téléphone"], "Gaëtan Roussel": ["Louise Attaque"],
    "Damien Saez": ["Saez"], "Diam's": ["Diams"], "Keen'V": ["Keen V"], "Shy'm": ["Shym"],
    "Rim'K": ["Rim K", "113"], "Werenoi": ["Werenoï"], "Nâdiya": ["Nadiya"], "Christophe": ["Daniel Bevilacqua"],
}

GENDER = {"masculin": "Homme", "féminin": "Femme"}

chars = []
csv_rows = []
for name, title, diff in tsv("roster.tsv"):
    f = facts[title]
    gender = FIX_GENDER.get(name) or GENDER[f["gender"][0]]
    birth = FIX_BIRTH.get(name) or min(int(x[:4]) for x in f["birth"])
    dead = bool(f.get("death"))
    country = COUNTRY.get(f["pobCountryLabel"][0], f["pobCountryLabel"][0]) if f.get("pobCountryLabel") else None
    if name in FIX_BIRTHPLACE:
        place = FIX_BIRTHPLACE[name]
    elif country == "France":
        regs = [r for r in f.get("regionLabel", []) if r not in REGION]
        place = regs[0]
    else:
        place = country
    nat = FIX_NAT.get(name) or [COUNTRY.get(c, c) for c in f["citLabel"]]
    if "France" in nat:
        nat = ["France"] + [c for c in nat if c != "France"]
    start = FIX_START.get(name) or min(int(x[:4]) for x in f["start"])
    aliases = []
    for a in f.get("birthName", []) + EXTRA_ALIASES.get(name, []):
        if a != name and a not in aliases:
            aliases.append(a)
    other, tube = hints[name]
    c = {
        "id": slug(name),
        "name": name,
        "aliases": aliases,
        "gender": gender,
        "styles": styles[name],
        "nationality": nat,
        "birthPlace": place,
        "birthYear": birth,
        "debutYear": start,
        "status": "Mort" if dead else "Vivant",
        "difficulty": diff,
        "hint1": other,
        "hint2": tube,
    }
    if not aliases:
        del c["aliases"]
    chars.append(c)
    csv_rows.append([name, gender, ", ".join(styles[name]), ", ".join(nat), place, str(birth), str(start), c["status"], diff, other, tube, f["q"]])

n = len(chars)
prev = lambda k: round(sum(1 for c in chars if c.get(k)) / n, 3)
universe = {
    "id": "chanteurs-francais",
    "name": "Chanteurs français",
    "category": "personnalites",
    "gridFields": ["gender", "styles", "nationality", "birthPlace", "birthYear", "debutYear"],
    "fieldMapping": {
        "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
                   "description": "Homme ou Femme."},
        "styles": {"header": "Styles", "fonction": "Multivalue",
                   "description": "Styles musicaux principaux (Chanson française, Variété, Pop, Rock, Rap, R&B, Électro, Jazz, Yéyé…). Orange si au moins un style est commun."},
        "nationality": {"header": "Nationalité", "fonction": "Multivalue",
                        "description": "Nationalité(s) d'après Wikidata (double nationalité comprise). Orange si au moins une est commune."},
        "birthPlace": {"header": "Naissance", "fonction": "Classique",
                       "description": "Lieu de naissance : la région pour la France (Île-de-France, Occitanie, Guadeloupe…), sinon le pays."},
        "birthYear": {"header": "Né(e) en", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année de naissance ; la flèche indique si l'artiste est né(e) avant ou après."},
        "debutYear": {"header": "Débuts", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année des débuts de carrière musicale (Wikidata). La flèche indique si la carrière a commencé avant ou après."},
        "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small",
                   "description": "Vivant ou Mort (décembre 2026)."},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                       "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                       "description": "Notoriété de l'artiste. Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
        "aliases": {"header": "Alias", "fonction": "Recherche",
                    "description": "Vrai nom, anciens noms de scène et groupes, utilisés pour la recherche."},
        "hint1": {"header": "Indice 1", "fonction": "Indice",
                  "hint": {"prompt": "Une chanson", "icon": "FaMusic"},
                  "description": "Une autre chanson connue de l'artiste (pas son plus grand tube)."},
        "hint2": {"header": "Indice 2", "fonction": "Indice",
                  "hint": {"prompt": "Son tube", "icon": "FaCompactDisc"},
                  "description": "Le tube le plus connu de l'artiste."},
    },
    "characters": chars,
}
universe["fieldPrevalence"] = {k: prev(k) for k in universe["fieldMapping"]}
# fieldPrevalence juste après fieldMapping
order = ["id", "name", "category", "gridFields", "fieldMapping", "fieldPrevalence", "characters"]
universe = {k: universe[k] for k in order}
out = os.path.join(ROOT, "data", "chanteurs-francais.json")
with open(out, "w", encoding="utf-8") as fh:
    json.dump(universe, fh, ensure_ascii=False, indent=2)
    fh.write("\n")

# Colonnes ajoutées (albums studio, instrument) + indice Premier album.
import subprocess
subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "chanteurs-francais", "gen-extra-fields.py")], check=True)
subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "extra-fields", "apply.py"), "chanteurs-francais"], check=True)
print(f"{n} chanteurs -> {out}")

if "--csv" in sys.argv:
    p = sys.argv[sys.argv.index("--csv") + 1]
    with open(p, "w", encoding="utf-8-sig") as fh:
        fh.write("Nom;Genre;Styles;Nationalité;Naissance;Né(e) en;Débuts;Statut;Difficulté;Indice 1 (chanson);Indice 2 (tube);Wikidata\n")
        for r in csv_rows:
            fh.write(";".join(x.replace(";", ",") for x in r) + "\n")
    print("CSV ->", p)
