#!/usr/bin/env python3
"""Mixe les sons choisis (select.py) en un mp3 par compétence.

Lancement (+ couches simultanées) à t=0, impact à HIT_AT secondes. Coupé à MAX_LEN s, fondu,
normalisé, mp3 mono 64 kb/s. Sortie : public/universes/league-of-legends/ability-sounds/<id>-<touche>.mp3
+ data/ability-sounds/league-of-legends.json.
Usage : build_sounds.py <dossier sel> <vgmstream-cli> <racine du repo>
"""
import json, os, subprocess, sys, tempfile

HIT_AT = 0.45
MAX_LEN = 4.0
KEY_ORDER = "PQWER"

sel_dir, vgm, repo = sys.argv[1:4]
sel = json.load(open(os.path.join(sel_dir, "selection.json")))
lol = json.load(open(os.path.join(repo, "data/league-of-legends.json")))
by_name = {c["name"]: c["id"] for c in lol["characters"]}
ids = {}
for line in open(os.path.join(repo, "scripts/lol/ddragon.csv"), encoding="utf-8"):
    if line.startswith("#") or ";" not in line:
        continue
    dd, fr = line.split(";")[:2]
    if fr in by_name:
        ids[dd.lower()] = by_name[fr]
out_dir = os.path.join(repo, "public/universes/league-of-legends/ability-sounds")
os.makedirs(out_dir, exist_ok=True)
tmp = tempfile.mkdtemp()


def wav(champ, w):
    p = os.path.join(tmp, f"{w}.wav")
    if not os.path.exists(p):
        subprocess.run([vgm, "-o", p, os.path.join(sel_dir, champ, f"{w}.wem")], capture_output=True)
    return p if os.path.exists(p) else None


def dur(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", p], capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


result = {}
missing = []
for champ, keys in sorted(sel.items()):
    cid = ids.get(champ)
    if not cid:
        missing.append(champ)
        continue
    entries = []
    for key in KEY_ORDER:
        parts = keys.get(key)
        if not parts:
            continue
        inputs, delays = [], []
        for i, part in enumerate(parts):
            for w in part["wems"]:
                p = wav(champ, w)
                if p and dur(p) > 0.05:
                    inputs.append(p)
                    delays.append(0 if i == 0 else int(HIT_AT * 1000))
        if not inputs:
            continue
        args = ["ffmpeg", "-y", "-v", "error"]
        for p in inputs:
            args += ["-i", p]
        chains = [f"[{i}:a]aformat=channel_layouts=mono:sample_rates=44100,adelay={d}[a{i}]" for i, d in enumerate(delays)]
        mix = "".join(f"[a{i}]" for i in range(len(inputs)))
        flt = ";".join(chains) + f";{mix}amix=inputs={len(inputs)}:normalize=0,atrim=0:{MAX_LEN},afade=t=out:st={MAX_LEN - 0.4}:d=0.4,silenceremove=stop_periods=-1:stop_threshold=-60dB:stop_duration=0.3,loudnorm=I=-16:TP=-1.5[o]"
        name = f"{cid}-{key}.mp3"
        args += ["-filter_complex", flt, "-map", "[o]", "-ac", "1", "-ar", "44100", "-b:a", "64k", os.path.join(out_dir, name)]
        r = subprocess.run(args, capture_output=True, text=True)
        if r.returncode != 0:
            print("ERR", champ, key, r.stderr[-300:])
            continue
        entries.append({"key": key, "file": name})
    if entries:
        result[cid] = entries
    print(champ, cid, "".join(e["key"] for e in entries), flush=True)

os.makedirs(os.path.join(repo, "data/ability-sounds"), exist_ok=True)
json.dump({"source": "Fichiers du jeu (banques Wwise SFX du skin de base)", "characters": result},
          open(os.path.join(repo, "data/ability-sounds/league-of-legends.json"), "w"), ensure_ascii=False, indent=2)
print("missing ids:", missing)
