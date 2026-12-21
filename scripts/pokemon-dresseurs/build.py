"""Univers « Dresseurs Pokémon » : data/pokemon-dresseurs.json depuis les infobox Poképédia.

    python3 scripts/pokemon-dresseurs/build.py

Source : scripts/pokemon-dresseurs/pokepedia.json (infobox + catégories de chaque page,
récupérées sur pokepedia.fr via son API) et corrections à la main dans OVERRIDES ci-dessous.
Images : public/universes/pokemon-dresseurs/characters/<id>.webp (artworks Poképédia).
"""
import json, os, re, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SRC = json.load(open(os.path.join(ROOT, "scripts/pokemon-dresseurs/pokepedia.json"), encoding="utf-8"))

GAMES = [
    ("Rouge et Bleu", 1), ("Jaune", 1), ("Or et Argent", 2), ("Cristal", 2),
    ("Rubis et Saphir", 3), ("Émeraude", 3), ("Rouge Feu et Vert Feuille", 3),
    ("Diamant et Perle", 4), ("Platine", 4), ("Or HeartGold et Argent SoulSilver", 4),
    ("Noir et Blanc", 5), ("Noir 2 et Blanc 2", 5), ("X et Y", 6), ("Rubis Oméga et Saphir Alpha", 6),
    ("Soleil et Lune", 7), ("Ultra-Soleil et Ultra-Lune", 7), ("Let's Go, Pikachu et Let's Go, Évoli", 7),
    ("Épée et Bouclier", 8), ("Diamant Étincelant et Perle Scintillante", 8), ("Légendes Pokémon : Arceus", 8),
    ("Écarlate et Violet", 9), ("Légendes Pokémon : Z-A", 9),
]
GAME_GEN = dict(GAMES)
GAME_ORDER = [g for g, _ in GAMES]
GEN_REGION = {1: "Kanto", 2: "Johto", 3: "Hoenn", 4: "Sinnoh", 5: "Unys", 6: "Kalos", 7: "Alola", 8: "Galar", 9: "Paldea"}
REGIONS = ["Kanto", "Johto", "Hoenn", "Sinnoh", "Unys", "Kalos", "Alola", "Galar", "Hisui", "Paldea", "Septentria"]
TYPES = ["Normal", "Combat", "Vol", "Poison", "Sol", "Roche", "Insecte", "Spectre", "Acier", "Feu", "Eau",
         "Plante", "Électrik", "Psy", "Glace", "Dragon", "Ténèbres", "Fée"]
TEAMS = {
    "Membre de la Team Rocket": "Team Rocket", "Membre de la Team Aqua": "Team Aqua",
    "Membre de la Team Magma": "Team Magma", "Membre de la Team Galaxie": "Team Galaxie",
    "Membre de la Team Plasma": "Team Plasma", "Membre de la Team Flare": "Team Flare",
    "Membre de la Team Skull": "Team Skull", "Membre de la Fondation Æther": "Fondation Æther",
    "Membre de Macro Cosmos": "Macro Cosmos", "Membre de la Team Star": "Team Star",
    "Membre du Groupe Galaxie": "Groupe Galaxie", "Membre du Clan Diamant": "Clan Diamant",
    "Membre du Clan Perle": "Clan Perle", "Membre de l'Ultra-Commando": "Ultra-Commando",
}
# Persos de l'anime seul : génération = celle de la région de leur saison.
ANIME_ONLY_GEN = {
    "Sacha Ketchum": 1, "Jacky Léon": 1, "Régis Chen": 1, "Richie": 1, "Max (frère de Flora)": 3,
    "Drew": 3, "Harley": 3, "Solidad": 3, "Paul": 4, "Zoé (Sinnoh)": 4, "Gilles (Sinnoh)": 4,
    "Niko": 5, "Virgile": 5, "Alain": 6, "Goh": 8, "Cassidy": 1, "Butch": 1, "Liko": 9, "Friede": 9,
}

