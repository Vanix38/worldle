#!/usr/bin/env python3
"""Mode « Compétence » de Marvel Rivals.

Source : marvelrivals.fandom.com, Template:Abilities/<Héros> (touches PC). Liste des compétences :
scripts/marvel-rivals/abilities.txt (« héros|nom|touche wiki », une ligne par icône, dans l'ordre
des PNG). Icônes : <dossier>/<n>.png (88 px, glyphe gris foncé sur fond transparent), téléchargées
depuis Special:FilePath sur le PC de Vanix. Les icônes larges 192×64 des attaques de base sont
laissées de côté. Le glyphe est recolorié en clair pour le fond sombre du jeu.
Sortie : data/abilities/marvel-rivals.json + public/universes/marvel-rivals/abilities/<id>-<slug>.webp.

Usage : python3 -I scripts/marvel-rivals/build-abilities.py <dossier des PNG>
Si <n>.png manque dans le dossier, la webp déjà présente dans public/ est conservée (ajout de héros
sans retélécharger toutes les icônes). Décembre 2026 : +9 héros (White Fox → Dracula), icônes
téléchargées depuis static.wikia.nocookie.net (« <Nom> Icon.png »).
"""
import json, os, re, sys, unicodedata

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT_JSON = os.path.join(ROOT, "data", "abilities", "marvel-rivals.json")
OUT_DIR = os.path.join(ROOT, "public", "universes", "marvel-rivals", "abilities")

# Touches PC du wiki → touche du jeu (ordre = barre de compétences du jeu).
KEYS = [
    ("LMB", "Clic gauche"),
    ("RMB", "Clic droit"),
    ("SHIFT", "Maj"),
    ("E", "E"),
    ("F", "F"),
    ("V", "V"),
    ("SPACE", "Espace"),
    ("Q", "Ultime"),
    ("P", "Passif"),
]
KEY_MAP = {"lmb": "LMB", "rmb": "RMB", "shift": "SHIFT", "lshift": "SHIFT", "e": "E", "f": "F",
           "v": "V", "space": "SPACE", "q": "Q", "passive": "P"}

# Icônes retirées (revue visuelle) : visage du héros reconnaissable ou texte dans l'icône.
EXCLUDE = {
    ("captain-america", "Leading Dash"),      # tête casquée de Cap
    ("cloak-and-dagger", "Light's Embrace"),  # visage de Dagger
    ("magneto", "Iron Bulwark"),              # casque de Magneto
    ("mantis", "Natural Anger"),              # tête de Mantis
    ("spider-man", "Spider-Sense"),           # tête de Spider-Man
    ("squirrel-girl", "Squirrel Blockade"),   # tête de Squirrel Girl
    ("squirrel-girl", "Tail Bounce"),         # tête de Squirrel Girl
    ("mister-fantastic", "Brainiac Bounce"),  # visage de Mister Fantastic
    ("phoenix", "Dark Ascent"),               # Phoenix en entier
    ("deadpool", "Deadpool In Your Area - Duelist"),      # masque de Deadpool
    ("deadpool", "Deadpool In Your Area - Strategist"),   # masque de Deadpool
    ("deadpool", "Pop Quiz!"),                # Deadpool en entier
    ("black-cat", "Malkin Misfortune"),       # tête de chat (masque de Black Cat)
    ("black-cat", "Sticky Paws"),             # masque de Black Cat
    ("devil-dinosaur", "Prehistoric Plating"),  # tête de Devil Dinosaur
    ("gorr", "Shadow Harvest"),               # visages
    ("gorr", "Symbiote Swarm"),               # tête de symbiote
}

# Noms nettoyés (variantes de Deadpool, etc.).
RENAME = {
    "Headshot! - Duelist": "Headshot!",
    "Hazardous Hijinks - Duelist": "Hazardous Hijinks",
    "Healing Hijinks - Strategist": "Healing Hijinks",
}


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main(src):
    universe = json.load(open(os.path.join(ROOT, "data", "marvel-rivals.json")))
    ids = {c["id"] for c in universe["characters"]}
    chars = {}
    os.makedirs(OUT_DIR, exist_ok=True)
    written = set()
    lines = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "abilities.txt"), encoding="utf-8").read().splitlines()
    for n, line in enumerate(lines):
        cid, name, key = line.split("|")
        if (cid, name) in EXCLUDE:
            continue
        assert cid in ids, cid
        k = KEY_MAP[key.lower()]
        name = RENAME.get(name, name)
        aid = slug(name)
        lst = chars.setdefault(cid, [])
        assert all(a["id"] != aid for a in lst), (cid, aid)
        lst.append({"key": k, "name": name, "id": aid})
        out = f"{cid}-{aid}.webp"
        written.add(out)
        png = os.path.join(src, f"{n}.png")
        if not os.path.exists(png):
            assert os.path.exists(os.path.join(OUT_DIR, out)), (n, out)
            continue
        img = Image.open(png).convert("RGBA")
        if img.size[0] > 88:  # icônes 280 px de Black Cat
            img = img.resize((88, 88), Image.LANCZOS)
        alpha = img.getchannel("A")
        light = Image.new("RGBA", img.size, (240, 240, 240, 255))
        light.putalpha(alpha)
        light.save(os.path.join(OUT_DIR, out), "WEBP", quality=90, method=6)
    for f in os.listdir(OUT_DIR):
        if f not in written:
            os.remove(os.path.join(OUT_DIR, f))
    order = {k: i for i, (k, _) in enumerate(KEYS)}
    for lst in chars.values():
        lst.sort(key=lambda a: order[a["key"]])
    data = {
        "source": "marvelrivals.fandom.com (Template:Abilities, touches PC), décembre 2026",
        "noun": "héros",
        "glyph": True,
        "keys": [{"key": k, "label": l} for k, l in KEYS],
        "characters": dict(sorted(chars.items())),
    }
    with open(OUT_JSON, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    print(len(chars), "héros,", sum(len(v) for v in chars.values()), "compétences")


if __name__ == "__main__":
    main(sys.argv[1])
