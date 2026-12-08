#!/usr/bin/env python3
"""
Modes « Arène » et « Armes » pour Elden Ring et Clair Obscur.

  python3 scripts/boss-modes/build.py --er-arenes <dir> --er-api <eldenring-api clone> \
      --co <dir avec arenes/ et armes/> [--csv-dir project-files/boss-modes]

Sources :
- Arènes Elden Ring : wiki Fandom (captures « Site of Grace <boss> » prises dans l'arène
  après le combat, sinon image de la page du lieu), liste dans arenes-elden-ring-sources.json.
  Images téléchargées depuis le navigateur du PC de Vanix (le cloud n'atteint pas Fandom).
- Armes Elden Ring : github.com/deliton/eldenring-api (armes + boucliers du jeu de base,
  icônes 200 px), noms VF par le dictionnaire du jeu (scripts/elden-ring/noms-en-fr.json).
- Clair Obscur : wiki Fandom (images de lieu pour les arènes, icônes d'armes).
"""
import argparse, csv, json, os, re, sys, unicodedata
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def save_arena(src, dst):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    # recadrage 16:9 centré puis 1280x720
    tw, th = (w, round(w * 9 / 16)) if w * 9 / 16 <= h else (round(h * 16 / 9), h)
    left, top = (w - tw) // 2, (h - th) // 2
    im = im.crop((left, top, left + tw, top + th)).resize((1280, 720), Image.LANCZOS)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im.save(dst, "WEBP", quality=74, method=6)


