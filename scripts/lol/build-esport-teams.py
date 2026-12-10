"""Builds the « Équipes esport » section of the LoL Icônes pack.

Usage: python3 scripts/lol/build-esport-teams.py <raw dir> <masked dir>
  raw dir    : Leaguepedia « <Team>logo square.png » files (600 px, webp), named <source>.webp
  masked dir : output of mask-esport-logos.py (<source>.png, text removed / letters hidden)
Masked teams get <id>.webp (quiz) + <id>-full.webp (original, shown once found).
"""
import csv, json, sys, os
from PIL import Image

RAW, MASKED = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LOGOS = os.path.join(ROOT, "public/logo-quiz/league-of-legends/logos")
PACK = os.path.join(ROOT, "data/logo-quiz/league-of-legends.json")
SIZE = 400


def export(im, path, box=None):
    im = im.convert("RGBA")
    if box:
        im = im.crop(box)
    bbox = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    im = im.crop(bbox)
    side = max(im.size)
    pad = int(side * 0.04)
    canvas = Image.new("RGBA", (side + 2 * pad, side + 2 * pad), (0, 0, 0, 0))
    canvas.paste(im, ((canvas.width - im.width) // 2, (canvas.height - im.height) // 2), im)
    canvas = canvas.resize((SIZE, SIZE), Image.LANCZOS)
    canvas.save(path, "WEBP", quality=90, method=4)


logos = []
with open(os.path.join(ROOT, "scripts/lol/esport-teams.tsv"), encoding="utf-8") as f:
    for row in csv.DictReader(f, delimiter="\t"):
        lid = "equipe-" + row["id"]
        raw = Image.open(os.path.join(RAW, row["source"] + ".webp"))
        if row["masked"] == "1":
            export(Image.open(os.path.join(MASKED, row["source"] + ".png")), os.path.join(LOGOS, lid + ".webp"))
            export(raw, os.path.join(LOGOS, lid + "-full.webp"))
        else:
            export(raw, os.path.join(LOGOS, lid + ".webp"))
        item = {"id": lid, "name": row["name"]}
        if row["aliases"]:
            item["aliases"] = row["aliases"].split("|")
        item["difficulty"] = row["difficulty"]
        logos.append(item)

text = open(PACK, encoding="utf-8").read()
start = text.find('    {\n      "id": "equipes-esport"')
if start != -1:  # rebuild: drop the previous section
    text = text[: text.rfind("},", 0, start) + 1] + "\n  ]\n}\n"
lines = ",\n".join("        " + json.dumps(l, ensure_ascii=False).replace("{", "{ ", 1)[:-1] + " }" for l in logos)
section = ',\n    {\n      "id": "equipes-esport",\n      "name": "Équipes esport",\n      "logos": [\n' + lines + "\n      ]\n    }"
end = text.rstrip().rfind("]")
body = text[:end].rstrip()
text = body + section + "\n  ]\n}\n"
text = text.replace('"description": "Régions, champions, objets et anciens objets"', '"description": "Régions, champions, objets, anciens objets et équipes esport"')
json.loads(text)
open(PACK, "w", encoding="utf-8").write(text)
print(len(logos), "équipes")
