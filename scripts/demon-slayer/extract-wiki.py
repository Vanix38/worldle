# Extrait âge, taille, 1er épisode et image de chaque perso depuis pages.json
# (zip de telecharger-demon-slayer.html) → wiki.csv + images.json.
# Usage : python3 extract-wiki.py <pages.json> <dossier images du zip>
import json, re, sys, os
DIR = os.path.dirname(os.path.abspath(__file__))
pages_path, img_dir = sys.argv[1], sys.argv[2]
d = json.load(open(pages_path))
P = d["pages"]
have = set(os.listdir(img_dir))
safe = lambda f: re.sub(r"[^A-Za-z0-9._()-]+", "_", f)

def field(w, k):
    m = re.search(r"\n\|\s*" + re.escape(k) + r"\s*=(.*?)(?=\n\||\n\}\})", w, re.S)
    return m.group(1).strip() if m else ""

# Âges retouchés à la main (âge pendant l'anime) ; les démons ont « ? » (âge humain ou chronologique sans intérêt)
AGE = {"tanjiro-kamado": "15", "nezuko-kamado": "14", "giyu-tomioka": "21", "kanae-kocho": "17", "sabito": "13", "kiriya-ubuyashiki": "8",
       "kanata-ubuyashiki": "8", "kuina-ubuyashiki": "8", "sayo": "14", "kotoha-hashibira": "17"}
NO_AGE = {"aoi-kanzaki", "sakonji-urokodaki", "jigoro-kuwajima", "yoriichi-tsugikuni", "kaburamaru"}
# Persos vus d'abord dans le film Train de l'infini (≈ épisode 30, le rêve du Pilier de la Flamme)
MOVIE_MUGEN = 30
SEASONS = [("Saison 1", 1, 26), ("Train de l'infini", 27, 33), ("Quartier des plaisirs", 34, 44),
           ("Village des forgerons", 45, 55), ("Entraînement des Piliers", 56, 63)]
def ep_label(n):
    for name, a, b in SEASONS:
        if a <= n <= b:
            return f"{name}, ép. {n - a + 1}"
    raise ValueError(n)

rows, images, missing = [], {}, []
for line in open(os.path.join(DIR, "roster.txt"), encoding="utf8"):
    if line.startswith("#") or not line.strip():
        continue
    f = line.rstrip("\n").split("|")
    cid, title, species = f[0], f[2], f[5]
    w = P[title]["wikitext"]
    debut = field(w, "anime_debut")
    m = re.search(r"Episode (\d+)", debut)
    if m and not ("Mugen Train" in debut and int(m.group(1)) > 33):
        first = ep_label(int(m.group(1)))
    elif "Mugen Train" in debut:
        first = ep_label(MOVIE_MUGEN)
    elif "Infinity Castle" in debut:
        first = "Film Château infini, partie 1"
    else:
        raise SystemExit(f"Pas d'épisode pour {cid} : {debut!r}")
    age = field(w, "age")
    if cid in AGE:
        age = AGE[cid]
    elif species != "Humain" or cid in NO_AGE:
        age = "?"
    else:
        m = re.match(r"\s*(\d+)\s*(?:\{\{ref[^}]*\}\})*\s*$", age, re.I)
        age = m.group(1) if m else "?"
    m = re.match(r"\s*(\d+)(?:\.\d+)?\s*cm", field(w, "height"))
    size = m.group(1) if m else "?"
    rows.append(f"{cid};{age};{size};{first}")
    # image : anime en priorité (1re de la galerie), sinon manga
    gal = d["images"].get(title, [])
    pick = next((safe(g) for g in gal if safe(g) in have), None)
    if pick:
        images[cid] = {"file": pick, "anime": pick == safe(gal[0])}
    else:
        missing.append(cid)

# Images récupérées à part (telecharger-demon-slayer-2.html : échecs du 1er zip)
images["kyojuro-rengoku"] = {"file": "Kyojuro anime right face.png (2e zip)", "anime": True}
images["kotoha-hashibira"] = {"file": "Kotoha.png (2e zip)", "anime": False}
missing = [m for m in missing if m not in images]
open(os.path.join(DIR, "wiki.csv"), "w", encoding="utf8").write("id;age;taille;episode\n" + "\n".join(rows) + "\n")
json.dump(images, open(os.path.join(DIR, "images.json"), "w"), ensure_ascii=False, indent=1)
print(len(rows), "persos ;", len(images), "images ;", "sans image :", missing)
print("image manga (anime en échec) :", [k for k, v in images.items() if not v["anime"]])