# Corrections à la main (valeurs Poképédia incomplètes ou trompeuses).
OVERRIDES = {
    "Sacha Ketchum": {"name": "Sacha", "ace": "Pikachu", "job": "Dresseur Pokémon"},
    "Lévy & Tatia": {"gender": "Duo"},
    "Blue": {"specialty": ["Aucun"], "ace": "Roucarnage / Dracaufeu (selon le starter)"},
    "Red": {"ace": "Pikachu"},
    "Kassis": {"region": "Septentria"},
    "Roseille": {"region": "Septentria"},
    "Menzi": {"region": "Paldea"},
    "Pania": {"region": "Paldea"},
    "Aurel": {"region": "Hisui"},
    "Lucia": {"region": "Hisui"},
    "Elio": {"region": "Alola"},
    "Selene": {"region": "Alola"},
    "Brice (Hoenn)": {"region": "Hoenn"},
    "Flora (Hoenn)": {"region": "Hoenn"},
    "Lilie": {"specialty": ["Aucun"], "ace": "Cosmog (Nébu)"},
    "Liko": {"ace": "Poussacha"},
    "Friede": {"ace": "Capitaine Pikachu", "role": ["Professeur", "Personnage de l'anime"]},
    "Jessie": {"ace": "Qulbutoké"},
    "James": {"ace": "Arbok / Boustiflor"},
    "Iris (Unys)": {"region": "Unys"},
    "Glacia": {"region": "Hoenn"},
    "Olga (Conseil 4)": {"region": "Kanto"},
    "Major Bob": {"region": "Kanto"},
    "Bastien (Champion)": {"region": "Hoenn"},
    "Kabu": {"region": "Galar"},
    "Norman": {"region": "Hoenn"},
    "Aldo": {"ace": "Mackogneur"},
    "Giovanni": {"specialty": ["Sol"], "ace": "Rhinoféros / Persian"},
    "Nikolaï": {"ace": "Cliticlic"},
    "Alyxia": {"ace": "Lougaroc (forme nocturne)"},
    "Gladys": {"ace": "Momartik"},
}

ROLE_FROM_CAT = [
    ("Personnage incarné par le joueur", "Héros"),
    ("Rival", "Rival"),
    ("Champion d'Arène", "Champion d'Arène"),
    ("Membre du Conseil 4", "Conseil 4"),
    ("Leader de team", "Boss de team"),
    ("Professeur Pokémon", "Professeur"),
    ("Doyen", "Doyen"),
    ("Capitaine d'Épreuve", "Capitaine"),
    ("Meneur de Zone", "Meneur de Zone"),
    ("Dresseur partenaire", "Partenaire"),
]


def clean(v):
    v = re.sub(r"\{\{[Ss]up\|[^{}]*\}\}", "", v)
    v = re.sub(r"\{\{[Tt]ype\|([^{}|]*)[^{}]*\}\}", r"\1", v)
    v = re.sub(r"\{\{[Jj]eu\|([^{}|]*)[^{}]*\}\}", r"\1", v)
    v = re.sub(r"\{\{[^{}|]*\|([^{}|]*)(\|[^{}]*)?\}\}", r"\1", v)
    v = re.sub(r"\{\{[^{}]*\}\}", "", v)
    v = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", v)
    v = re.sub(r"<br ?/?>", " / ", v)
    v = re.sub(r"<[^>]+>", "", v)
    v = re.sub(r"'''?", "", v)
    return re.sub(r"\s+", " ", v).strip(" .;,")


def field(box, key):
    m = re.search(r"\n\s*\|\s*" + re.escape(key) + r"\s*=([^\n]*)", box)
    return clean(m.group(1)) if m else ""


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def specialty(pref):
    found = []
    for m in re.finditer(r"[Tt]ype\s+([A-ZÉa-zéèêë]+)", pref):
        t = m.group(1).capitalize().replace("Electrik", "Électrik").replace("Tenebres", "Ténèbres")
        if t in TYPES and t not in found:
            found.append(t)
    return found or ["Aucun"]


def ace(pref, box):
    p = re.sub(r"Pokémon de [Tt]ype\s+\S+( (ou|et) [Tt]?y?p?e?\s*\S+)?", "", pref)
    p = re.sub(r"^\s*[Tt]ype\s+\S+", "", p)
    p = re.sub(r"\((dans|selon)[^)]*\)?", "", p)
    p = re.sub(r"(PM|DP|LPA|USUL|N2B2|NB|NoNo2|BlBl2|LGPE|PMS|ROSA|RSROSA|Colo)\b", "", p)
    p = p.strip(" /,.")
    if not p or p.lower().startswith(("aucun", "inconnu", "tous")):
        prin = field(box, "pokemonprincipal")
        p = prin or ""
    p = re.sub(r"\*", "", p)
    p = re.sub(r"\s*/\s*Souhaite obtenir.*", "", p)
    if re.search(r"/\s*/", p):
        p = re.split(r"/\s*/", p)[-1]
    p = re.sub(r"\s+", " ", p).strip(" /,.")
    return p or "Aucun en particulier"


def job(prof):
    j = re.split(r" / |, puis | puis ", prof)[0]
    j = re.sub(r"(NB|N2B2|NoN2B2|RSROSA|PtHGSS|NBN2B2|Bl|USUL|LPA|E)$", "", j).strip(" .")
    return j[:1].upper() + j[1:] if j else "Dresseur Pokémon"


def game_label(g):
    return g if g.startswith("Légendes") else "Pokémon " + g


