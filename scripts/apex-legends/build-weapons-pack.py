"""Pack Icônes « Apex Legends » (armes) : scripts/apex-legends/weapons.tsv -> data/logo-quiz/apex-legends.json
et, avec le zip de la page telecharger-armes-apex.html dézippé : public/logo-quiz/apex-legends/logos/<id>.webp
(glyphes du wiki en gris acier foncé (fond des cartes blanc), 512 px de large max).
Usage : python3 -I build-weapons-pack.py [dossier dézippé]"""
import csv, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SECTIONS = [("fusils-assaut", "Fusils d'assaut"), ("mitraillettes", "Mitraillettes"), ("mitrailleuses", "Mitrailleuses"),
            ("longue-portee", "Longue portée"), ("precision", "Fusils de précision"), ("fusils-a-pompe", "Fusils à pompe"),
            ("pistolets", "Pistolets"), ("autres", "Arme de légende")]
rows = list(csv.DictReader(open(os.path.join(ROOT, "scripts/apex-legends/weapons.tsv"), encoding="utf-8"), delimiter="\t"))
pack = {"id": "apex-legends", "name": "Apex Legends", "description": "Armes : devine l'arme d'après son icône",
        "kind": "universe", "relatedUniverseId": "apex-legends", "decoyLetterCount": 8, "sections": []}
for sid, sname in SECTIONS:
    logos = []
    for r in rows:
        if r["section"] != sid: continue
        e = {"id": r["id"], "name": r["name"]}
        if r["aliases"]: e["aliases"] = r["aliases"].split("|")
        e["difficulty"] = r["difficulty"]
        logos.append(e)
    pack["sections"].append({"id": sid, "name": sname, "logos": logos})
with open(os.path.join(ROOT, "data/logo-quiz/apex-legends.json"), "w", encoding="utf-8") as f:
    json.dump(pack, f, ensure_ascii=False, indent=2); f.write("\n")
print(len(rows), "armes")
if len(sys.argv) > 1:
    from PIL import Image
    src = sys.argv[1]; out = os.path.join(ROOT, "public/logo-quiz/apex-legends/logos"); os.makedirs(out, exist_ok=True)
    for r in rows:
        d = os.path.join(src, "icones", r["id"])
        files = sorted(os.listdir(d)) if os.path.isdir(d) else []
        if not files: print("manque", r["id"]); continue
        im = Image.open(os.path.join(d, files[0])).convert("RGBA")
        a = im.split()[3]; bbox = a.getbbox()
        white = Image.new("RGBA", im.size, (29, 34, 43, 255)); white.putalpha(a); white = white.crop(bbox)
        if white.width > 512: white = white.resize((512, round(white.height * 512 / white.width)), Image.LANCZOS)
        pad = 24; c = Image.new("RGBA", (white.width + 2 * pad, white.height + 2 * pad), (0, 0, 0, 0)); c.paste(white, (pad, pad))
        c.save(os.path.join(out, r["id"] + ".webp"), "WEBP", quality=90, method=6)
