#!/usr/bin/env python3
"""scripts/fusion/fusions.json -> data/fusion/pokemon.json (mode « Fusion »).

fusions.json : {fichier: [n° national de la tête, n° national du corps, [artistes]]} ; les sprites (96 × 96, dessinés par
des fans de Pokémon Infinite Fusion) sont dans public/universes/pokemon/fusions/.
"""
import json, os
R = os.path.join(os.path.dirname(__file__), "..", "..")
P = json.load(open(f"{R}/data/pokemon.json"))["characters"]
NUM = {int(a[1:]): c["id"] for c in P for a in c.get("aliases", []) if a.startswith("#") and a[1:].isdigit()}
S = json.load(open(f"{R}/scripts/fusion/fusions.json"))
out = {}
for f, (h, b, artists) in S.items():
    assert h != b and os.path.exists(f"{R}/public/universes/pokemon/fusions/{f}.webp"), f
    out[f] = {"head": NUM[h], "body": NUM[b], "artists": artists}
json.dump({"source": "Sprites des fans de Pokémon Infinite Fusion (infinitefusiondex.com)", "fusions": out},
          open(f"{R}/data/fusion/pokemon.json", "w"), ensure_ascii=False, indent=1)
print(len(out), "fusions,", len({x for e in out.values() for x in (e["head"], e["body"])}), "Pokémon")
