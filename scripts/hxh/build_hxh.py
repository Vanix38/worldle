#!/usr/bin/env python3
"""
Audit / reconstruction de data/hunterxhunter.json (12-2026).

Source : scripts/hxh/wiki-en-snapshot.json (infobox du wiki EN hunterxhunter.fandom.com,
récupérées via le navigateur), + scripts/hxh/overrides.json (choix manuels : nom FR, rôle,
difficulté, occupation, affiliation…). Version de référence : anime 2011, statut à la fin
de l'anime (épisode 148).

Usage : python3 scripts/hxh/build_hxh.py   (réécrit data/hunterxhunter.json + CSV de revue)
"""
import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "hunterxhunter.json"
ARCS = json.loads((ROOT / "data" / "hunterxhunter-chapitres-arcs.json").read_text())["arcs"]
WIKI = json.loads((ROOT / "scripts" / "hxh" / "wiki-en-snapshot.json").read_text())
OV = json.loads((ROOT / "scripts" / "hxh" / "overrides.json").read_text())
BASE_REF = "fb09265"  # main avant l'audit 12-2026
CSV_OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "hxh-review.csv"

ARC_ORDER = [a["label"] for a in ARCS]

# ---------------------------------------------------------------- traductions
EYES = {
    "black": "Noirs", "brown": "Marron", "hazel": "Marron", "green": "Verts", "forest green": "Verts",
    "olive green": "Verts", "greyish-green": "Verts", "chrysolite": "Verts", "yellow/green": "Verts",
    "teal": "Bleus", "blue": "Bleus", "navy blue": "Bleus", "grey": "Gris", "gray": "Gris",
    "black/grey": "Gris", "pink": "Roses", "fuchsia": "Roses", "magenta": "Roses", "red": "Rouges",
    "maroon": "Rouges", "purple": "Violets", "violet": "Violets", "indigo": "Violets", "plum": "Violets",
    "yellow": "Jaunes", "amber": "Jaunes", "gold": "Jaunes", "orange": "Orange", "white": "Blancs",
}
HAIR = {
    "black": "Noirs", "greenish black": "Noirs", "brown": "Bruns", "light brown": "Châtains",
    "dark brown": "Bruns", "reddish brown": "Auburn", "white": "Blancs", "ash white": "Blancs",
    "bald": "Chauve", "none": "Aucun", "blond": "Blonds", "blonde": "Blonds", "light blond": "Blonds",
    "strawberry blonde": "Blonds", "orange": "Roux", "peach": "Pêche", "peach-orange": "Pêche",
    "grey": "Gris", "gray": "Gris", "ash gray": "Gris", "silver": "Argentés", "purple": "Violets",
    "violet": "Violets", "dark purple": "Violets", "tyrian purple": "Violets", "lavender": "Lavande",
    "pale lavender": "Lavande", "plum": "Prune", "maroon": "Bordeaux", "red": "Rouges",
    "red/fuchsia": "Rouges", "pink": "Roses", "purplish pink": "Roses", "dark pink": "Roses",
    "fuchsia": "Roses", "magenta": "Roses", "dark blue": "Bleus", "blue": "Bleus", "cerulean": "Bleus",
    "green": "Verts", "dark green": "Verts", "sea green": "Verts", "teal": "Verts", "turquoise": "Verts",
    "yellow": "Jaunes", "blond & brown": "Blonds et bruns", "blond and brown": "Blonds et bruns",
    "black and blond": "Noirs et blonds", "orange & black": "Roux et noirs",
    "black and gray [eyebrows]": "Noirs et gris",
}
NEN = {
    "enhancement": "Renforcement", "transmutation": "Transformation", "conjuration": "Matérialisation",
    "emission": "Émission", "manipulation": "Manipulation", "specialization": "Spécialisation",
    "unknown": "Inconnu",
}
STATUS = {"alive": "Vivant", "deceased": "Mort", "unknown": "Inconnu"}
GENDER = {"male": "Homme", "female": "Femme"}