def save_icon(src, dst, size=256):
    im = Image.open(src).convert("RGBA")
    bbox = im.getchannel("A").getbbox()
    if bbox:
        im = im.crop(bbox)
    im.thumbnail((size - 16, size - 16), Image.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(im, ((size - im.width) // 2, (size - im.height) // 2), im)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    canvas.save(dst, "WEBP", quality=88, method=6)


def characters(universe):
    return json.load(open(os.path.join(ROOT, "data", f"{universe}.json"), encoding="utf-8"))["characters"]


def find_char(chars, en):
    key = en.lower()
    for c in chars:
        if c["name"].lower() == key or any(a.lower() == key for a in c.get("aliases", [])):
            return c
    return None


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def write_csv(path, header, rows):
    if not path:
        return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(header)
        w.writerows(rows)


def er_arenas(src_dir, csv_dir):
    chars = characters("elden-ring")
    roster = {}
    for line in open(os.path.join(ROOT, "scripts/elden-ring/roster.txt"), encoding="utf-8"):
        if line.startswith("#") or ";" not in line:
            continue
        parts = line.rstrip("\n").split(";")
        roster[parts[0]] = parts[1]
    sources = json.load(open(os.path.join(os.path.dirname(__file__), "arenes-elden-ring-sources.json")))
    arenas, rows = [], []
    for en, cands in sources:
        f = os.path.join(src_dir, re.sub(r"[^A-Za-z0-9 ,'-]", "", en) + ".webp")
        if not os.path.exists(f):
            print("ER arène sans image :", en, file=sys.stderr)
            continue
        fr = roster.get(en)
        c = next((x for x in chars if x["name"] == fr), None) if fr else None
        c = c or find_char(chars, en)
        if not c:
            print("ER boss introuvable :", en, file=sys.stderr)
            continue
        save_arena(f, os.path.join(ROOT, "public/universes/elden-ring/arenas", c["id"] + ".webp"))
        arenas.append({"characterId": c["id"], "place": c.get("place", "")})
        rows.append([c["name"], en, c.get("place", ""), cands[0], c.get("work", ""), c.get("difficulty", "")])
    arenas.sort(key=lambda a: a["characterId"])
    write_json(os.path.join(ROOT, "data/arenas/elden-ring.json"), {
        "source": "Wiki Fandom Elden Ring (captures de site de grâce dans l'arène ou image du lieu)",
        "arenas": arenas,
    })
    write_csv(csv_dir and os.path.join(csv_dir, "arenes-elden-ring.csv"),
              ["Boss", "Nom EN", "Arène (VF)", "Image wiki", "Œuvre", "Difficulté"], sorted(rows))
    print("ER arènes :", len(arenas))


CO_ARENAS = {
    # nom du fichier image (EN) : (nom du perso, lieu VF)
    "Giant Sapling": ("Arbuscule géant", "Caverne Écrasante"),
    "Goblu": ("Goblu", "Océan suspendu"),
    "Scavenger": ("Charognard", "Feuilles Ambrées"),
    "The Paintress": ("La Peintresse", "Le Monolithe"),
    "Clea": ("Clea", "Manoir Suspendu"),
    "Dualliste": ("Dualliste", "Terres oubliées"),
    "François": ("François", "Nid d'Esquie"),
    "Sirène": ("Sirène", "Sirène"),
    "Golgra": ("Golgra", "Village des Gestrals"),
    "Grosse Tête": ("Grosse Tête", "Grotte côtière"),
    "Reacher": ("L'Aspirante", "L'Aspirante"),
    "Lampmaster": ("Maître des lampes", "Falaises de Rochevague"),
    "Visages": ("Visages", "Visages"),
    "Renoir": ("Renoir", "Vieille Lumière"),
    "Évêque": ("Évêque", "Vallons fleuris"),
    "Ultimate Sakapatate": ("Sakapatate ultime", "Sanctuaire ancien"),
    "Simon": ("Simon", "Esquisses de Renoir"),
    "Blanche": ("Blanche", "La Fontaine"),
}

CO_OWNERS = {
    "Gustave-Verso weapons": "Gustave / Verso",
    "Lune weapons": "Lune",
    "Maelle weapons": "Maelle",
    "Sciel weapons": "Sciel",
    "Monoco weapons": "Monoco",
}
CO_WEAPON_FR = {"Barrier Breaker": "Brise-barrière", "Baguette (weapon)": "Baguette"}


def co(src_dir, csv_dir):
    chars = characters("clair-obscur")
    arenas, rows = [], []
    for en, (name, place) in CO_ARENAS.items():
        f = os.path.join(src_dir, "arenes", en + ".webp")
        c = next((x for x in chars if x["name"] == name), None)
        if not c or not os.path.exists(f):
            print("CO arène ignorée :", en, file=sys.stderr)
            continue
        save_arena(f, os.path.join(ROOT, "public/universes/clair-obscur/arenas", c["id"] + ".webp"))
        arenas.append({"characterId": c["id"], "place": place})
        rows.append([c["name"], en, place])
    arenas.sort(key=lambda a: a["characterId"])
    write_json(os.path.join(ROOT, "data/arenas/clair-obscur.json"), {
        "source": "Wiki Fandom Clair Obscur (image du lieu du combat)",
        "arenas": arenas,
    })
    write_csv(csv_dir and os.path.join(csv_dir, "arenes-clair-obscur.csv"),
              ["Boss", "Nom EN", "Arène (VF)"], sorted(rows))
    print("CO arènes :", len(arenas))

    items, rows = [], []
    for folder, owner in CO_OWNERS.items():
        d = os.path.join(src_dir, "armes", folder)
        for f in sorted(os.listdir(d)):
            en = f[:-5]
            if en.startswith("Baguette (") and en != "Baguette (weapon)":
                continue  # même baguette pour tous : une seule entrée
            name = CO_WEAPON_FR.get(en, en)
            wid = slug(name)
            save_icon(os.path.join(d, f), os.path.join(ROOT, "public/universes/clair-obscur/weapons", wid + ".webp"))
            entry = {"id": wid, "name": name}
            if name != en and not en.startswith("Baguette"):
                entry["aliases"] = [en]
            items.append(entry)
            rows.append([name, owner if name != "Baguette" else "Tous", en])
    items.sort(key=lambda i: slug(i["name"]))
    write_json(os.path.join(ROOT, "data/weapons/clair-obscur.json"), {
        "source": "Wiki Fandom Clair Obscur (icônes d'armes)",
        "items": items,
    })
    write_csv(csv_dir and os.path.join(csv_dir, "armes-clair-obscur.csv"), ["Arme", "Personnage", "Nom wiki"], sorted(rows))
    print("CO armes :", len(items))


ER_CATEGORY_FR = {
    "Dagger": "Dague", "Straight Sword": "Épée droite", "Greatsword": "Grande épée", "Colossal Sword": "Épée colossale",
    "Thrusting Sword": "Épée d'estoc", "Heavy Thrusting Sword": "Épée d'estoc lourde", "Curved Sword": "Épée courbe",
    "Curved Greatsword": "Grande épée courbe", "Katana": "Katana", "Twinblade": "Lame double", "Axe": "Hache",
    "Greataxe": "Grande hache", "Hammer": "Marteau", "Flail": "Fléau", "Warhammer": "Grand marteau",
    "Colossal Weapon": "Arme colossale", "Spear": "Lance", "Great Spear": "Grande lance", "Halberd": "Hallebarde",
    "Reaper": "Faux", "Whip": "Fouet", "Fist": "Arme de poing", "Claw": "Griffe", "Light Bow": "Arc léger",
    "Bow": "Arc", "Greatbow": "Grand arc", "Crossbow": "Arbalète", "Ballista": "Baliste",
    "Glintstone Staff": "Bâton", "Sacred Seal": "Sceau sacré", "Torch": "Torche", "Small Shield": "Petit bouclier",
    "Small Shields": "Petit bouclier", "Medium Shield": "Bouclier moyen", "Greatshield": "Grand bouclier",
}


def er_weapons(api_dir, csv_dir):
    import hashlib
    from collections import Counter
    fr = json.load(open(os.path.join(ROOT, "scripts/elden-ring/noms-en-fr.json"), encoding="utf-8"))
    names = fr.get("WeaponName.fmg") or {}
    if not names:  # dictionnaire à plat
        names = fr
    low = {k.lower().replace("’", "'"): v for k, v in names.items()}
    entries = []
    for kind in ("weapons", "shields"):
        for w in json.load(open(os.path.join(api_dir, "api/public/data", kind + ".json"), encoding="utf-8")):
            f = os.path.join(api_dir, "resources/images", kind, w["id"] + ".png")
            if os.path.exists(f):
                entries.append((w, f))
    digest = Counter(hashlib.md5(open(f, "rb").read()).hexdigest() for _, f in entries)
    items, rows, seen = [], [], set()
    for w, f in entries:
        en = w["name"].strip()
        name = low.get(en.lower())
        if not name:
            print("ER arme sans nom VF :", en, file=sys.stderr)
            continue
        if digest[hashlib.md5(open(f, "rb").read()).hexdigest()] > 1 or slug(name) in seen:
            continue  # image générique ou doublon
        seen.add(slug(name))
        wid = slug(name)
        save_icon(f, os.path.join(ROOT, "public/universes/elden-ring/weapons", wid + ".webp"))
        items.append({"id": wid, "name": name, "aliases": [en]})
        rows.append([name, en, ER_CATEGORY_FR.get(w.get("category") or "", w.get("category") or "")])
    items.sort(key=lambda i: slug(i["name"]))
    write_json(os.path.join(ROOT, "data/weapons/elden-ring.json"), {
        "source": "deliton/eldenring-api (jeu de base) + noms VF du jeu",
        "items": items,
    })
    write_csv(csv_dir and os.path.join(csv_dir, "armes-elden-ring.csv"), ["Arme", "Nom EN", "Catégorie"], sorted(rows))
    print("ER armes :", len(items))


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--er-arenes")
    ap.add_argument("--er-api")
    ap.add_argument("--co")
    ap.add_argument("--csv-dir")
    a = ap.parse_args()
    if a.er_arenes:
        er_arenas(a.er_arenes, a.csv_dir)
    if a.er_api:
        er_weapons(a.er_api, a.csv_dir)
    if a.co:
        co(a.co, a.csv_dir)
