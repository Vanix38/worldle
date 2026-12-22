#!/usr/bin/env python3
"""scripts/crescendo/{personnalites-tele,humoristes-francais,sportifs-francais}.txt -> data/crescendo/*.json."""
import json, os, re, unicodedata
R = os.path.join(os.path.dirname(__file__), "..", "..")
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", s.lower().replace("œ", "oe")).encode("ascii", "ignore").decode()).strip()
Q = {
    "personnalites-tele": ("Qui a travaillé dans ces émissions ?", "Émission", "Une émission plus connue à chaque erreur"),
    "humoristes-francais": ("À qui doit-on ces spectacles, films et sketchs ?", "Indice", "Un indice plus connu à chaque erreur"),
    "sportifs-francais": ("À qui appartient ce palmarès ?", "Indice", "Un indice plus connu à chaque erreur"),
}
# « fact » qui contient le nom de la réponse : version sans le nom.
FACT = {
    "lenny-martinez": "Petit-fils de Mariano, grimpeur prodige",
    "claude-makelele": "A donné son nom à un poste, celui de sentinelle devant la défense",
    "mike-maignan": "Gardien de l'AC Milan et de l'équipe de France, surnommé « Magic »",
}
for uid, (question, label, progress) in Q.items():
    src = f"{R}/scripts/crescendo/{uid}.txt"
    if not os.path.exists(src): continue
    C = {c["id"]: c for c in json.load(open(f"{R}/data/{uid}.json"))["characters"]}
    entries = {}
    for line in open(src, encoding="utf-8"):
        if line.startswith("#") or not line.strip(): continue
        cid, *clues = line.rstrip("\n").split("|")
        assert cid in C and cid not in entries, cid
        if uid == "sportifs-francais": clues.append(FACT.get(cid, C[cid]["fact"]))
        assert len(clues) >= 3 and len(set(clues)) == len(clues) and all(c.strip() for c in clues), line
        words = [w for w in norm(C[cid]["name"]).split() if len(w) >= 4]
        for c in clues:
            leak = set(words) & set(norm(c).split())
            if leak: print("NOM VISIBLE", cid, c)
        entries[cid] = [{"label": f"{label} {i + 1}", "text": c[0].upper() + c[1:]} for i, c in enumerate(clues)]
    sig = {}
    for k, v in entries.items(): sig.setdefault(tuple(c["text"] for c in v), []).append(k)
    accept = {k: [x for x in g if x != k] for g in sig.values() if len(g) > 1 for k in g}
    miss = [c for c in C if c not in entries]
    json.dump({"source": "fr.wikipedia.org (décembre 2026)", "question": question, "progress": progress, "accept": accept, "entries": entries},
              open(f"{R}/data/crescendo/{uid}.json", "w"), ensure_ascii=False, indent=1)
    print(uid, len(entries), "sans indices :", miss, accept)
