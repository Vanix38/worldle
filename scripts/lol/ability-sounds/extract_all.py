#!/usr/bin/env python3
"""Pour chaque champion : skin0.bin + banques SFX du skin de base (pas de VO)."""
import os, re, struct, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from wad_extract import read_toc, read_entry, xxh64

champ_dir, out_root = sys.argv[1], sys.argv[2]
only = set(sys.argv[3:])
for wad in sorted(glob.glob(os.path.join(champ_dir, "*.wad.client"))):
    base = os.path.basename(wad)[: -len(".wad.client")]
    if "." in base:
        continue
    name = base.lower()
    if only and name not in only:
        continue
    out = os.path.join(out_root, name)
    if os.path.exists(os.path.join(out, "done")):
        continue
    os.makedirs(out, exist_ok=True)
    try:
        with open(wad, "rb") as f:
            toc = read_toc(f)
            binp = f"data/characters/{name}/skins/skin0.bin"
            h = xxh64(binp.encode())
            if h not in toc:
                print(name, "NO BIN"); continue
            b = read_entry(f, toc[h])
            open(os.path.join(out, "skin0.bin"), "wb").write(b)
            paths, events = set(), []
            for m in re.finditer(rb"(ASSETS|assets)/[Ss]ounds/[\x20-\x7e]+?\.(bnk|wpk)", b):
                p = m.group(0).decode()
                if "/sfx/" in p.lower():
                    paths.add(p)
            for m in re.finditer(rb"Play_", b):
                s = m.start()
                (ln,) = struct.unpack_from("<H", b, s - 2)
                if 5 < ln < 200:
                    events.append(b[s : s + ln].decode("latin1"))
            open(os.path.join(out, "events.txt"), "w").write("\n".join(events))
            got = []
            for p in sorted(paths):
                hh = xxh64(p.lower().encode())
                if hh in toc:
                    open(os.path.join(out, os.path.basename(p).lower()), "wb").write(read_entry(f, toc[hh]))
                    got.append(os.path.basename(p))
            open(os.path.join(out, "done"), "w").write("\n".join(sorted(paths)))
            print(name, len(events), got)
    except Exception as e:
        print(name, "ERR", e)
