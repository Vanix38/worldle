#!/usr/bin/env python3
"""Banques Wwise (LoL) -> pour chaque événement Play_* : liste d'arbres de sons (wem).

Sortie : <out>/<champ>/map.json {event: [[wem, ...] par action]} + les .wem utiles.
Usage : bnk_events.py <dossier out/ de extract_all.py> <dossier sortie>
"""
import json, os, re, struct, sys

SKIP = re.compile(r"(BasicAttack|CritAttack|Attack\d|_Dance|Joke|Taunt|Laugh|Death|Recall|Idle|Spawn|Emote|Homeguard|Respawn|LevelUp|Run_|Move|Footstep|Foley|Select)", re.I)


def fnv1(s):
    h = 2166136261
    for c in s.lower().encode():
        h = (h * 16777619) & 0xFFFFFFFF
        h ^= c
    return h


def sections(b):
    i, out = 0, {}
    while i + 8 <= len(b):
        tag, ln = b[i:i + 4], struct.unpack_from("<I", b, i + 4)[0]
        out.setdefault(tag, []).append(b[i + 8:i + 8 + ln])
        i += 8 + ln
    return out


def hirc(data, objs):
    (n,) = struct.unpack_from("<I", data, 0)
    i = 4
    for _ in range(n):
        t, sz = struct.unpack_from("<BI", data, i)
        body = data[i + 5:i + 5 + sz]
        (oid,) = struct.unpack_from("<I", body, 0)
        objs[oid] = (t, body)
        i += 5 + sz


def read_wpk(b):
    assert b[:4] == b"r3d2"
    _, n = struct.unpack_from("<II", b, 4)
    offs = struct.unpack_from(f"<{n}I", b, 12)
    out = {}
    for o in offs:
        if not o:
            continue
        doff, dsz, nl = struct.unpack_from("<III", b, o)
        name = b[o + 12:o + 12 + nl * 2].decode("utf-16le")
        out[int(name.split(".")[0])] = b[doff:doff + dsz]
    return out


def main():
    src, dst = sys.argv[1], sys.argv[2]
    for champ in sorted(os.listdir(src)):
        d = os.path.join(src, champ)
        if not os.path.isdir(d):
            continue
        objs, media = {}, {}
        for fn in os.listdir(d):
            p = os.path.join(d, fn)
            if fn.endswith(".bnk"):
                s = sections(open(p, "rb").read())
                for h in s.get(b"HIRC", []):
                    hirc(h, objs)
                if b"DIDX" in s and b"DATA" in s:
                    didx, data = s[b"DIDX"][0], s[b"DATA"][0]
                    for k in range(0, len(didx), 12):
                        wid, off, sz = struct.unpack_from("<III", didx, k)
                        media[wid] = data[off:off + sz]
            elif fn.endswith(".wpk"):
                media.update(read_wpk(open(p, "rb").read()))
        ids = {k for k, (t, _) in objs.items() if t in (2, 5, 6, 9)}

        def contains(body, x):
            return struct.pack("<I", x) in body[4:]

        def leaves(oid, seen):
            if oid in seen or oid not in objs:
                return []
            seen.add(oid)
            t, body = objs[oid]
            if t == 2:
                (src_id,) = struct.unpack_from("<I", body, 9)
                return [src_id]
            kids = []
            for c in ids:
                if c != oid and contains(body, c) and contains(objs[c][1], oid):
                    k = leaves(c, seen)
                    if k:
                        kids.append(k[0] if len(k) == 1 else k)
            return [["L" if t == 9 else "R"] + kids] if kids else []

        names = open(os.path.join(d, "events.txt")).read().split("\n") if os.path.exists(os.path.join(d, "events.txt")) else []
        res = {}
        for ev in sorted(set(names)):
            if not ev.startswith("Play_") or SKIP.search(ev):
                continue
            e = objs.get(fnv1(ev))
            if not e or e[0] != 4:
                continue
            body = e[1]
            cnt = body[4]
            acts = struct.unpack_from(f"<{cnt}I", body, 5)
            groups = []
            for a in acts:
                if a in objs and objs[a][0] == 3:
                    ab = objs[a][1]
                    atype, target = struct.unpack_from("<HI", ab, 4)
                    if atype == 0x0403:
                        w = leaves(target, set())
                        if w:
                            groups.append(w[0])
            if groups:
                res[ev] = groups
        od = os.path.join(dst, champ)
        os.makedirs(od, exist_ok=True)
        used = set()
        def walk(n):
            if isinstance(n, int):
                if n in media: used.add(n)
            elif isinstance(n, list):
                for x in n: walk(x)
        walk(list(res.values()))
        for w in used:
            open(os.path.join(od, f"{w}.wem"), "wb").write(media[w])
        json.dump(res, open(os.path.join(od, "map.json"), "w"))
        print(champ, len(res), len(used), sum(len(media[w]) for w in used) // 1024, "KB")


if __name__ == "__main__":
    main()
