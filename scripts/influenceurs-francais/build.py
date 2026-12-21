#!/usr/bin/env python3
"""Génère data/influenceurs-francais.json depuis roster.tsv, tiktok.json et instagram.json.

roster.tsv (tabulations) : nom affiché, genre (H/F), année de naissance (« ? »), vrai nom (« = » si c'est
son nom de scène, « ? » si inconnu), contenus (virgules), passé par la téléréalité (Oui/Non), compte TikTok,
compte Instagram, contenu phare (indice 1), alias (virgules).
tiktok.json : relevé des profils TikTok (abonnés exacts, 20/12/2026).
instagram.json : abonnés Instagram tels qu'affichés par Instagram (arrondis : « 3M », « 674K »), 20/12/2026.
Naissance et vrai nom : Wikidata quand l'élément existe.
"""
import json, re, unicodedata
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parents[1]

# Notoriété grand public au-delà des abonnés.
DIFF_OVERRIDE = {
    "lea-elui": "Très facile", "just-riadh": "Très facile", "jeremstar": "Facile", "maeva-ghennam": "Facile",
    "jessica-thivenin": "Facile", "caroline-receveur": "Facile", "magali-berdah": "Facile",
    "poupette-kenza": "Facile", "cedric-grolet": "Facile", "thylane-blondeau": "Moyen",
    "jessie-inchauspe": "Difficile", "noholito": "Moyen", "shayvise": "Moyen", "redha-jr": "Moyen",
}


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def ig_count(txt):
    if not txt:
        return 0.0
    m = re.match(r"([\d.,]+)([KM]?)", txt)
    n = float(m.group(1).replace(",", ""))
    return n / 1000 if m.group(2) == "K" else n if m.group(2) == "M" else n / 1e6


def difficulty(cid, subs):
    if cid in DIFF_OVERRIDE:
        return DIFF_OVERRIDE[cid]
    if subs >= 6: return "Très facile"
    if subs >= 3: return "Facile"
    if subs >= 1.5: return "Moyen"
    if subs >= 0.8: return "Difficile"
    return "Impossible"


tiktok = {o["h"]: o for o in json.loads((HERE / "tiktok.json").read_text(encoding="utf-8"))}
instagram = json.loads((HERE / "instagram.json").read_text(encoding="utf-8"))

chars = []
for line in (HERE / "roster.tsv").read_text(encoding="utf-8").splitlines():
    if not line.strip() or line.startswith("#"):
        continue
    name, g, birth, real, content, tv, tt, ig, hint, aliases = (line.split("\t") + [""] * 10)[:10]
    cid = slug(re.sub(r"\(.*\)", "", name))
    ttf = tiktok[tt]["f"] / 1e6 if tt else 0.0
    igf = ig_count(instagram.get(ig)) if ig else 0.0
    platform = "TikTok" if ttf >= igf else "Instagram"
    other = igf if platform == "TikTok" else ttf
    other = max(round(other, 2), 0.01) if other > 0 else 0
    tt_year = datetime.fromtimestamp(tiktok[tt]["ct"], timezone.utc).year if tt else "Pas de TikTok"
    subs = round(max(ttf, igf), 1)
    al = [a for a in aliases.split(",") if a and a != name]
    if real not in ("=", "?") and real not in al:
        al.insert(0, real)
    c = {"id": cid, "name": name}
    if al:
        c["aliases"] = al
    c.update({
        "gender": "Homme" if g == "H" else "Femme",
        "content": content.split(","),
        "platform": platform,
        "followers": subs,
        "otherFollowers": other,
        "tiktokSince": tt_year,
        "realityTv": tv,
        "birthYear": int(birth) if birth != "?" else "?",
        "difficulty": difficulty(cid, subs),
        "signature": hint,
        "realName": name if real == "=" else (real if real != "?" else "Non communiqué"),
    })
    if real == "=":
        c["realName"] = "C'est son vrai nom"
    chars.append(c)

data = {
    "id": "influenceurs-francais",
    "name": "Influenceurs français",
    "category": "personnalites",
    "hintInterval": 4,
    "gridFields": ["gender", "content", "platform", "followers", "otherFollowers", "tiktokSince", "realityTv", "birthYear"],
    "fieldMapping": {
        "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small",
                   "description": "Homme ou Femme."},
        "content": {"header": "Contenu", "fonction": "Multivalue",
                    "description": "Grands types de contenus (Humour, Lifestyle, Beauté, Mode, Famille, Cuisine, Fitness, Danse, Musique, Divertissement, Business, Santé, Gaming). Orange si au moins un type est commun."},
        "platform": {"header": "Réseau phare", "fonction": "Classique", "columnWidth": "small",
                     "description": "Réseau où il ou elle a le plus d'abonnés : TikTok ou Instagram."},
        "followers": {"header": "Abonnés (M)", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Abonnés sur son réseau phare, en millions (relevé du 20 décembre 2026 ; Instagram arrondit au million au-delà d'un million)."},
        "otherFollowers": {"header": "Autre réseau (M)", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                           "description": "Abonnés sur l'autre réseau (Instagram si son réseau phare est TikTok, et inversement), en millions. 0 s'il n'y a pas de compte."},
        "tiktokSince": {"header": "Sur TikTok depuis", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                        "description": "Année de création du compte TikTok. « Pas de TikTok » s'il n'en a pas. ↑ = compte créé plus tard ; ↓ = plus tôt."},
        "realityTv": {"header": "Téléréalité", "fonction": "Classique", "columnWidth": "small",
                      "description": "Oui si la personne a été révélée ou est passée par la téléréalité (Les Marseillais, Les Anges, Secret Story…)."},
        "birthYear": {"header": "Naissance", "fonction": "ComparaisonChiffre", "columnWidth": "small",
                      "description": "Année de naissance (Wikidata). « ? » si elle n'est pas publique. ↑ = né(e) plus tard ; ↓ = plus tôt."},
        "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small",
                       "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                       "description": "Notoriété, surtout d'après les abonnés. Ordre : Très facile → Facile → Moyen → Difficile → Impossible."},
        "aliases": {"header": "Alias", "fonction": "Recherche",
                    "description": "Vrai nom, pseudo et noms de compte, utilisés pour la recherche."},
        "signature": {"header": "Indice 1", "fonction": "Indice",
                      "hint": {"prompt": "Contenu phare", "icon": "FaHashtag", "order": 1},
                      "description": "Ce qui l'a fait connaître sur les réseaux."},
        "realName": {"header": "Indice 2", "fonction": "Indice",
                     "hint": {"prompt": "Vrai nom", "icon": "FaIdCard", "order": 2},
                     "description": "Vrai nom quand il est public."},
    },
    "characters": chars,
}
data["fieldPrevalence"] = {k: round(sum(1 for c in chars if k in c) / len(chars), 3) for k in data["fieldMapping"]}
out = ROOT / "data" / "influenceurs-francais.json"
out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(len(chars), "influenceurs →", out)
