#!/usr/bin/env python3
"""Génère data/streamers-francais.json à partir de scripts/streamers-francais/streamers.json.

streamers.json = instantané Twitch (GQL public : followers, date de création du compte,
bio, catégories des VOD récentes) + Wikidata (date de naissance, vrais noms), relevé le
19/12/2026. Genre et « contenu phare » sont renseignés à la main.

Usage : python3 scripts/streamers-francais/build.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(__file__).with_name("streamers.json")
OUT = ROOT / "data" / "streamers-francais.json"

FOLLOWER_TIERS = [
    (2_000_000, "Plus de 2 M"),
    (1_000_000, "1 M – 2 M"),
    (500_000, "500 k – 1 M"),
    (250_000, "250 k – 500 k"),
    (100_000, "100 k – 250 k"),
    (0, "Moins de 100 k"),
]
FOLLOWER_ORDER = [label for _, label in reversed(FOLLOWER_TIERS)]

# Difficulté d'après le nombre de followers, ajustée à la main pour quelques figures
# plus connues (ou moins) que leur chaîne Twitch ne le laisse penser.
DIFFICULTY_TIERS = [
    (1_500_000, "Très facile"),
    (800_000, "Facile"),
    (350_000, "Moyen"),
    (150_000, "Difficile"),
    (0, "Impossible"),
]
DIFFICULTY_OVERRIDE = {
    "samueletienne": "Très facile",
    "joueur_du_grenier": "Très facile",
    "antoinedaniel": "Facile",
    "hugodecrypte": "Facile",
    "ponce": "Facile",
    "mistermv": "Facile",
    "kennys": "Moyen",
    "frigiel": "Moyen",
    "jeanmassiet": "Moyen",
    "clemovitch": "Moyen",
    "sebjdg": "Moyen",
    "blitzstream": "Difficile",
    "marcuszeboulet": "Difficile",
    "usul2000": "Difficile",
    "adrienmenielle": "Difficile",
    "montedelinguisticae": "Difficile",
}

# Libellés Twitch → français.
GAME_FR = {
    "Discussions": "Discussions (Just Chatting)",
    "Talk-shows et podcasts": "Talk-shows et podcasts",
    "Événements spéciaux": "Événements spéciaux",
    "Chess": "Échecs",
    "Board Games": "Jeux de société",
    "Sport": "Sport",
}

EMAIL_RE = re.compile(r"\S+@\S+")
URL_RE = re.compile(r"(https?://\S+|www\.\S+|\S+\.(com|fr|tv|gg|org)\S*)", re.I)
HANDLE_RE = re.compile(r"@\w+")


def slug(login: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", login.lower()).strip("-")


def tier(value, tiers):
    for floor, label in tiers:
        if value >= floor:
            return label
    return tiers[-1][1]


def clean_bio(s: dict) -> str:
    bio = s["bio"] or ""
    bio = EMAIL_RE.sub("", bio)
    bio = URL_RE.sub("", bio)
    bio = HANDLE_RE.sub("", bio)
    bio = re.sub(r"\s+[-–]\s+", " | ", bio)
    bio = re.sub(r"(:D)\s+", r"\1 | ", bio)
    # Phrases de contact (« Contact pro : », « Pour toute demande… ») vidées par le retrait des mails.
    bio = re.sub(r"[^|•\n.!?]*\b(contact|mail|e-mail|email|business|demandes?)\b[^|•\n.!?]*", "", bio, flags=re.I)
    # Masque le pseudo, le login et les vrais noms connus : la bio ne doit pas donner la réponse.
    words = {s["name"], s["login"], *s["aliases"]}
    parts = {p for w in words for p in [w, *w.split()] if len(p) >= 3}
    for part in sorted(parts, key=len, reverse=True):
        bio = re.sub(r"(?<!\w)" + re.escape(part) + r"(?!\w)", "███", bio, flags=re.I)
    bio = re.sub(r"[\s📩✉️💌➤]*([-|•:/]+[\s📩✉️💌➤]*)*$", "", bio.strip())
    bio = re.sub(r"\s*💌\s*PRO\s*$", "", bio)
    bio = re.sub(r"\s{2,}", " ", bio).strip(" -|•➤")
    return bio or "Bio Twitch vide"


def top_category(s: dict) -> str:
    games = [g for g in s["games"] if g[0] != "?"]
    if games:
        name = games[0][0]
    elif s.get("lastGame"):
        name = s["lastGame"]
    else:
        return "Aucun live récent"
    return GAME_FR.get(name, name)


def build():
    streamers = json.loads(SRC.read_text(encoding="utf-8"))
    characters = []
    for s in streamers:
        seen, aliases = {s["name"].lower()}, []
        for a in s["aliases"]:
            if a.lower() not in seen:
                seen.add(a.lower())
                aliases.append(a)
        characters.append(
            {
                "id": slug(s["login"]),
                "name": s["name"],
                "aliases": aliases,
                "gender": "Homme" if s["gender"] == "H" else "Femme",
                "content": s["content"],
                "birthYear": s["birthYear"],
                "twitchSince": s["twitchSince"],
                "followers": tier(s["followers"], FOLLOWER_TIERS),
                "difficulty": DIFFICULTY_OVERRIDE.get(s["login"], tier(s["followers"], DIFFICULTY_TIERS)),
                "hint1": top_category(s),
                "hint2": clean_bio(s),
            }
        )
    characters.sort(key=lambda c: c["name"].lower())

    data = {
        "id": "streamers-francais",
        "name": "Streamers français",
        "category": "personnalites",
        "hintInterval": 5,
        "gridFields": ["gender", "content", "birthYear", "twitchSince", "followers"],
        "fieldMapping": {
            "gender": {
                "header": "Genre",
                "fonction": "Classique",
                "columnWidth": "small",
                "description": "Homme ou Femme.",
            },
            "content": {
                "header": "Contenu",
                "fonction": "Classique",
                "description": (
                    "Ce qui fait la réputation de sa chaîne : Discussion, Variété (beaucoup de jeux différents), "
                    "FPS, Fortnite, League of Legends, Minecraft, MMO / RPG, Football, Actualité, Rétrogaming, IRL…"
                ),
            },
            "birthYear": {
                "header": "Naissance",
                "fonction": "ComparaisonChiffre",
                "columnWidth": "small",
                "description": "Année de naissance (Wikidata). « ? » quand elle n'est pas publique : pas de flèche.",
            },
            "twitchSince": {
                "header": "Sur Twitch depuis",
                "fonction": "ComparaisonChiffre",
                "columnWidth": "small",
                "description": "Année de création de sa chaîne Twitch.",
            },
            "followers": {
                "header": "Followers",
                "fonction": "Comparaison",
                "order": FOLLOWER_ORDER,
                "description": "Nombre de followers de sa chaîne Twitch (décembre 2026), par tranche. La flèche indique s'il en a plus ou moins.",
            },
            "difficulty": {
                "header": "Difficulté",
                "fonction": "Comparaison",
                "columnWidth": "small",
                "order": ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
                "description": "Notoriété du streamer (surtout son nombre de followers). Ordre : Très facile → Facile → Moyen → Difficile → Impossible.",
            },
            "aliases": {
                "header": "Alias",
                "fonction": "Recherche",
                "description": "Nom de chaîne Twitch et vrai nom quand il est public (recherche uniquement).",
            },
            "hint1": {
                "header": "Indice 1",
                "fonction": "Indice",
                "hint": {"prompt": "Catégorie la plus streamée", "icon": "FaGamepad"},
                "description": "Catégorie Twitch où il a passé le plus de temps sur ses derniers lives (VOD disponibles en décembre 2026).",
            },
            "hint2": {
                "header": "Indice 2",
                "fonction": "Indice",
                "hint": {"prompt": "Bio Twitch", "icon": "FaQuoteLeft"},
                "description": "Sa bio Twitch, pseudo, vrai nom et contacts masqués.",
            },
        },
        "characters": characters,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{len(characters)} streamers -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    build()