def region_of(r, gen):
    for reg in REGIONS:
        if reg in r:
            return reg
    return GEN_REGION.get(gen, "Inconnue")


rows = []
names_seen = {}
for title, v in SRC.items():
    box, cats = v["box"], v["cats"]
    games = sorted([c[12:-1] for c in cats if c.startswith("Personnage (") and c[12:-1] in GAME_GEN], key=GAME_ORDER.index)
    anime = title in ANIME_ONLY_GEN or not games
    gen = GAME_GEN[games[0]] if games else ANIME_ONLY_GEN.get(title)
    if gen is None:
        continue
    o = OVERRIDES.get(title, {})
    name = o.get("name") or re.sub(r"\s*\(.*\)$", "", title)
    sexe = field(box, "sexe")
    gender = o.get("gender") or ("Femme" if sexe.startswith("F") else "Homme" if sexe.startswith("M") else "Inconnu")
    region = o.get("region") or ("Hisui" if games and games[0] == "Légendes Pokémon : Arceus" else region_of(field(box, "région"), gen))
    if anime and not o.get("region"):
        region = region_of(field(box, "région"), gen)
    prof = field(box, "profession")
    roles = []
    for cat, label in ROLE_FROM_CAT:
        if cat in cats and label not in roles:
            roles.append(label)
    if re.search(r"Maître( de la Ligue)?", prof) and "Maître" not in roles:
        roles.append("Maître")
    if any(c.startswith("Membre d") and c in TEAMS for c in cats) and not roles:
        roles.append("Membre de team")
    if title.startswith("Professeur") and "Professeur" not in roles:
        roles.append("Professeur")
    if anime:
        roles.append("Personnage de l'anime")
    if not roles:
        roles.append("Personnage clé")
    roles = o.get("role", roles)
    teams = [TEAMS[c] for c in cats if c in TEAMS]
    if any(r in roles for r in ("Champion d'Arène", "Conseil 4", "Maître")):
        teams.append("Ligue Pokémon")
    pref = field(box, "pokemonpref")
    rows.append({
        "title": title,
        "name": name,
        "gender": gender,
        "region": region,
        "role": roles,
        "affiliation": sorted(set(teams)) or ["Aucune"],
        "specialty": o.get("specialty") or specialty(pref),
        "generation": gen,
        "ace": o.get("ace") or ace(pref, box),
        "job": o.get("job") or job(prof).replace(re.sub(r"\s*\(.*\)$", "", title), "???"),
        "firstGame": game_label(games[0]) if games and not anime else "Série animée",
        "aliases": [a for a in [field(box, "nomen")] if a and a != name and "Pas de nom" not in a],
    })

# Noms en double → on garde le titre Poképédia (ex. « Max (Team Magma) »).
count = {}
for r in rows:
    count[r["name"]] = count.get(r["name"], 0) + 1
for r in rows:
    if count[r["name"]] > 1:
        r["name"] = r["title"]

# Difficulté : héros/rivaux/champions/maîtres des jeux = faciles ; teams et anime secondaires = plus durs.
VERY_EASY = {"Sacha Ketchum", "Pierre (Kanto)", "Ondine", "Jessie", "James", "Professeur Chen", "Giovanni", "Red", "Blue",
             "Cynthia", "Peter", "Pierre Rochard", "Régis Chen", "Major Bob", "Morgane", "Erika", "Koga", "Auguste",
             "Tarak", "N", "Silver (Johto)", "Flora (Hoenn)", "Aurore (Sinnoh)", "Serena", "Lilie", "Menzi", "Rachid",
             "Iris (Unys)", "Lem", "Goh", "Liko", "Paul"}
for r in rows:
    t, roles = r["title"], r["role"]
    if t in VERY_EASY:
        d = "Très facile"
    elif any(x in roles for x in ("Héros", "Rival", "Maître", "Boss de team", "Champion d'Arène", "Conseil 4")) or t.startswith("Professeur"):
        d = "Facile"
    elif any(x in roles for x in ("Professeur", "Doyen", "Capitaine", "Personnage de l'anime")) or "Team Rocket" in r["affiliation"]:
        d = "Moyen"
    else:
        d = "Difficile"
    r["difficulty"] = d

chars = []
ids = set()
for r in sorted(rows, key=lambda r: (r["generation"], r["name"])):
    cid = slug(r["name"])
    assert cid not in ids, cid
    ids.add(cid)
    img_src = os.path.join(ROOT, "scripts/pokemon-dresseurs/.img", r["title"] + ".webp")
    c = {"id": cid, "name": r["name"]}
    for k in ("gender", "region", "role", "affiliation", "specialty", "generation", "difficulty", "ace", "job", "firstGame"):
        c[k] = r[k]
    if r["aliases"]:
        c["aliases"] = r["aliases"]
    c["_title"] = r["title"]
    chars.append(c)

