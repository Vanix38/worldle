#!/usr/bin/env python3
"""Extrait du dump du wiki The Boys (the-boys.fandom.com) ce dont build_the_boys.py a besoin.

Le dump vient de project-files/the-boys/telecharger-the-boys.html (zip the-boys-1.zip → pages.json).
Usage : python3 scripts/the-boys/extract_wiki.py chemin/vers/pages.json
Écrit scripts/the-boys/wiki-snapshot.json : pour chaque perso du roster, genre, espèce, statut,
alias VO, 1re apparition, épisodes vus (listes « Cast » des pages d'épisodes), mort.
Ordre de diffusion : The Boys S1, S2, S3, Gen V S1, The Boys S4, Gen V S2, The Boys S5.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SEASONS = ["1", "2", "3", "GV1", "4", "GV2", "5"]
FIRST = ["first", "boysfirst", "boysonly", "genvfirst", "genvonly", "firstseen", "first_seen"]
LAST = ["last", "boyslast", "genvlast", "lastseen", "last_seen", "boysonly", "genvonly"]
# Liens des listes « Cast » qui sont des redirections vers la vraie page.
ALIAS = {"Rufus": "Rufus McCurdy", "TNT Twins": "The TNT Twins", "Tessa": "The TNT Twins", "Tommy": "The TNT Twins",
         "Doppleganger": "Doppelganger", "Drummer Boy": "Supersonic", "Monique": "Monique Milk", "Calhoun": "Steven Calhoun",
         "Hugh Campbell": "Hugh Campbell Sr.", "Sam": "Sam Riordan", "Steve (The Boys)": "Steve (TV Series)", "Jamie (Kid)": "Jamie"}


def infobox(wt):
    m = re.search(r"\{\{\s*(Character Info Double|Character Info|Character2|Character|Infobox/Character)\s*(?:<!--.*?-->)?\s*\|", wt)
    if not m:
        return None
    i, depth, j = m.start(), 0, m.start()
    while j < len(wt):
        if wt.startswith("{{", j):
            depth += 1; j += 2; continue
        if wt.startswith("}}", j):
            depth -= 1; j += 2
            if depth == 0:
                break
            continue
        j += 1
    body = wt[m.end() - 1:j - 2]
    parts, cur, dep, k = [], "", 0, 0
    while k < len(body):
        two = body[k:k + 2]
        if two in ("{{", "[["):
            dep += 1; cur += two; k += 2; continue
        if two in ("}}", "]]"):
            dep -= 1; cur += two; k += 2; continue
        if body[k] == "|" and dep == 0:
            parts.append(cur); cur = ""; k += 1; continue
        cur += body[k]; k += 1
    parts.append(cur)
    double = m.group(1) == "Character Info Double"
    f = {}
    for p in parts:
        if "=" not in p:
            continue
        a, b = p.split("=", 1)
        a = a.strip()
        if double and a.startswith("TB"):
            a = a[2:]
        elif double and re.match(r"^[A-Z]{1,}[a-z_]", a) and not a.islower():
            continue  # autre série (Vought Rising…)
        f.setdefault(a, b.strip())
    return f


def eps(s, seen=False):
    out = []
    for pre, se, n, note in re.findall(r"\{\{\s*Ep\s*\|\s*([A-Za-z]*)(\d+)x(\d+)[^}]*\}\}\s*(?:<br\s*/?>)?\s*(\{\{ci\|[^}]*\}\}|<small>[^<]*</small>|\([^)]*\))?", s or ""):
        if seen and re.search(r"photo|mention", note, re.I):
            continue
        k = pre + se if pre else se
        if k in SEASONS:
            out.append([SEASONS.index(k), int(n)])
    return out


def clean(s):
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"\{\{ci\|[^}]*\}\}|<small>.*?</small>", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s)
    s = re.sub(r"'''?|\{\{[^}]*\}\}", "", s)
    return re.sub(r"\s+", " ", s).strip()


def main():
    dump = json.load(open(sys.argv[1], encoding="utf-8"))["en"]
    pages = dump["pages"]
    roster = [l.split("|")[0] for l in open(os.path.join(HERE, "roster.tsv"), encoding="utf-8") if l.strip() and not l.startswith("#")]
    # Listes « Cast » des épisodes (sans « credit only » / voix seule).
    cast = {}
    for t in dump["episodeTitles"]:
        w = pages[t]["wikitext"]
        a = re.search(r"\|\s*season\s*=\s*(\w+)", w); b = re.search(r"\|\s*number\s*=\s*(\d+)", w)
        if not a or not b or a.group(1) not in SEASONS:
            continue
        code = [SEASONS.index(a.group(1)), int(b.group(1))]
        i = w.find("==Cast") if "==Cast" in w else w.find("== Cast")
        j = re.search(r"\n==\s*(Deaths|Appearances|Trivia|Gallery|Notes|Music|Videos|References)", w[i:])
        sec = w[i:i + j.start()] if j else w[i:]
        for line in sec.split("\n"):
            m = re.search(r"\bas\b(.*)", line) if line.startswith("*") else None
            if not m:
                continue
            note = " ".join(re.findall(r"\(([^)]*)\)", m.group(1))).lower()
            if re.search(r"credit only|voice|audio", note):
                continue
            for link in re.findall(r"\[\[([^\]|#]+)", m.group(1)):
                link = ALIAS.get(link.strip(), link.strip())
                cast.setdefault(link, set()).add(tuple(code))
    snap = {}
    for t in roster:
        f = infobox(pages[t]["wikitext"]) or {}
        fe = [e for k in FIRST for e in eps(f.get(k), True)]
        ce = sorted(list(x) for x in cast.get(t, ()))
        seen = fe + ce
        last = [e for k in LAST for e in eps(f.get(k))] + ce + fe
        aliases = [clean(a) for a in re.split(r"<br\s*/?>|\n", f.get("aliases", "") + "<br>" + f.get("real_name", "") + "<br>" + f.get("full_name", ""))]
        snap[t] = {
            "gender": clean(f.get("gender", "")),
            "species": clean(f.get("species", "")),
            "status": clean(f.get("status", "")),
            "first": min(seen),
            "last": max(last),
            "death": (eps(f.get("death episode")) or [None])[0],
            "episodes": len(ce),
            "series": sorted({"Gen V" if SEASONS[e[0]].startswith("GV") else "The Boys" for e in seen + ce}),
            "aliases": [a for a in dict.fromkeys(aliases) if a and len(a) < 40],
        }
    json.dump(snap, open(os.path.join(HERE, "wiki-snapshot.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(snap), "persos")


if __name__ == "__main__":
    main()
