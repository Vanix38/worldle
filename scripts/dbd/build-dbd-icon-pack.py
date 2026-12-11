#!/usr/bin/env python3
"""Pack Icônes « Dead by Daylight » : talents généraux + offrandes.

Sources :
- scripts/dbd/general-perks.tsv : talents généraux (icônes du dépôt KablHamm/dbd-perk-reels,
  icons/<survivor|killer>/<slug EN>.png, comme le mode Perk).
- scripts/dbd/offerings.tsv : offrandes (icônes officielles extraites du jeu, dépôt
  Baptiste-Sys32/DBD-Entity-Wiki-Website, the-entity-wiki/web/dbd_images/offerings/<icône>.png ;
  « Bracelet VIP » vient de N7Maxxi/dbd-assets, recoloré en blanc).
- Noms FR : wiki DBD FR (Compétences Générales, Module:Datatable/Loadout). « * » dans le TSV =
  traduction maison (aucun nom FR officiel trouvé) ; l'étoile est retirée du nom.

Les icônes du jeu sont blanches sur fond transparent : on les pose sur un fond façon jeu
(losange violet pour les talents, hexagone couleur de rareté pour les offrandes) car le
quiz les affiche sur une carte blanche.

Usage : python3 scripts/dbd/build-dbd-icon-pack.py <dbd-perk-reels> <offerings-dir> <vip-wristband.png>
Écrit public/logo-quiz/dead-by-daylight/logos/*.webp et data/logo-quiz/dead-by-daylight.json.
"""
import json
import os
import re
import sys
import unicodedata

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PACK = "dead-by-daylight"
SIZE = 384
SS = 2  # supersampling for smooth edges

RARITY_COLORS = {
    # (haut, bas) dégradé, couleurs des raretés DBD
    "common": ("#8a6440", "#3b2614"),
    "uncommon": ("#c9a227", "#5a4708"),
    "rare": ("#3f9a45", "#143d18"),
    "veryrare": ("#8a4fd0", "#2e1257"),
    "visceral": ("#d8336d", "#5a0a26"),
    "event": ("#e8862a", "#6b2f05"),
}


def slug(s):
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s)).strip("-")


def read_tsv(path):
    rows = []
    header = None
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line or line.startswith("#"):
                continue
            cells = line.split("\t")
            if header is None:
                header = cells
                continue
            rows.append(dict(zip(header, cells)))
    return rows


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def gradient(size, top, bottom):
    t, b = hex_rgb(top), hex_rgb(bottom)
    g = Image.new("RGBA", (size, size))
    px = g.load()
    for y in range(size):
        k = y / (size - 1)
        c = tuple(round(t[i] * (1 - k) + b[i] * k) for i in range(3)) + (255,)
        for x in range(size):
            px[x, y] = c
    return g


def shape_background(points, top, bottom, border):
    big = SIZE * SS
    mask = Image.new("L", (big, big), 0)
    pts = [(x * big, y * big) for x, y in points]
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    bg = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    bg.paste(gradient(big, top, bottom), (0, 0), mask)
    d = ImageDraw.Draw(bg)
    d.line(pts + [pts[0]], fill=border, width=6 * SS, joint="curve")
    # liseré intérieur discret
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    inner = [(cx + (x - cx) * 0.9, cy + (y - cy) * 0.9) for x, y in pts]
    d.line(inner + [inner[0]], fill=(255, 255, 255, 40), width=2 * SS, joint="curve")
    return bg.resize((SIZE, SIZE), Image.LANCZOS)


def compose(bg, icon, scale):
    icon = icon.convert("RGBA")
    box = round(SIZE * scale)
    icon.thumbnail((box, box), Image.LANCZOS)
    if icon.width < box and icon.height < box:
        r = box / max(icon.size)
        icon = icon.resize((round(icon.width * r), round(icon.height * r)), Image.LANCZOS)
    out = bg.copy()
    # ombre portée
    shadow = Image.new("RGBA", icon.size, (0, 0, 0, 0))
    shadow.putalpha(icon.getchannel("A").point(lambda a: a * 0.6))
    shadow = shadow.filter(ImageFilter.GaussianBlur(6))
    x, y = (SIZE - icon.width) // 2, (SIZE - icon.height) // 2
    out.alpha_composite(shadow, (x, y + 6))
    out.alpha_composite(icon, (x, y))
    return out


def whiten(path):
    """Icône colorée encadrée (style N7Maxxi) -> icône blanche sur fond transparent."""
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    gray = im.convert("L")
    # garder l'intérieur de l'hexagone (le cadre coloré est sur le bord)
    mask = Image.new("L", (w, h), 0)
    m = 0.13
    pts = [(w / 2, h * m), (w * (1 - m), h * 0.3), (w * (1 - m), h * 0.7), (w / 2, h * (1 - m)), (w * m, h * 0.7), (w * m, h * 0.3)]
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    alpha = gray.point(lambda v: 0 if v < 40 else min(255, (v - 40) * 2))
    alpha = Image.composite(alpha, Image.new("L", (w, h), 0), mask)
    out = Image.new("RGBA", (w, h), (255, 255, 255, 0))
    out.putalpha(alpha)
    return out.crop(out.getbbox())


