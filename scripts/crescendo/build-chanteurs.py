#!/usr/bin/env python3
"""scripts/crescendo/deezer.json -> data/crescendo/chanteurs-{francais,internationaux}.json (mode « Crescendo »).

deezer.json : titres les plus écoutés de chaque artiste (rang Deezer, décembre 2026). Les deux derniers indices sont les
chansons les plus connues, déjà choisies à la main dans l'univers (indices 2 puis 1).
"""
import json, os, re, unicodedata
R = os.path.join(os.path.dirname(__file__), "..", "..")
D = json.load(open(f"{R}/scripts/crescendo/deezer.json"))
# Artistes dont Deezer ne remonte pas assez de titres : du plus connu au moins connu
D["Patrick Bruel"] = [0, 0, ["Alors regarde~900", "J'te l'dis quand même~890", "Qui a le droit...~880", "Mon amant de Saint-Jean~500"]]
D["Slimane"] = [0, 0, ["Paname~900", "Adieu~890", "XY~800", "La recette~700"]]
D["Lomepal"] = [0, 0, ["1000°C~900", "Mômes~890", "Bécane~800", "Auburn~700"]]
D["Michael Bublé"] = [0, 0, ["Everything~900", "Home~890", "It's a Beautiful Day~800", "Sway~700"]]
D["Bing Crosby"] = [0, 0, ["True Love~900", "Pennies from Heaven~890", "Don't Fence Me In~800", "Too-Ra-Loo-Ra-Loo-Ral~700"]]
norm = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode())
FEAT = re.compile(r"\s*[\(\[](?:featuring|feat|ft|with|avec|from|en duo|duo|extrait|tir[ée]|bof?|bande|version|live|remaster|remix|radio|edit|single|album|original|mono|stereo|acoustic|acoustique|en public|prod)\b[^\)\]]*[\)\]]", re.I)
TAIL = re.compile(r"\s+-\s+(?:.*(?:remaster|version|live|edit|mix|mono|stereo|feat|from|single|radio|en public|session|acoustic|bof|music).*|\d{4}.*)$", re.I)
XMAS = re.compile(r"no[eë]l|christmas|santa|jingle|sapin|snow|xmas|navidad|holy night|wonderland|petit papa|minuit|minuet|rois mages|divin enfant|tambour|drummer boy|anges dans nos|traineau|traîneau|bonhomme hiver|vive le vent|ave maria|joy to the world|sainte nuit|silent night|deck the hall|cold outside|merriest|rudolph|reindeer|let it snow|auld lang|emmanuel|adeste|feliz|merry|sleigh|marshmallow|tannenbaum|caroling|mistletoe|bethlehem|star in the east|cocoa|holly|what child|hear what i|chimenea|littlest angel|cold december|hot in december|kings of orient", re.I)
SKIP = re.compile(r"medley|interlude|\bintro\b|\boutro\b|remix|karaok|\blive\b|instrumental|\bdub\b|sped up|slowed", re.I)

def clean(t):
    t = re.sub(r"^Ridez, J\.: ", "", TAIL.sub("", FEAT.sub("", t)))
    t = re.sub(r"\s+(?:featuring|feat\.?|ft\.) .*$", "", t, flags=re.I)
    if t.count("(") != t.count(")"): t = t.split("(")[0]
    return re.sub(r"\s+", " ", t).strip(" -")

for uid, question in (("chanteurs-francais", "Quel artiste chante ces titres ?"), ("chanteurs-internationaux", "Quel artiste chante ces titres ?")):
    entries, few = {}, []
    for c in json.load(open(f"{R}/data/{uid}.json"))["characters"]:
        hints = [h for h in (c.get("hint2"), c.get("hint1")) if h]
        known = {norm(re.sub(r"\(.*?\)", "", h)) for h in hints} | {norm(h) for h in hints}
        names = [norm(x) for x in [c["name"], *c.get("aliases", [])]]
        words = [norm(w) for w in re.split(r"[\s\-]+", c["name"]) if len(norm(w)) >= 4]
        rows = []
        for t in (D.get(c["name"]) or [0, 0, []])[2]:
            title, rank = t.rsplit("~", 1)
            if SKIP.search(title): continue
            title = clean(title); n = norm(title); n0 = norm(re.sub(r"\(.*?\)", "", title))
            if not n0 or len(title) > 60 or "http" in title or XMAS.search(title): continue
            if any(x and len(x) >= 3 and x in n for x in names) or any(w in n for w in words): continue
            if any(k and (k in n or n0 in k) for k in known) or any(norm(r[0]) == n or norm(re.sub(r"\(.*?\)", "", r[0])) == n0 for r in rows): continue
            rows.append((title, int(rank)))
        rows.sort(key=lambda r: -r[1])
        want = 6 - len(hints)
        rows = rows[:16]
        idx = range(len(rows)) if len(rows) <= want else sorted({round(k * (len(rows) - 1) / (want - 1)) if k else 1 for k in range(want)} | {len(rows) - 1})
        # du moins écouté au plus écouté, puis les deux titres choisis à la main
        picked = [rows[i][0] for i in sorted(idx, reverse=True)][:want] if rows else []
        clues = picked + hints
        if len(clues) < 4: few.append((c["name"], len(clues)))
        entries[c["id"]] = [{"label": f"Titre {i + 1}", "text": t} for i, t in enumerate(clues)]
    json.dump({"source": "Titres les plus écoutés (Deezer, décembre 2026)", "question": question,
               "progress": "Un titre plus connu à chaque erreur", "entries": entries},
              open(f"{R}/data/crescendo/{uid}.json", "w"), ensure_ascii=False, indent=1)
    print(uid, len(entries), "courts :", few)
