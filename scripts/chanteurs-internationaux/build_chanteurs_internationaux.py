#!/usr/bin/env python3
"""Construit data/chanteurs-internationaux.json à partir de :
- roster.tsv          : nom affiché, article en.wikipedia, difficulté, styles, indice 1 (autre chanson), indice 2 (tube)
- wikidata-facts.json : genre, naissance, décès, pays de naissance, nationalités, nom de naissance, débuts, photo (Wikidata, 12-2026)
Corrections manuelles : dictionnaires FIX_* et LANGUES ci-dessous.
Usage : python3 scripts/chanteurs-internationaux/build_chanteurs_internationaux.py [--csv chemin.csv]
"""
import json, os, re, sys, unicodedata

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
UNIVERSE_ID = "chanteurs-internationaux"


def tsv(name):
    rows = []
    for line in open(os.path.join(HERE, name), encoding="utf-8"):
        if line.startswith("#") or not line.strip():
            continue
        rows.append(line.rstrip("\n").split("\t"))
    return rows


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


facts = json.load(open(os.path.join(HERE, "wikidata-facts.json"), encoding="utf-8"))

# Pays historiques → pays actuels (nationalités Wikidata)
COUNTRY = {
    "royaume d'Italie": "Italie", "empire du Japon": "Japon", "union d'Afrique du Sud": "Afrique du Sud",
    "République démocratique allemande": "Allemagne", "khédivat d'Égypte": "Égypte", "sultanat d'Égypte": "Égypte",
    "royaume d'Égypte": "Égypte", "République d'Égypte": "Égypte", "République arabe unie": "Égypte",
    "sultanat de Zanzibar": None, "Yougoslavie": "Kosovo",
}
MODERN = {
    "États-Unis", "Royaume-Uni", "Canada", "Italie", "Espagne", "Nigeria", "Corée du Sud", "Colombie", "Jamaïque",
    "Australie", "Irlande", "Cuba", "Suède", "Allemagne", "Japon", "Porto Rico", "Sénégal", "Mexique",
    "Nouvelle-Zélande", "Portugal", "Liban", "Égypte", "Inde", "Barbade", "Albanie", "Kosovo", "Suisse", "France",
    "Trinité-et-Tobago", "Croatie", "Islande", "Thaïlande", "Autriche", "Brésil", "Guinée", "Algérie",
    "Afrique du Sud", "Cap-Vert", "Turquie", "Belgique", "Tanzanie", "Grèce",
}
CONTINENT = {
    "États-Unis": "Amérique du Nord", "Canada": "Amérique du Nord", "Mexique": "Amérique du Nord",
    "Porto Rico": "Amérique latine", "Cuba": "Amérique latine", "Colombie": "Amérique latine", "Brésil": "Amérique latine",
    "Jamaïque": "Caraïbes", "Barbade": "Caraïbes", "Trinité-et-Tobago": "Caraïbes",
    "Royaume-Uni": "Europe", "Irlande": "Europe", "Italie": "Europe", "Espagne": "Europe", "Suède": "Europe",
    "Allemagne": "Europe", "Autriche": "Europe", "Islande": "Europe", "Portugal": "Europe", "Turquie": "Europe",
    "Belgique": "Europe", "Albanie": "Europe", "Kosovo": "Europe", "Suisse": "Europe", "France": "Europe",
    "Croatie": "Europe", "Grèce": "Europe", "Guinée": "Afrique", "Algérie": "Afrique", "Tanzanie": "Afrique",
    "Nigeria": "Afrique", "Sénégal": "Afrique", "Afrique du Sud": "Afrique", "Cap-Vert": "Afrique", "Égypte": "Afrique",
    "Corée du Sud": "Asie", "Japon": "Asie", "Inde": "Asie", "Thaïlande": "Asie", "Liban": "Asie",
    "Australie": "Océanie", "Nouvelle-Zélande": "Océanie",
}
# Nationalités corrigées (ordre = nationalité principale d'abord)
FIX_NAT = {
    "Freddie Mercury": ["Royaume-Uni"],
    "Pitbull": ["États-Unis"],
    "Rita Ora": ["Royaume-Uni", "Kosovo"],
    "Bad Bunny": ["Porto Rico", "États-Unis"],
    "Ozuna": ["Porto Rico", "États-Unis"],
    "Daddy Yankee": ["Porto Rico", "États-Unis"],
    "Ricky Martin": ["Porto Rico", "États-Unis", "Espagne"],
    "Luis Fonsi": ["Porto Rico", "États-Unis"],
    "Shakira": ["Colombie", "Espagne"],
    "Camila Cabello": ["Cuba", "États-Unis", "Mexique"],
    "Celia Cruz": ["Cuba", "États-Unis"],
    "Gloria Estefan": ["Cuba", "États-Unis"],
    "Akon": ["Sénégal", "États-Unis"],
    "Davido": ["Nigeria", "États-Unis"],
    "Burna Boy": ["Nigeria"],
    "Rosé": ["Corée du Sud", "Nouvelle-Zélande"],
    "Utada Hikaru": ["Japon", "États-Unis"],
    "Gotye": ["Australie", "Belgique"],
    "Harry Belafonte": ["États-Unis", "Jamaïque"],
    "Mika": ["Royaume-Uni", "Liban", "États-Unis"],
    "Miriam Makeba": ["Afrique du Sud", "Guinée", "Algérie"],
}
# Pays de naissance (sert à la colonne Continent quand la nationalité ne suffit pas)
FIX_GENDER = {"Miley Cyrus": "Femme", "Demi Lovato": "Non-binaire", "Utada Hikaru": "Non-binaire"}
FIX_BIRTH = {"Bing Crosby": 1903, "Tones and I": 2000, "Umm Kulthum": 1898}
FIX_START = {"Luis Fonsi": 1998}
EXTRA_ALIASES = {
    "Freddie Mercury": ["Queen"], "Mick Jagger": ["The Rolling Stones"], "Kurt Cobain": ["Nirvana"],
    "Jim Morrison": ["The Doors"], "Bono": ["U2"], "Chris Martin": ["Coldplay"], "Adam Levine": ["Maroon 5"],
    "Axl Rose": ["Guns N' Roses"], "Chester Bennington": ["Linkin Park"], "Steven Tyler": ["Aerosmith"],
    "Dolores O'Riordan": ["The Cranberries"], "Till Lindemann": ["Rammstein"], "Damiano David": ["Måneskin"],
    "Jungkook": ["Jung Kook", "BTS"], "Jimin": ["BTS"], "G-Dragon": ["BigBang"],
    "Lisa": ["Blackpink", "Lalisa Manobal"], "Rosé": ["Blackpink", "Roseanne Park"], "Jennie": ["Blackpink", "Jennie Kim"],
    "Harry Styles": ["One Direction"], "Zayn": ["Zayn Malik", "One Direction"], "Justin Timberlake": ["NSYNC"],
    "will.i.am": ["Will I Am", "Black Eyed Peas"], "Fergie": ["Black Eyed Peas"], "Gwen Stefani": ["No Doubt"],
    "Lauryn Hill": ["Fugees"], "Diana Ross": ["The Supremes"], "Annie Lennox": ["Eurythmics"],
    "Sting": ["The Police"], "Phil Collins": ["Genesis"], "George Michael": ["Wham!"], "Stevie Nicks": ["Fleetwood Mac"],
    "Lionel Richie": ["Commodores"], "Paul McCartney": ["The Beatles"], "John Lennon": ["The Beatles"],
    "Kanye West": ["Ye"], "Pink": ["P!nk"], "2Pac": ["Tupac", "Tupac Shakur", "Makaveli"],
    "The Notorious B.I.G.": ["Biggie", "Biggie Smalls", "Notorious BIG"], "Childish Gambino": ["Donald Glover"],
    "Psy": ["PSY"], "Lou Reed": ["The Velvet Underground"], "Iggy Pop": ["The Stooges"], "Ozzy Osbourne": ["Black Sabbath"],
    "Michael Jackson": ["Jackson 5"], "Beyoncé": ["Destiny's Child", "Beyonce"], "Rosalía": ["Rosalia"],
    "Björk": ["Bjork"], "Selena": ["Selena Quintanilla"], "Utada Hikaru": ["Hikaru Utada"], "Sinéad O'Connor": ["Sinead O'Connor"],
    "Michael Bublé": ["Michael Buble"], "Celia Cruz": ["Reine de la salsa"], "Umm Kulthum": ["Oum Kalthoum"],
    "Amália Rodrigues": ["Amalia Rodrigues"], "Cesária Évora": ["Cesaria Evora"], "Tems": ["Temilade Openiyi"],
}
LANGUES = {
    # par défaut : Anglais
    "Shakira": ["Espagnol", "Anglais"], "Bad Bunny": ["Espagnol"], "Daddy Yankee": ["Espagnol"], "J Balvin": ["Espagnol"],
    "Karol G": ["Espagnol"], "Maluma": ["Espagnol"], "Ozuna": ["Espagnol"], "Celia Cruz": ["Espagnol"], "Juanes": ["Espagnol"],
    "Alejandro Sanz": ["Espagnol"], "Luis Miguel": ["Espagnol"], "Rosalía": ["Espagnol"], "Selena": ["Espagnol", "Anglais"],
    "Enrique Iglesias": ["Espagnol", "Anglais"], "Ricky Martin": ["Espagnol", "Anglais"], "Luis Fonsi": ["Espagnol", "Anglais"],
    "Marc Anthony": ["Espagnol", "Anglais"], "Gloria Estefan": ["Espagnol", "Anglais"], "Jennifer Lopez": ["Anglais", "Espagnol"],
    "Pitbull": ["Anglais", "Espagnol"], "Camila Cabello": ["Anglais", "Espagnol"], "Julio Iglesias": ["Espagnol", "Français", "Anglais"],
    "Anitta": ["Portugais", "Espagnol", "Anglais"], "Amália Rodrigues": ["Portugais"], "Cesária Évora": ["Créole cap-verdien"],
    "Psy": ["Coréen"], "Jimin": ["Coréen"], "G-Dragon": ["Coréen"], "Jungkook": ["Anglais", "Coréen"],
    "Lisa": ["Anglais", "Coréen"], "Rosé": ["Anglais", "Coréen"], "Jennie": ["Anglais", "Coréen"],
    "Utada Hikaru": ["Japonais", "Anglais"], "Kyu Sakamoto": ["Japonais"],
    "Arijit Singh": ["Hindi"], "Lata Mangeshkar": ["Hindi"],
    "Umm Kulthum": ["Arabe"], "Fairuz": ["Arabe"], "Amr Diab": ["Arabe"], "Tarkan": ["Turc"],
    "Nena": ["Allemand"], "Falco": ["Allemand"], "Till Lindemann": ["Allemand"],
    "Eros Ramazzotti": ["Italien"], "Laura Pausini": ["Italien"], "Adriano Celentano": ["Italien"],
    "Domenico Modugno": ["Italien"], "Andrea Bocelli": ["Italien"], "Luciano Pavarotti": ["Italien"],
    "Damiano David": ["Anglais", "Italien"], "Youssou N'Dour": ["Wolof", "Anglais"], "Miriam Makeba": ["Xhosa", "Anglais"],
    "Wizkid": ["Anglais", "Yoruba"], "Davido": ["Anglais", "Yoruba"], "Mika": ["Anglais", "Français"],
    "Björk": ["Anglais", "Islandais"],
}
# Retirés : seule image libre = œuvre d'art, pas une photo
EXCLUDE = {"The Notorious B.I.G."}
GENDER = {"masculin": "Homme", "féminin": "Femme"}

