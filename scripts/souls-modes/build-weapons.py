#!/usr/bin/env python3
"""
Mode « Armes » pour Demon's Souls, Dark Souls I/II/III, Bloodborne et Sekiro.

  python3 scripts/souls-modes/build-weapons.py --raw <dossier> [--csv-dir project-files/souls-modes]

<dossier> contient un sous-dossier par jeu (des, ds1, ds2, ds3, bb, sk) avec une icône
par arme, nommée d'après la page du wiki (ex. « Bastard_Sword_Dark_Souls_II_.png »).
Archive des icônes brutes : project-files/souls-modes/armes-icones-brutes.tar.gz.

Sources des icônes :
- Dark Souls I : wiki Fandom darksouls, fichiers « Wpn_* / Cata_* / Tali_* » (icônes du jeu).
- Dark Souls II / III : wiki Fandom darksouls, image principale de chaque page d'arme.
- Sekiro : wiki Fandom sekiro, icônes 256 px (Kusabimaru, Lame mortelle + outils prosthétiques).
- Bloodborne / Demon's Souls : wiki Fextralife (lu depuis le navigateur du PC de Vanix,
  le cloud n'y a pas accès). Les icônes Bloodborne sont sur fond sombre : on garde la
  tuile et on efface le filigrane en bas à droite.
Boucliers, torches et jumelles exclus.
Noms VF : armes-vf.tsv (anglais -> français). Aucune liste VF officielle n'a été trouvée ;
les noms communs sont des traductions maison, à vérifier. Le nom anglais reste accepté (alias).
"""
import argparse, glob, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "scripts", "boss-modes"))
from build import save_icon, slug, write_csv, write_json  # noqa: E402

GAMES = {
    "des": ("demons-souls", "Wiki Fextralife Demon's Souls (icônes d'armes)"),
    "ds1": ("dark-souls", "Wiki Fandom Dark Souls (icônes d'armes du jeu)"),
    "ds2": ("dark-souls-2", "Wiki Fandom Dark Souls II (pages d'armes)"),
    "ds3": ("dark-souls-3", "Wiki Fandom Dark Souls III (pages d'armes)"),
    "bb": ("bloodborne", "Wiki Fextralife Bloodborne (icônes d'armes)"),
    "sk": ("sekiro", "Wiki Fandom Sekiro (outils prosthétiques et sabres)"),
}

# pages de catégorie du wiki DS3 et objets qui ne sont pas des armes
EXCLUDE = {
    "ds2": {"Binoculars", "Torch"},
    "ds3": {"Axes", "Bows", "Claws", "Crossbows", "Curved Greatswords", "Curved Swords", "Daggers",
            "Great Hammers", "Greataxes", "Greatbows", "Greatswords", "Halberds", "Hammers", "Katanas",
            "Paired Weapons", "Pikes", "Pyromancy Flames", "Reapers", "Sacred Chimes", "Spears", "Staves",
            "Straight Swords", "Talismans", "Thrusting Swords", "Torch", "Torches", "Ultra Greatswords",
            "Whips", "Follower Torch"},
}

EN_FIX = {
    "Beatrices Catalyst": "Beatrice's Catalyst", "Demons Catalyst": "Demon's Catalyst",
    "Goughs Greatbow": "Gough's Greatbow", "Logans Catalyst": "Logan's Catalyst",
    "Sorcerers Catalyst": "Sorcerer's Catalyst", "Velkas Talisman": "Velka's Talisman",
    "Queelag's Furysword": "Quelaag's Furysword", "Four Pronged Plow": "Four-Pronged Plow",
    "Man Serpent Hatchet": "Man-Serpent Hatchet", "Man grub's Staff": "Man-grub's Staff",
    "Saint tree Bellvine": "Saint-tree Bellvine", "Twin headed Greatbow": "Twin-headed Greatbow",
    "Spring load Axe": "Spring-load Axe", "Spring load Firecracker": "Spring-load Firecracker",
    "Spring load Flame Vent": "Spring-load Flame Vent",
    "Loaded Spear Cleave Type": "Loaded Spear: Cleave Type",
    "Loaded Spear Thrust Type": "Loaded Spear: Thrust Type",
    "Loaded Umbrella Magnet": "Loaded Umbrella: Magnet",
    "Logarius Wheel": "Logarius' Wheel", "Twin Princes Greatsword": "Twin Princes' Greatsword",
}


