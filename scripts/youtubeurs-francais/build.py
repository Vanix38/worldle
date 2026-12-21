#!/usr/bin/env python3
"""Génère data/youtubeurs-francais.json depuis roster.tsv.

Colonnes du TSV (tabulations) :
id-source, nom affiché, genre (H/F), année de naissance, code région, ville de naissance,
année de création de la chaîne principale, abonnés de la chaîne principale (millions),
contenus (séparés par des virgules), vrai nom (« ? » si inconnu), QID Wikidata.
Sources : Wikidata (naissance, ville, vrai nom), pages YouTube des chaînes (abonnés, « Actif depuis »), relevés du 19/12/2026.
"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REGIONS = {
    "IDF": "Île-de-France", "HDF": "Hauts-de-France", "GES": "Grand Est", "ARA": "Auvergne-Rhône-Alpes",
    "OCC": "Occitanie", "NAQ": "Nouvelle-Aquitaine", "PACA": "Provence-Alpes-Côte d'Azur", "BRE": "Bretagne",
    "NOR": "Normandie", "PDL": "Pays de la Loire", "CVL": "Centre-Val de Loire", "BFC": "Bourgogne-Franche-Comté",
    "COR": "Corse", "OM": "Outre-mer", "ETR": "Étranger", "?": "?",
}
# Ajustements manuels de difficulté (notoriété hors abonnés).
DIFF_OVERRIDE = {
    "jamy": "Facile", "hugodecrypte": "Facile", "lena-situations": "Facile", "enjoyphoenix": "Facile",
    "joueur-du-grenier": "Facile", "natoo": "Facile", "kyan-khojandi": "Moyen", "remi-gaillard": "Facile",
    "mcfly": "Facile", "carlito": "Facile", "mister-v": "Facile", "seb-la-frite": "Facile",
}
EXTRA_ALIASES = {
    "seb-la-frite": ["SEB"], "hugodecrypte": ["Hugo Décrypte"], "lena-situations": ["Lena Situations"],
    "hugoposay": ["Hugo Posay"], "e-penser": ["e-penser 2.0"], "science-etonnante": ["ScienceEtonnante"],
    "micmaths": [], "joueur-du-grenier": ["JDG"], "le-fossoyeur-de-films": ["Fossoyeur"],
    "jamy": ["Epicurieux"], "andy": ["Andy Raconte"], "emma-cakecup": ["Emma Paris"],
    "charlie-danger": ["Les Revues du Monde"], "pierre-chabrier": ["Vilebrequin"], "sylvain-levy": ["Vilebrequin"],
    "mcfly": ["McFly et Carlito"], "carlito": ["McFly et Carlito"], "tibo-inshape": ["Tibo"],
    "dr-nozman": ["Nozman"], "chef-michel-dumas": ["Michel Dumas"], "antoine-daniel": ["What the Cut"],
    "mathieu-sommet": ["Salut les Geeks", "SLG"], "linksthesun": ["Links"], "gotaga": ["Corentin Houssein"],
}

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

def difficulty(cid, subs):
    if cid in DIFF_OVERRIDE: return DIFF_OVERRIDE[cid]
    if subs >= 9: return "Très facile"
    if subs >= 4: return "Facile"
    if subs >= 2: return "Moyen"
    if subs >= 1: return "Difficile"
    return "Impossible"

# youtube-stats.tsv : vidéos, vues totales, vidéo la plus vue (relevés YouTube du 21/12/2026) et compte Twitch.
STATS = {}
for line in (Path(__file__).parent / "youtube-stats.tsv").read_text(encoding="utf-8").splitlines():
    if not line.strip() or line.startswith("#"): continue
    n, _cid, vids, views, top, twitch = (line.split("\t") + [""] * 6)[:6]
    STATS[n] = (vids, views, top, twitch)

# Noms à masquer dans le titre de la vidéo la plus vue (en plus du nom, des alias et du vrai nom).
MASK_EXTRA = {
    "Léna Situations": ["Lena Situations"], "Rémi Gaillard": ["REMI GAILLARD"], "Théodort": ["THEODORT"],
    "Fuze III": ["FUZE"], "Loris Giuliano": ["LORIS"], "Juju Fitcats": ["Juju Fitcats"],
}

def mask_title(title, words):
    for w in sorted({w for w in words if w and len(w) > 2}, key=len, reverse=True):
        title = re.sub(re.escape(w), "…", title, flags=re.I)
    title = re.sub(r"(…\s*)+", "… ", title)
    return re.sub(r"…\s+([)\]])", r"…\1", title).strip()

chars = []
for line in (Path(__file__).parent / "roster.tsv").read_text(encoding="utf-8").splitlines():
    if not line.strip(): continue
    src, name, g, birth, reg, city, debut, subs, content, real, qid = line.split("\t")
    cid = slug(src)
    subs = float(subs)
    aliases = []
    if real != "?" and real != name: aliases.append(real)
    for a in EXTRA_ALIASES.get(cid, []):
        if a not in aliases and a != name: aliases.append(a)
    c = {"id": cid, "name": name}
    if aliases: c["aliases"] = aliases
    c.update({
        "gender": "Homme" if g == "H" else "Femme",
        "birthYear": int(birth) if birth != "?" else "?",
        "debutYear": int(debut),
        "subscribers": subs,
        "content": content.split(","),
        "birthRegion": REGIONS[reg],
        "difficulty": difficulty(cid, subs),
        "birthCity": city if city != "?" else "Inconnue",
        "realName": real if real != "?" else "Non communiqué",
    })
    if real == name: c["realName"] = "C'est son vrai nom"
    vids, views, top, twitch = STATS[name]
    c["videos"] = int(vids) if vids != "?" else "?"
    c["views"] = round(int(views) / 1e9, 2) if views != "?" else "?"
    c["twitch"] = "Oui" if twitch else "Non"
    words = [name, real, *aliases, *MASK_EXTRA.get(name, [])] + (real.split() if real != "?" else [])
    c["topVideo"] = mask_title(top, words) if top != "?" else "Aucune vidéo publique sur sa chaîne"
    chars.append(c)

data = {
    "id": "youtubeurs-francais",
    "name": "YouTubeurs français",
    "category": "personnalites",
    "hintInterval": 4,
    "gridFields": ["gender", "content", "birthRegion", "birthYear", "debutYear", "subscribers", "videos", "views", "twitch"],
    "fieldMapping": {
        "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
                   "description": "Homme ou Femme."},
        "content": {"header": "Contenu", "fonction": "Multivalue",
                    "description": "Grands types de vidéos de la chaîne principale (Humour, Gaming, Divertissement, Vulgarisation, Lifestyle, Beauté, Vlog, Musique, Sport, Cuisine, Actualité, Cinéma, Tech, Automobile, Culture web). Orange si au moins un type est commun."},
        "birthYear": {"header": "Naissance", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année de naissance (Wikidata). « ? » si inconnue. ↑ = né(e) plus tard ; ↓ = plus tôt."},
        "debutYear": {"header": "Débuts", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année de création de la chaîne YouTube principale (« Actif depuis » sur YouTube)."},
        "subscribers": {"header": "Abonnés (M)", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                        "description": "Abonnés de la chaîne principale, en millions (relevé de décembre 2026). Une chaîne commune (McFly et Carlito, Vilebrequin) compte pour les deux."},
        "videos": {"header": "Vidéos", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                   "description": "Nombre de vidéos publiées sur la chaîne principale (relevé YouTube du 21 décembre 2026). « ? » si la chaîne n'affiche plus de vidéos."},
        "views": {"header": "Vues (Md)", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                  "description": "Vues totales de la chaîne principale, en milliards (relevé YouTube du 21 décembre 2026)."},
        "twitch": {"header": "Twitch", "fonction": "Classique", "columnWidth": "small",
                   "description": "Oui s'il ou elle a une chaîne Twitch à son nom (plus de 10 000 followers)."},
        "birthRegion": {"header": "Région", "fonction": "Classique",
                        "description": "Région de naissance (régions actuelles). « Étranger » si né hors de France, « Outre-mer » pour les DROM, « ? » si inconnue."},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                       "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                       "description": "Notoriété du youtubeur, surtout d'après ses abonnés. Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
        "aliases": {"header": "Alias", "fonction": "Recherche",
                    "description": "Vrai nom et autres noms de chaîne, utilisés pour la recherche."},
        "birthCity": {"header": "Indice 1", "fonction": "Indice",
                      "hint": {"prompt": "Ville de naissance", "icon": "FaCity", "order": 1},
                      "description": "Ville de naissance (Wikidata)."},
        "topVideo": {"header": "Indice 2", "fonction": "Indice",
                     "hint": {"prompt": "Vidéo la plus vue", "icon": "FaYoutube", "order": 2},
                     "description": "Titre de sa vidéo la plus vue (hors Shorts), son nom masqué par « … »."},
        "realName": {"header": "Indice 3", "fonction": "Indice",
                     "hint": {"prompt": "Vrai nom", "icon": "FaIdCard", "order": 3},
                     "description": "Vrai nom quand il est public."},
    },
    "characters": chars,
}
keys = [k for k in data["fieldMapping"]]
data["fieldPrevalence"] = {k: round(sum(1 for c in chars if k in c) / len(chars), 3) for k in keys}
out = ROOT / "data" / "youtubeurs-francais.json"
out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(chars), "youtubeurs →", out)
