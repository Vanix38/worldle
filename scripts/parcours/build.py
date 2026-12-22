"""Mode « Parcours » : scripts/parcours/<univers>.tsv -> data/parcours/<univers>.json.

Les clubs (ou équipes) dans l'ordre chronologique, puis quelques indices tirés de la fiche.
"""
import json, os, re, unicodedata

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, "..", "..")
UNIVERSES = {
    "footballeurs": ("À qui est ce parcours ? Un club de plus à chaque erreur.", [("Poste", "position"), ("Sélection", "nationality"), ("Exploit", "fact")]),
    "joueurs-nba": ("À qui est ce parcours ? Une équipe de plus à chaque erreur.", [("Poste", "position"), ("Pays", "birthCountry"), ("Maillot", "jersey"), ("Exploit", "fact")]),
}


def words(text):
    return set(re.findall(r"[a-z0-9]+", unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()))


for uid, (question, extra) in UNIVERSES.items():
    chars = json.load(open(f"{ROOT}/data/{uid}.json"))["characters"]
    rows = {}
    for line in open(f"{HERE}/{uid}.tsv"):
        if line.startswith("#") or not line.strip():
            continue
        cid, start, end, club, note = line.rstrip("\n").split("\t")
        rows.setdefault(cid, []).append((int(start), end, club, note))
    entries = {}
    for c in chars:
        stints = sorted(rows.get(c["id"], []), key=lambda r: (r[0], int(r[1]) if r[1] else 9999, bool(r[3])))
        clues = []
        for start, end, club, note in stints:
            label = f"Depuis {start}" if not end else str(start) if end == str(start) else f"{start}–{end}"
            clue = {"label": label, "text": club}
            if note:
                clue["note"] = note
            clues.append(clue)
        if not clues:
            print("sans club :", c["name"])
            continue
        for label, field in extra:
            v = c.get(field)
            if isinstance(v, list):
                v = ", ".join(v)
            # Un exploit qui contient le nom du joueur donnerait la réponse
            if field == "fact" and any(len(w) > 3 for w in words(c["name"]) & words(v)):
                continue
            if v and str(v) != "?":
                clues.append({"label": label, "text": str(v)})
        entries[c["id"]] = clues
    out = {"source": "Wikipédia (en), infobox, 22/12/2026", "question": question, "progress": "Une étape de plus à chaque erreur", "compact": True, "entries": entries}
    json.dump(out, open(f"{ROOT}/data/parcours/{uid}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print(uid, len(entries), "personnes,", max(len(v) for v in entries.values()), "indices au plus")