def strip_tpl(s):
    s = re.sub(r"\{\{(?:mnls|gdb|trsv)\|\|[^|}]*\|([^}]*)\}\}", r"\1", s or "")
    s = re.sub(r"\{\{jap\|([^|}]*)[^}]*\}\}", r"\1", s)
    s = re.sub(r"\{\{Tt\|[^}]*\}\}", "", s)
    s = re.sub(r"\{\{[^}]*\}\}", "", s)
    s = s.replace("|Nen#", "").replace("}}", "")
    return s.strip()


def pick_2011(raw):
    """Valeur de la version anime 2011 dans « Black (1999) / Brown (2011) »."""
    raw = strip_tpl(raw)
    if not raw:
        return ""
    parts = [p.strip() for p in raw.split(" / ") if p.strip()]
    for p in parts:
        if "2011" in p:
            return re.sub(r"\s*\(.*?\)", "", p).strip()
    rest = [p for p in parts if "1999" not in p and "OVA" not in p and "Former" not in p]
    return re.sub(r"\s*\(.*?\)", "", (rest or parts)[0]).strip()


def debut_episode(raw):
    """Premier épisode 2011 où le perso est vu (pas une simple mention)."""
    raw = strip_tpl(raw)
    best = None
    for seg in re.split(r"\s*/\s*|-{3,}|(?=Episode)", raw):
        m = re.search(r"Episode (\d+)(?:\s*\((\d{4})\))?\s*(\(([^)]*)\))?", seg)
        if not m:
            continue
        year, note = m.group(2), (m.group(4) or "")
        if year and year != "2011":
            continue
        if re.search(r"mention", note, re.I):
            continue
        ep = int(m.group(1))
        best = ep if best is None else min(best, ep)
    return best


def arc_for_episode(ep):
    for a in ARCS:
        if a["episodeFrom"] <= ep <= a["episodeTo"]:
            return a["label"]
    return "Inconnu"


def nen_types(raw):
    raw = strip_tpl(raw).lower()
    if not raw:
        return None
    out = [NEN[k] for k in ["conjuration", "enhancement", "transmutation", "emission", "manipulation",
                             "specialization"] if k in raw]
    if "kurapika" in raw:
        pass
    return out or ["Inconnu"]


def abilities(raw):
    raw = strip_tpl(raw)
    if not raw:
        return []
    names = []
    for part in re.split(r"\s*/\s*|\s+:\s+", raw):
        part = re.sub(r"\s*\((?:Stolen|Borrowed|Formerly|Since lost)[^)]*\)", "", part)
        part = re.sub(r"^\*\s*", "", part).strip(" :*")
        if not part or part.lower() in {"unknown", "none"} or len(part) > 40:
            continue
        if part not in names:
            names.append(part)
    return names


def clean_alias(a):
    a = a.strip()
    if not a or a.count("(") != a.count(")") or re.search(r"[぀-ヿ一-鿿]", a):
        return None
    if a.startswith("Chapitre") or len(a) < 3:
        return None
    return a


