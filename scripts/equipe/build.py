#!/usr/bin/env python3
"""scripts/equipe/pokepedia.json -> data/equipe/pokemon-dresseurs.json (mode « Équipe »).

Une équipe par Dresseur : la plus fournie, hors Pokémon Noir 2 et Blanc 2 quand c'est possible (le tournoi mondial
y donne à tout le monde une équipe qui n'est pas la sienne). equipes-corrigees.tsv remplace les équipes peu
représentatives (Pokémon Stadium, tournoi mondial, début de jeu) et ajoute des Dresseurs absents. Les Pokémon sortent du plus bas au plus haut niveau.
"""
import json, os, re, unicodedata
R = os.path.join(os.path.dirname(__file__), "..", "..")
T = json.load(open(f"{R}/data/pokemon-dresseurs.json"))["characters"]
P = json.load(open(f"{R}/data/pokemon.json"))["characters"]
SRC = json.load(open(f"{R}/scripts/equipe/pokepedia.json"))
JEUX = {
    "RB": "Rouge et Bleu", "J": "Jaune", "O": "Or et Argent", "RS": "Rubis et Saphir", "E": "Émeraude",
    "RFVF": "Rouge Feu et Vert Feuille", "DP": "Diamant et Perle", "Pt": "Platine", "HGSS": "HeartGold et SoulSilver",
    "NB": "Noir et Blanc", "N2B2": "Noir 2 et Blanc 2", "XY": "X et Y", "ROSA": "Rubis Oméga et Saphir Alpha",
    "SL": "Soleil et Lune", "USUL": "Ultra-Soleil et Ultra-Lune", "LGPE": "Let's Go, Pikachu et Let's Go, Évoli",
    "EB": "Épée et Bouclier", "DEPS": "Diamant Étincelant et Perle Scintillante", "LPA": "Légendes Pokémon : Arceus",
    "EV": "Écarlate et Violet", "LPZA": "Légendes Pokémon : Z-A", "St1": "Pokémon Stadium", "St2": "Pokémon Stadium 2",
}
norm = lambda s: re.sub(r"[^a-z0-9♀♂]", "", unicodedata.normalize("NFD", s.lower().replace("’", "'")).encode("ascii", "ignore").decode() + ("♀" if "♀" in s else "") + ("♂" if "♂" in s else ""))
BY = {norm(c["name"]): c for c in P}
EN = {n: c for c in P for n in [c["name"], *c.get("aliases", [])]}
# dresseur -> (jeu, [Pokémon]) ; jeu « - » : pas d'équipe
FIX = {}
for line in open(f"{R}/scripts/equipe/equipes-corrigees.tsv", encoding="utf-8"):
    if line.strip() and not line.startswith("#"):
        tid, jeu, _, team = line.rstrip("\n").split("\t")
        FIX[tid] = (jeu, [{"c": EN[n], "lvl": int(l), "forme": ""} for n, l in (x.rsplit(":", 1) for x in team.split())])
assert not FIX.keys() - {t["id"] for t in T}, "dresseur inconnu dans equipes-corrigees.tsv"
SUFF = re.compile(r"\s+(?:d'|de |d’)(Alola|Galar|Hisui|Paldea)$")

def level(s):
    m = re.search(r"Infobulle\|(\d+)", s) or re.search(r"\d+", s)
    return int(m.group(1) if m and m.lastindex else m.group(0)) if m else None

def member(n, l, f):
    m = SUFF.search(n)
    base, forme = (n[: m.start()], m.group(1)) if m else (n, f)
    c = BY.get(norm(base))
    return c and {"c": c, "lvl": level(l), "forme": forme if forme != "Normale" else ""}

entries, missing, few = {}, [], []
for t in T:
    teams = []
    for e in SRC.get(t["id"], []):
        ms = [member(*x) for x in e["team"]]
        if None in ms:
            print("?", t["id"], [x[0] for x, m in zip(e["team"], ms) if not m]); continue
        jeu = e["jeu"].replace("dos ", "")
        teams.append((jeu, ms))
    own = [x for x in teams if x[0] != "N2B2"] if t.get("region") != "Unys" else teams
    # jeu d'origine du Dresseur à égalité : la première équipe listée
    teams = own or teams
    best = max(teams, key=lambda x: min(6, len(x[1])), default=None)
    if t["id"] in FIX:
        best = FIX[t["id"]] if FIX[t["id"]][1] else None
    if not best:
        missing.append(t["name"]); continue
    jeu, ms = best
    if len(ms) < 2:
        few.append(t["name"]); continue
    ms = sorted(ms[:6] if len(ms) > 6 else ms, key=lambda m: m["lvl"] or 0)
    clues = [{"label": f"Niv. {m['lvl']}" if m["lvl"] else "Niv. ?", "text": m["c"]["name"],
              **({"note": m["forme"]} if m["forme"] else {}),
              "image": f"/universes/pokemon/characters/{m['c']['id']}.webp"} for m in ms]
    if jeu in JEUX:
        clues.append({"label": "Jeu", "text": JEUX[jeu]})
    for c in clues:
        if "image" in c: assert os.path.exists(f"{R}/public{c['image']}"), c
    entries[t["id"]] = clues
# équipes identiques : les deux Dresseurs sont acceptés
sig = {}
for k, v in entries.items():
    sig.setdefault(tuple(sorted(c["text"] for c in v if "image" in c)), []).append(k)
accept = {k: [x for x in g if x != k] for g in sig.values() if len(g) > 1 for k in g}
json.dump({"source": "Poképédia (équipes des Dresseurs)", "question": "À quel Dresseur appartient cette équipe ?",
           "progress": "Un Pokémon de plus à chaque erreur", "accept": accept, "entries": entries},
          open(f"{R}/data/equipe/pokemon-dresseurs.json", "w"), ensure_ascii=False, indent=1)
import collections
print(len(entries), "équipes ; sans équipe", len(missing), "; trop petites", len(few), few, "\naccept", accept)
print(collections.Counter(len(v) for v in entries.values()))
