#!/usr/bin/env python3
"""scripts/journal/techniques.tsv -> data/journal/world-of-warcraft.json (mode « Journal du boss »).

Une ligne = une technique, de la plus commune à la plus reconnaissable ; le donjon ou raid ferme la liste.
"""
import collections, json, os
R = os.path.join(os.path.dirname(__file__), "..", "..")
U = json.load(open(f"{R}/data/world-of-warcraft.json"))
IDS = {c["id"] for c in U["characters"]}
rows = collections.OrderedDict()
for line in open(f"{R}/scripts/journal/techniques.tsv", encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    cid, inst, name, text = line.rstrip("\n").split("\t")
    assert cid in IDS, cid
    e = rows.setdefault(cid, {"inst": inst, "t": []})
    e["t"].append((name, text))
entries = {}
for cid, e in rows.items():
    clues = [{"label": f"Technique {i + 1}", "text": n, **({"note": t} if t else {})} for i, (n, t) in enumerate(e["t"])]
    assert len(clues) >= 2, cid
    if e["inst"]:
        clues.append({"label": "Lieu", "text": e["inst"]})
    entries[cid] = clues
out = {
    "source": "Journal des rencontres de World of Warcraft (textes français du jeu), via wago.tools",
    "question": "Quel boss utilise ces techniques ? Son nom est masqué.",
    "progress": "Une technique de plus à chaque erreur",
    "accept": {k: v for k, v in {"chambellan-forteramure": ["fandral-forteramure"]}.items() if k in entries and v[0] in IDS},
    "entries": entries,
}
os.makedirs(f"{R}/data/journal", exist_ok=True)
json.dump(out, open(f"{R}/data/journal/world-of-warcraft.json", "w"), ensure_ascii=False, indent=1)
print(len(entries), out["accept"])