chars, csv_rows = [], []
for name, title, diff, styles, other, tube in tsv("roster.tsv"):
    f = facts[title]
    if not f.get("image") or name in EXCLUDE:
        continue  # règle : pas de photo libre → retiré
    gender = FIX_GENDER.get(name) or GENDER[f["gender"][0]]
    birth = FIX_BIRTH.get(name) or min(int(x[1:5]) for x in f["birth"])
    dead = bool(f.get("death"))
    nat = FIX_NAT.get(name)
    if not nat:
        nat = []
        for c in f["citizenship"]:
            c = COUNTRY.get(c, c)
            if c and c not in nat:
                nat.append(c)
        # nationalité du pays de naissance en premier
        pob = next((c for c in f["pobCountry"] if c in MODERN), None)
        if pob in nat:
            nat = [pob] + [c for c in nat if c != pob]
    for c in nat:
        assert c in CONTINENT, (name, c)
    continent = CONTINENT[nat[0]]
    start = FIX_START.get(name) or min(int(x[1:5]) for x in f["start"])
    aliases = []
    for a in f.get("birthName", []) + EXTRA_ALIASES.get(name, []):
        latin = all(ord(ch) < 0x250 or ch in "’" for ch in a)  # noms en écriture latine uniquement
        if latin and a != name and a not in aliases:
            aliases.append(a)
    st = [x.strip() for x in styles.split(",")]
    langs = LANGUES.get(name, ["Anglais"])
    c = {
        "id": slug(name) or slug(title),
        "name": name,
        "aliases": aliases,
        "gender": gender,
        "styles": st,
        "nationality": nat,
        "continent": continent,
        "languages": langs,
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
    csv_rows.append([name, gender, ", ".join(st), ", ".join(nat), continent, ", ".join(langs), str(birth), str(start),
                     c["status"], diff, other, tube, f["q"]])

ids = [c["id"] for c in chars]
assert len(ids) == len(set(ids)), "ids en double"

n = len(chars)
prev = lambda k: round(sum(1 for c in chars if c.get(k)) / n, 3)
universe = {
    "id": UNIVERSE_ID,
    "name": "Chanteurs internationaux",
    "category": "personnalites",
    "gridFields": ["gender", "styles", "nationality", "continent", "languages", "birthYear", "debutYear"],
    "fieldMapping": {
        "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
                   "description": "Homme, Femme ou Non-binaire."},
        "styles": {"header": "Styles", "fonction": "Multivalue",
                   "description": "Styles musicaux principaux (Pop, Rock, Rap, R&B, Soul, Country, Reggaeton, K-pop, Afrobeats…). Orange si au moins un style est commun."},
        "nationality": {"header": "Nationalité", "fonction": "Multivalue",
                        "description": "Nationalité(s) d'après Wikidata (double nationalité comprise). Orange si au moins une est commune."},
        "continent": {"header": "Continent", "fonction": "Classique",
                      "description": "Continent de la nationalité principale (Amérique du Nord, Amérique latine, Caraïbes, Europe, Afrique, Asie, Océanie)."},
        "languages": {"header": "Langue", "fonction": "Multivalue",
                      "description": "Langue(s) dans lesquelles l'artiste chante ses tubes. Orange si au moins une est commune."},
        "birthYear": {"header": "Né(e) en", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année de naissance ; la flèche indique si l'artiste est né(e) avant ou après."},
        "debutYear": {"header": "Débuts", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année des débuts de carrière musicale (Wikidata). La flèche indique si la carrière a commencé avant ou après."},
        "status": {"header": "Statut", "fonction": "Classique", "columnWidth": "small",
                   "description": "Vivant ou Mort (décembre 2026)."},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                       "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                       "description": "Notoriété de l'artiste en France. Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
        "aliases": {"header": "Alias", "fonction": "Recherche",
                    "description": "Vrai nom, autres orthographes et groupes, utilisés pour la recherche."},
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
order = ["id", "name", "category", "gridFields", "fieldMapping", "fieldPrevalence", "characters"]
universe = {k: universe[k] for k in order}
out = os.path.join(ROOT, "data", f"{UNIVERSE_ID}.json")
with open(out, "w", encoding="utf-8") as fh:
    json.dump(universe, fh, ensure_ascii=False, indent=2)
    fh.write("\n")
print(f"{n} chanteurs -> {out}")

if "--csv" in sys.argv:
    p = sys.argv[sys.argv.index("--csv") + 1]
    with open(p, "w", encoding="utf-8-sig") as fh:
        fh.write("Nom;Genre;Styles;Nationalité;Continent;Langue;Né(e) en;Débuts;Statut;Difficulté;Indice 1 (chanson);Indice 2 (tube);Wikidata\n")
        for r in csv_rows:
            fh.write(";".join(x.replace(";", ",") for x in r) + "\n")
    print("CSV ->", p)
