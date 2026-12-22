#!/usr/bin/env python3
"""scripts/crescendo/films.json -> data/crescendo/acteurs-{americains,francais}.json (mode « Crescendo »).

films.json : « titre~année~nombre de Wikipédias qui ont un article » (Wikidata, décembre 2026), de la plus connue à la moins
connue. Le nombre de Wikipédias sert de notoriété. Les deux derniers indices viennent de l'univers : film phare puis rôle.
"""
import json, os, re, unicodedata
R = os.path.join(os.path.dirname(__file__), "..", "..")
F = json.load(open(f"{R}/scripts/crescendo/films.json"))
norm = lambda s: re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFD", s.lower().replace("œ", "oe")).encode("ascii", "ignore").decode()).strip()
STOP = set("le la les l un une des du de d the a an et of and mr mrs".split())
key = lambda t: " ".join([w for w in norm(re.sub(r"\(.*?\)", "", t)).split() if w not in STOP][:2])

for uid in ("acteurs-americains", "acteurs-francais"):
    entries, few = {}, []
    for c in json.load(open(f"{R}/data/{uid}.json"))["characters"]:
        film, role = (c["hint2"], c["hint1"]) if uid == "acteurs-americains" else (c["hint1"], c["hint2"])
        words = {w for w in norm(c["name"]).split() if len(w) >= 4}
        seen, rows = {key(film)}, []
        for x in F[uid].get(c["id"], []):
            t, y, n, p = x.rsplit("~", 3)
            t = re.sub(r"\s*\((?:film|série).*?\)", "", t)
            k = key(t)
            if k in seen or words & set(norm(t).split()) or norm(film) in norm(t) or norm(t) in norm(film): continue
            seen.add(k)
            rows.append(f"{t} ({'série, ' if p == 's' else ''}{y})" if y else t)
        pos = [i for i in (18, 11, 5, 1) if i < len(rows)]
        if len(rows) < 12: pos = sorted({round(i * (len(rows) - 1) / 3) for i in range(4)}, reverse=True) if rows else []
        titles = [rows[i] for i in pos]
        clues = [{"label": f"Titre {i + 1}", "text": t} for i, t in enumerate(titles)]
        clues.append({"label": f"Titre {len(titles) + 1}", "text": film})
        if role and norm(role) not in norm(film): clues.append({"label": "Rôle", "text": role})
        if len(titles) < 3: few.append(c["name"])
        entries[c["id"]] = clues
    json.dump({"source": "Filmographies Wikidata (décembre 2026)", "question": "Qui a joué dans ces films et ces séries ?",
               "progress": "Un titre plus connu à chaque erreur", "entries": entries},
              open(f"{R}/data/crescendo/{uid}.json", "w"), ensure_ascii=False, indent=1)
    print(uid, len(entries), "courts :", few)
