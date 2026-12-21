"""Génère scripts/extra-fields/pokemon-dresseurs.tsv (colonnes Cheveux, Dans l'anime, Jeux).
- Cheveux : scripts/pokemon-dresseurs/cheveux.txt (à la main d'après les artworks).
- Dans l'anime : la page Poképédia a une catégorie de la série animée ou un champ animeép.
- Jeux : nombre de jeux principaux (remakes et suites comptés à part) dans ses catégories Poképédia.
Usage : python3 scripts/pokemon-dresseurs/gen-extra-fields.py puis python3 scripts/extra-fields/apply.py pokemon-dresseurs"""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
HAIR = {"N": "Noir", "M": "Brun", "R": "Roux ou rouge", "J": "Blond", "G": "Blanc ou gris", "B": "Bleu", "V": "Vert",
        "P": "Violet", "O": "Rose", "C": "Chauve", "H": "Cachés"}
GAMES = {"Rouge et Bleu", "Jaune", "Or et Argent", "Cristal", "Rubis et Saphir", "Émeraude", "Rouge Feu et Vert Feuille",
         "Diamant et Perle", "Platine", "Or HeartGold et Argent SoulSilver", "Noir et Blanc", "Noir 2 et Blanc 2", "X et Y",
         "Rubis Oméga et Saphir Alpha", "Soleil et Lune", "Ultra-Soleil et Ultra-Lune", "Let's Go, Pikachu et Let's Go, Évoli",
         "Épée et Bouclier", "Diamant Étincelant et Perle Scintillante", "Légendes Pokémon : Arceus", "Écarlate et Violet",
         "Légendes Pokémon : Z-A"}
src = json.load(open(os.path.join(HERE, "pokepedia.json"), encoding="utf-8"))
ids = json.load(open(os.path.join(HERE, "ids.json"), encoding="utf-8"))
hair = dict(l.split() for l in open(os.path.join(HERE, "cheveux.txt"), encoding="utf-8") if l.strip())
rows = ["id\thair\tinAnime\tgames"]
for title, cid in sorted(ids.items(), key=lambda x: x[1]):
    v = src[title]
    cats = v.get("cats", [])
    anime = any("Pokémon, la série" in c or "Pokémon, les horizons" in c or "(saison" in c for c in cats) \
        or re.search(r"\|\s*animeép\s*=\s*\S", v.get("box", "")) is not None
    games = sum(1 for c in cats if c.startswith("Personnage (") and c[12:-1] in GAMES)
    rows.append("\t".join([cid, HAIR[hair[cid]], "Oui" if anime else "Non", str(games)]))
open(os.path.join(HERE, "..", "extra-fields", "pokemon-dresseurs.tsv"), "w", encoding="utf-8").write("\n".join(rows) + "\n")
print(len(rows) - 1, "persos")
