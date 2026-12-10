#!/usr/bin/env python3
"""Choisit, par champion et par touche, les sons à garder (lancement + impact).
Usage : select.py <wems> <spells.json> <sortie>"""
import json, os, re, shutil, sys

src, spells, dst = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
KEYS = "QWER"


def trig_score(t):
    t = t.lower()
    if re.search(r"oncast|_cast", t): return 0
    if "missilelaunch" in t or "missilecast" in t: return 1
    if "buffactivate" in t and "deactivate" not in t: return 2
    if "hit" in t: return 3
    return 4


OVERRIDES = {
    "azir": {"AzirSoldierMissile": "W"},
    "fizz": {"FizzPiercingStrike": "Q", "FizzJump": "E", "FizzTrickSlam": "E"},
    "kalista": {"KalistaExpunge": "E"},
    "lulu": {"LuluFaerie": "E"},
    "malzahar": {"MalzaharVoidling": "W"},
    "zilean": {"Rewind": "W"},
    "orianna": {"OriannaIzuna": "Q", "OrianaIzuna": "Q", "OriannaDissonance": "W", "OrianaDissonance": "W",
                "OrianaRedact": "E", "OriannaRedact": "E", "OriannaDetonate": "R", "OrianaDetonate": "R"},
}


def classify(champ, ev):
    body = ev[len("Play_sfx_"):]
    for pre, k in OVERRIDES.get(champ, {}).items():
        for part in (body, body.split("_", 1)[-1]):
            if part.startswith(pre):
                tail = part[len(pre):]
                return k, tail, tail.startswith("_") or tail.startswith("Command_")
    m = re.match(r"Play_sfx_[^_]+_(.+)$", ev)
    if not m: return None, None, None
    rest = m.group(1)
    sp = spells.get(champ, [])
    best = None
    for i, s in enumerate(sp):
        if rest.lower().startswith(s.lower()) and (best is None or len(s) > len(sp[best])):
            best = i
    if best is not None:
        tail = rest[len(sp[best]):]
        return KEYS[best], tail, len(tail.split("_")[0]) == 0
    m2 = re.match(r"^[A-Za-z]*?(Passive|[QWERP])(\d?)([A-Z][A-Za-z]*)?_(.+)$", rest)
    if m2:
        k = "P" if m2.group(1) in ("Passive", "P") else m2.group(1)
        return k, "_" + m2.group(4), not m2.group(3)
    return None, None, None


def flat(tree):
    if isinstance(tree, int): return [tree]
    kind, kids = tree[0], tree[1:]
    if kind == "R": return flat(kids[0]) if kids else []
    out = []
    for k in kids: out += flat(k)
    return out


res = {}
for champ in sorted(os.listdir(src)):
    mp = os.path.join(src, champ, "map.json")
    if not os.path.exists(mp): continue
    m = json.load(open(mp))
    per = {}
    for ev, groups in m.items():
        k, tail, main = classify(champ, ev)
        if not k: continue
        per.setdefault(k, []).append((trig_score(tail), 0 if main else 1, ev, groups))
    out = {}
    for k, lst in per.items():
        lst.sort(key=lambda x: (x[1], x[0], x[2]))
        first = lst[0]
        layers = [first]
        hits = sorted([x for x in lst if x[0] == 3 and x is not first], key=lambda x: (x[1], x[2]))
        if first[0] != 3 and hits: layers.append(hits[0])
        parts = []
        for sc, _, ev, groups in layers:
            w = []
            for g in groups: w += flat(g)
            parts.append({"event": ev, "wems": w[:6]})
        out[k] = parts
    od = os.path.join(dst, champ)
    os.makedirs(od, exist_ok=True)
    for k, parts in out.items():
        for p in parts:
            for w in p["wems"]:
                shutil.copyfile(os.path.join(src, champ, f"{w}.wem"), os.path.join(od, f"{w}.wem"))
    res[champ] = out
    print(champ, "".join(sorted(out)))
json.dump(res, open(os.path.join(dst, "selection.json"), "w"), indent=1)