DIAMOND = [(0.5, 0.06), (0.94, 0.5), (0.5, 0.94), (0.06, 0.5)]
HEXAGON = [(0.5, 0.04), (0.9, 0.27), (0.9, 0.73), (0.5, 0.96), (0.1, 0.73), (0.1, 0.27)]


def clean_name(fr):
    return fr.rstrip("*").strip(), fr.endswith("*")


def main():
    perk_dir, offering_dir, vip_png = sys.argv[1:4]
    out_dir = os.path.join(ROOT, "public", "logo-quiz", PACK, "logos")
    os.makedirs(out_dir, exist_ok=True)

    perk_bg = shape_background(DIAMOND, "#7c3aed", "#1e1b4b", (196, 181, 253, 160))
    sections = []

    for role, label in (("survivor", "Talents généraux des survivants"), ("killer", "Talents généraux des tueurs")):
        logos = []
        for row in read_tsv(os.path.join(ROOT, "scripts", "dbd", "general-perks.tsv")):
            if row["role"] != role:
                continue
            name, own = clean_name(row["fr"])
            src = os.path.join(perk_dir, "icons", role, slug(row["en"]) + ".png")
            pid = "talent-" + slug(row["en"])
            compose(perk_bg, Image.open(src), 0.62).save(os.path.join(out_dir, pid + ".webp"), "WEBP", quality=88)
            entry = {"id": pid, "name": name, "aliases": [row["en"]]}
            logos.append(entry)
        sections.append({"id": "talents-" + ("survivants" if role == "survivor" else "tueurs"), "name": label, "logos": logos})

    offer_sections = {}
    for row in read_tsv(os.path.join(ROOT, "scripts", "dbd", "offerings.tsv")):
        name, own = clean_name(row["fr"])
        src = vip_png if row["icon"] == "vipwristband" else os.path.join(offering_dir, row["icon"] + ".png")
        icon = whiten(src) if row["icon"] == "vipwristband" else Image.open(src)
        top, bottom = RARITY_COLORS[row["rarity"]]
        bg = shape_background(HEXAGON, top, bottom, (255, 255, 255, 120))
        oid = "offrande-" + slug(row["en"])
        compose(bg, icon, 0.64).save(os.path.join(out_dir, oid + ".webp"), "WEBP", quality=88)
        offer_sections.setdefault(row["section"], []).append({"id": oid, "name": name, "aliases": [row["en"]]})

    section_ids = {
        "Points de sang": "offrandes-points-de-sang",
        "Chance et brouillard": "offrandes-chance-brouillard",
        "Carte et tueur": "offrandes-carte",
        "Royaumes": "offrandes-royaumes",
        "Événements": "offrandes-evenements",
    }
    for sec_name, sec_id in section_ids.items():
        sections.append({"id": sec_id, "name": "Offrandes – " + sec_name, "logos": offer_sections.pop(sec_name)})
    assert not offer_sections, offer_sections

    pack = {
        "id": PACK,
        "name": "Dead by Daylight",
        "description": "Talents généraux et offrandes",
        "kind": "universe",
        "relatedUniverseId": "dead-by-daylight",
        "decoyLetterCount": 8,
        # Onglets de la page du pack (les sections restent à plat).
        "tabs": [
            {"id": "talents", "name": "Talents", "sections": [x["id"] for x in sections if x["id"].startswith("talents-")]},
            {"id": "offrandes", "name": "Offrandes", "sections": [x["id"] for x in sections if x["id"].startswith("offrandes-")]},
        ],
        "sections": sections,
    }
    path = os.path.join(ROOT, "data", "logo-quiz", PACK + ".json")
    with open(path, "w", encoding="utf-8") as f:
        f.write("{\n")
        head = {k: v for k, v in pack.items() if k != "sections"}
        for k, v in head.items():
            f.write(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},\n")
        f.write('  "sections": [\n')
        for i, s in enumerate(sections):
            f.write("    {\n")
            f.write(f'      "id": {json.dumps(s["id"])},\n      "name": {json.dumps(s["name"], ensure_ascii=False)},\n      "logos": [\n')
            f.write(",\n".join("        " + json.dumps(l, ensure_ascii=False) for l in s["logos"]))
            f.write("\n      ]\n    }" + ("," if i < len(sections) - 1 else "") + "\n")
        f.write("  ]\n}\n")
    total = sum(len(s["logos"]) for s in sections)
    print(f"{total} icônes, {len(sections)} sections -> {path}")


if __name__ == "__main__":
    main()