fieldMapping = {
    "gender": {"header": "Genre", "fonction": "Classique", "columnWidth": "small", "description": "Homme ou Femme (« Duo » pour Lévy & Tatia)."},
    "region": {"header": "Région", "fonction": "Classique", "columnWidth": "small", "description": "Région d'origine d'après Poképédia, sinon région du jeu où le perso apparaît (Hisui pour Légendes Pokémon : Arceus, Septentria pour le DLC d'Écarlate et Violet)."},
    "role": {"header": "Rôle", "fonction": "Multivalue", "description": "Héros (perso jouable), Rival, Champion d'Arène, Conseil 4, Maître, Professeur, Boss de team, Membre de team, Doyen, Capitaine, Meneur de Zone, Partenaire, Personnage de l'anime… Plusieurs rôles possibles (ex. Blue : Rival, Champion d'Arène, Conseil 4)."},
    "affiliation": {"header": "Affiliation", "fonction": "Multivalue", "description": "Ligue Pokémon (champions, Conseil 4, maîtres), teams (Rocket, Aqua, Magma, Galaxie, Plasma, Flare, Skull, Star…), Fondation Æther, Macro Cosmos, Groupe Galaxie, Clans de Hisui… « Aucune » sinon."},
    "specialty": {"header": "Type favori", "fonction": "Multivalue", "columnWidth": "small", "description": "Type de prédilection (champions, Conseil 4…), « Aucun » s'il n'en a pas."},
    "generation": {
        "header": "Gén.", "fonction": "ComparaisonChiffre", "columnWidth": "small",
        "description": "Génération du premier jeu principal où le perso apparaît (1 : Rouge/Bleu … 9 : Écarlate/Violet). Persos de l'anime seul : génération de la région de leur saison.",
        "progressFilter": {
            "title": "Quelles générations ?",
            "description": "Coche les générations des dresseurs à deviner. Seuls les dresseurs apparus dans ces générations pourront être à deviner.",
            "allLabel": "Toutes les générations (sans limite)",
            "allSelectedSummary": "Toutes les générations",
        },
    },
    "difficulty": {"header": "Difficulté", "fonction": "Comparaison", "columnWidth": "small", "order": ["Très facile", "Facile", "Moyen", "Difficile"], "description": "Très facile : persos stars (Sacha, Pierre, Ondine, Team Rocket, Cynthia…). Facile : héros, rivaux, champions, Conseil 4, maîtres, boss. Moyen : professeurs, doyens, capitaines, anime, Team Rocket. Difficile : le reste."},
    "ace": {"header": "Pokémon", "fonction": "Indice", "description": "Indice 1 : son Pokémon emblématique.", "hint": {"prompt": "Pokémon emblématique", "icon": "FaDragon", "order": 1}},
    "job": {"header": "Profession", "fonction": "Indice", "description": "Indice 2 : profession d'après Poképédia (« Championne d'Arène et top modèle », « Commandant de la Team Galaxie »…).", "hint": {"prompt": "Profession", "icon": "FaBriefcase", "order": 2}},
    "firstGame": {"header": "1ᵉʳ jeu", "fonction": "Indice", "description": "Indice 3 : premier jeu principal où il apparaît (ou « Série animée »).", "hint": {"prompt": "Premier jeu", "icon": "FaGamepad", "order": 3}},
    "aliases": {"header": "Alias", "fonction": "Recherche", "description": "Nom anglais (recherche uniquement)."},
}

out_chars = [{k: v for k, v in c.items() if not k.startswith("_")} for c in chars]
prev = {k: round(sum(1 for c in out_chars if c.get(k) not in (None, "", "Inconnue")) / len(out_chars), 3) for k in fieldMapping}
data = {
    "id": "pokemon-dresseurs",
    "name": "Dresseurs Pokémon",
    "hintInterval": 5,
    "gridFields": ["gender", "region", "role", "affiliation", "specialty", "generation"],
    "fieldMapping": fieldMapping,
    "fieldPrevalence": prev,
    "characters": out_chars,
}
json.dump(data, open(os.path.join(ROOT, "data/pokemon-dresseurs.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(os.path.join(ROOT, "data/pokemon-dresseurs.json"), "a").write("\n")
json.dump({c["_title"]: c["id"] for c in chars}, open(os.path.join(ROOT, "scripts/pokemon-dresseurs/ids.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(out_chars), "dresseurs")

import subprocess, sys
subprocess.run([sys.executable, os.path.join(ROOT, "scripts/pokemon-dresseurs/gen-extra-fields.py")], check=True)
subprocess.run([sys.executable, os.path.join(ROOT, "scripts/extra-fields/apply.py"), "pokemon-dresseurs"], check=True)
