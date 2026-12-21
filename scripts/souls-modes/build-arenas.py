#!/usr/bin/env python3
"""
Mode « Arène » pour Demon's Souls, Dark Souls I/II/III, Bloodborne et Sekiro.

  python3 scripts/souls-modes/build-arenas.py [--csv-dir project-files/souls-modes]

Source : arenes-sources.json (« <univers>|<id perso> » -> [page wiki, fichier, URL]).
Images choisies à la main sur les wikis Fandom (darksouls, demonssouls, bloodborne,
sekiro-shadows-die-twice) : capture de l'arène du boss, vide quand le wiki en a une
(lanternes de Bloodborne), sinon la plus large possible. static.wikia.nocookie.net est
joignable depuis le cloud, donc le script télécharge lui-même les images.
Lieu affiché avec la réponse = champ « place » du personnage.
"""
import argparse, io, json, os, sys, urllib.request
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "scripts", "boss-modes"))
from build import save_arena, write_csv, write_json  # noqa: E402

SOURCES = {
    "demons-souls": "Wiki Fandom Demon's Souls (captures de combat de boss)",
    "dark-souls": "Wiki Fandom Dark Souls (captures de combat de boss)",
    "dark-souls-2": "Wiki Fandom Dark Souls (captures de combat de boss)",
    "dark-souls-3": "Wiki Fandom Dark Souls (captures de combat de boss)",
    "bloodborne": "Wiki Fandom Bloodborne (lanternes de boss = arène vide, sinon capture de combat)",
    "sekiro": "Wiki Fandom Sekiro (captures de combat de boss)",
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv-dir")
    ap.add_argument("--cache", default="/tmp/souls-arenas-cache")
    a = ap.parse_args()
    src = json.load(open(os.path.join(HERE, "arenes-sources.json"), encoding="utf-8"))
    os.makedirs(a.cache, exist_ok=True)
    by_game = {}
    for key, (page, fname, url) in src.items():
        game, cid = key.split("|")
        by_game.setdefault(game, []).append((cid, page, fname, url))
    for game, entries in sorted(by_game.items()):
        chars = {c["id"]: c for c in json.load(open(os.path.join(ROOT, "data", f"{game}.json"), encoding="utf-8"))["characters"]}
        arenas, rows = [], []
        for cid, page, fname, url in sorted(entries):
            c = chars.get(cid)
            if not c:
                print("perso introuvable :", game, cid, file=sys.stderr)
                continue
            cache = os.path.join(a.cache, game + "--" + cid)
            if not os.path.exists(cache):
                req = urllib.request.Request(url, headers={"User-Agent": "worldle-build"})
                open(cache, "wb").write(urllib.request.urlopen(req, timeout=60).read())
            save_arena(cache, os.path.join(ROOT, "public/universes", game, "arenas", cid + ".webp"))
            arenas.append({"characterId": cid, "place": c.get("place", "")})
            rows.append([c["name"], page, c.get("place", ""), fname, c.get("difficulty", "")])
        write_json(os.path.join(ROOT, "data/arenas", f"{game}.json"), {"source": SOURCES[game], "arenas": arenas})
        write_csv(a.csv_dir and os.path.join(a.csv_dir, f"arenes-{game}.csv"),
                  ["Boss", "Page wiki", "Arène (VF)", "Image wiki", "Difficulté"], sorted(rows))
        print(game, len(arenas))


if __name__ == "__main__":
    main()