# ---------------------------------------------------------------- construction
def build():
    # Valeurs « avant » = version du dernier commit (pas le fichier déjà réécrit).
    import subprocess
    base = subprocess.check_output(["git", "show", f"{BASE_REF}:data/hunterxhunter.json"], cwd=ROOT)
    prev = {c["id"]: c for c in json.loads(base)["characters"]}
    chars, review = [], []
    for row in OV["roster"]:
        cid, name, en = row["id"], row["name"], row.get("en")
        wk = WIKI.get(en, {}) if en else {}
        man = row.get("data", {})  # valeurs manuelles quand pas de page EN
        old = prev.get(cid, {})

        gender = row.get("gender") or GENDER.get(strip_tpl(wk.get("gender", "")).lower()) or man.get("gender") or old.get("gender")
        gender = {"Masculin": "Homme", "Féminin": "Femme"}.get(gender, gender)

        st_raw = strip_tpl(wk.get("status", "")).lower()
        status = row.get("status") or STATUS.get(st_raw.split(",")[0].split(" (")[0].strip()) or man.get("status") or "Inconnu"

        ep = row.get("episode") or debut_episode(wk.get("anime debut", "")) or man.get("episode")
        arc = row.get("arc") or arc_for_episode(ep)

        eyes_en = pick_2011(wk.get("eyes", "")).lower()
        eyes = row.get("eyes") or EYES.get(eyes_en) or man.get("eyes") or "Inconnu"
        hair_en = pick_2011(wk.get("hair", "")).lower()
        hair = row.get("hair") or HAIR.get(hair_en) or man.get("hair") or "Inconnu"

        if "type" in row:
            nen = row["type"]
        elif "type" in wk:
            nen = nen_types(wk["type"])
        else:
            nen = man.get("type", ["Aucun"])
        if isinstance(nen, str):
            nen = [nen]

        abil = row.get("abilities")
        if abil is None:
            abil = abilities(wk.get("abilities", ""))[:3]
        if not abil:
            abil = ["Aucune"] if nen == ["Aucun"] else ["Inconnue"]

        aliases = []
        for a in (old.get("aliases") or []) + [en or "", strip_tpl(wk.get("rōmaji", ""))] + row.get("aliases", []):
            a = clean_alias(a or "")
            if a and a.lower() != name.lower() and a not in aliases and a not in row.get("dropAliases", []):
                aliases.append(a)

        c = {"id": cid, "name": name}
        if aliases:
            c["aliases"] = aliases
        c["gender"] = gender
        c["status"] = status
        if row.get("death"):
            c["statusTimeline"] = [{"value": "Vivant"}, {"value": status, "from": row["death"]}]
        c["arc"] = arc
        c["firstAppearance"] = f"Épisode {ep}"
        c["role"] = row["role"]
        c["difficulty"] = row["difficulty"]
        c["type"] = nen if len(nen) > 1 else nen[0]
        c["eyes"] = eyes
        c["affiliation"] = row["affiliation"] if len(row["affiliation"]) > 1 else row["affiliation"][0]
        c["occupation"] = row["occupation"]
        c["hint1"] = hair
        c["hint2"] = abil if len(abil) > 1 else abil[0]
        chars.append(c)

        def fmt(v):
            return ", ".join(v) if isinstance(v, list) else ("" if v is None else str(v))

        review.append({
            "id": cid, "nom": name, "page wiki EN": en or "(wiki FR)",
            "nouveau": "oui" if cid not in prev else "",
            "genre": gender, "genre avant": fmt(old.get("gender")),
            "statut": status + (f" (mort à partir de : {row['death']})" if row.get("death") else ""),
            "statut avant": fmt(old.get("status")),
            "1re apparition": c["firstAppearance"], "avant": fmt(old.get("firstAppearance")),
            "arc": arc, "arc avant": fmt(old.get("arc")),
            "rôle": row["role"], "rôle avant": fmt(old.get("role")),
            "difficulté": row["difficulty"], "difficulté avant": fmt(old.get("difficulty")),
            "type Nen": fmt(nen), "type avant": fmt(old.get("type")),
            "yeux": eyes, "yeux avant": fmt(old.get("eyes")),
            "affiliation": fmt(row["affiliation"]), "affiliation avant": fmt(old.get("affiliation")),
            "occupation": row["occupation"], "occupation avant": fmt(old.get("occupation")),
            "cheveux (indice 1)": hair, "cheveux avant": fmt(old.get("hint1")),
            "capacité Nen (indice 2)": fmt(abil), "capacité avant": fmt(old.get("hint2")),
            "alias": fmt(aliases),
            "doute": row.get("doubt", ""),
        })
    removed = [{"id": k, "nom": v["name"]} for k, v in prev.items() if k not in {c["id"] for c in chars}]
    return chars, review, removed


def main():
    chars, review, removed = build()
    data = json.loads(DATA.read_text())
    data["fieldMapping"] = OV["fieldMapping"]
    data.pop("wikiInfoboxKeys", None)
    data.pop("fieldPrevalence", None)
    data["characters"] = sorted(chars, key=lambda c: c["name"].lower())
    DATA.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    with CSV_OUT.open("w", newline="", encoding="utf-8-sig") as f:
        wr = csv.DictWriter(f, fieldnames=list(review[0].keys()), delimiter=";")
        wr.writeheader()
        wr.writerows(review)
    print(f"{len(chars)} persos, retirés : {removed}")


if __name__ == "__main__":
    main()