def english(stem):
    s = stem
    for suf in ("_Dark_Souls_III_", "_Dark_Souls_II_", "_weapon_"):
        s = s.replace(suf, "")
    s = s.replace("_s_", "'s_")
    if s.endswith("_s"):
        s = s[:-2] + "'s"
    s = s.replace("_", " ").strip()
    return EN_FIX.get(s, s)


def clean_tile(src):
    """Icône Fextralife sur fond sombre : coupe le liseré et efface le filigrane."""
    im = Image.open(src).convert("RGB")
    w, h = im.size
    im = im.crop((6, 6, w - 6, h - 6))
    w, h = im.size
    px = im.load()
    x0, y0, y1 = int(w * 0.40), int(h * 0.84), h
    for y in range(y0, y1):
        for x in range(x0, w):
            r, g, b = px[x, y]
            mx, mn = max(r, g, b), min(r, g, b)
            if 36 <= mx <= 140 and mx - mn < 22:
                r2, g2, b2 = px[x, y - (y1 - y0)]
                px[x, y] = (r2, g2, b2) if max(r2, g2, b2) < 60 else (28, 30, 30)
    return im.convert("RGBA")


def load_vf():
    vf = {}
    for line in open(os.path.join(HERE, "armes-vf.tsv"), encoding="utf-8"):
        if line.startswith("#") or not line.strip():
            continue
        en, fr = line.rstrip("\n").split("\t")
        vf[en] = fr
    return vf


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--csv-dir")
    a = ap.parse_args()
    vf = load_vf()
    missing = []
    for key, (universe, source) in GAMES.items():
        files = sorted(glob.glob(os.path.join(a.raw, key, "*")))
        items, rows, ids = [], [], set()
        out_dir = os.path.join(ROOT, "public/universes", universe, "weapons")
        for f in files:
            stem = os.path.splitext(os.path.basename(f))[0]
            en = english(stem)
            if key == "ds3" and en == "Long Sword":
                en = "Longsword"
            if en in EXCLUDE.get(key, ()):
                continue
            fr = vf.get(en)
            if not fr:
                missing.append(f"{key}: {en}")
                continue
            wid = slug(fr)
            if wid in ids:
                sys.exit(f"id en double dans {universe} : {wid} ({en})")
            ids.add(wid)
            dst = os.path.join(out_dir, wid + ".webp")
            if Image.open(f).mode in ("RGB", "P", "L"):
                tmp = f"/tmp/souls-weapon-{wid}.png"
                clean_tile(f).save(tmp)
                save_icon(tmp, dst)
                os.remove(tmp)
            else:
                save_icon(f, dst)
            item = {"id": wid, "name": fr}
            if en.lower() != fr.lower():
                item["aliases"] = [en]
            items.append(item)
            rows.append([fr, en, wid])
        items.sort(key=lambda i: slug(i["name"]))
        rows.sort(key=lambda r: slug(r[0]))
        write_json(os.path.join(ROOT, "data/weapons", universe + ".json"), {
            "source": source + " + noms VF (traduction maison à vérifier)", "items": items})
        if a.csv_dir:
            write_csv(os.path.join(a.csv_dir, f"armes-{universe}.csv"), ["Nom VF", "Nom anglais", "id"], rows)
        print(f"{universe}: {len(items)} armes")
    if missing:
        sys.exit("Noms VF manquants :\n" + "\n".join(missing))


if __name__ == "__main__":
    main()
