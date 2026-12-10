#!/usr/bin/env python3
"""Lit un .wad.client de League of Legends (v3) et extrait des entrées par chemin.

Pur Python (xxh64 maison) + `zstd` en ligne de commande, pour tourner sans pip.
Usage : wad_extract.py <fichier.wad.client> <dossier_sortie> <chemin> [<chemin> ...]
        wad_extract.py --list <fichier.wad.client>
"""
import struct, subprocess, sys, os, zlib

M = (1 << 64) - 1
P1, P2, P3, P4, P5 = 11400714785074694791, 14029467366897019727, 1609587929392839161, 9650029242287828579, 2870177450012600261


def _rotl(x, r):
    return ((x << r) | (x >> (64 - r))) & M


def _round(acc, v):
    acc = (acc + v * P2) & M
    return (_rotl(acc, 31) * P1) & M


def _merge(acc, v):
    acc ^= _round(0, v)
    return (acc * P1 + P4) & M


def xxh64(data: bytes, seed=0) -> int:
    n = len(data)
    i = 0
    if n >= 32:
        v1, v2, v3, v4 = (seed + P1 + P2) & M, (seed + P2) & M, seed, (seed - P1) & M
        while i + 32 <= n:
            a, b, c, d = struct.unpack_from("<4Q", data, i)
            v1, v2, v3, v4 = _round(v1, a), _round(v2, b), _round(v3, c), _round(v4, d)
            i += 32
        h = (_rotl(v1, 1) + _rotl(v2, 7) + _rotl(v3, 12) + _rotl(v4, 18)) & M
        for v in (v1, v2, v3, v4):
            h = _merge(h, v)
    else:
        h = (seed + P5) & M
    h = (h + n) & M
    while i + 8 <= n:
        (k,) = struct.unpack_from("<Q", data, i)
        h ^= _round(0, k)
        h = (_rotl(h, 27) * P1 + P4) & M
        i += 8
    if i + 4 <= n:
        (k,) = struct.unpack_from("<I", data, i)
        h ^= (k * P1) & M
        h = (_rotl(h, 23) * P2 + P3) & M
        i += 4
    while i < n:
        h ^= (data[i] * P5) & M
        h = (_rotl(h, 11) * P1) & M
        i += 1
    h ^= h >> 33
    h = (h * P2) & M
    h ^= h >> 29
    h = (h * P3) & M
    h ^= h >> 32
    return h


def read_toc(f):
    magic, major, minor = struct.unpack("<2sBB", f.read(4))
    assert magic == b"RW", magic
    if major >= 3:
        f.read(256 + 8)
    elif major == 2:
        ecdsa_len = struct.unpack("<B", f.read(1))[0]
        f.read(83 + 8 + 4)
    else:
        f.read(4)
    (count,) = struct.unpack("<I", f.read(4))
    entries = {}
    for _ in range(count):
        if major >= 3:
            h, off, csz, sz, typ, dup, sub, chk = struct.unpack("<QIIIBBHQ", f.read(32))
        else:
            h, off, csz, sz, typ, dup, sub, chk = struct.unpack("<QIIIBBHQ", f.read(32))
        entries[h] = (off, csz, sz, typ & 0x0F)
    return entries


def read_entry(f, e):
    off, csz, sz, typ = e
    f.seek(off)
    raw = f.read(csz)
    if typ == 0:
        return raw
    if typ == 1:
        return zlib.decompress(raw, 16 + zlib.MAX_WBITS)
    if typ in (3, 4):
        out = subprocess.run(["zstd", "-d", "-c", "-q"], input=raw, capture_output=True)
        if out.returncode != 0 or len(out.stdout) != sz:
            # Multi-chunk : certains morceaux sont bruts. On tente quand même ce qui sort.
            if out.stdout:
                return out.stdout
            raise RuntimeError("zstd failed")
        return out.stdout
    raise RuntimeError(f"type {typ} non géré")


def main():
    if sys.argv[1] == "--list":
        with open(sys.argv[2], "rb") as f:
            print(len(read_toc(f)))
        return
    wad, outdir, paths = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(outdir, exist_ok=True)
    with open(wad, "rb") as f:
        toc = read_toc(f)
        for p in paths:
            h = xxh64(p.lower().encode())
            if h not in toc:
                print("MISSING", p)
                continue
            data = read_entry(f, toc[h])
            dest = os.path.join(outdir, os.path.basename(p))
            with open(dest, "wb") as o:
                o.write(data)
            print("OK", p, len(data))


if __name__ == "__main__":
    main()
