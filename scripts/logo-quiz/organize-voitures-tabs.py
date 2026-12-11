#!/usr/bin/env python3
"""Range le pack Icônes « Voitures & motos » en onglets (type de véhicule) et sections
(continent de la marque + Anciennes). Idempotent : relit les logos quelle que soit
la section où ils sont, puis les reclasse selon les listes ci-dessous.

Usage : python3 scripts/logo-quiz/organize-voitures-tabs.py
"""
import json
from pathlib import Path

PATH = Path(__file__).resolve().parents[2] / "data" / "logo-quiz" / "voitures.json"

ASIE = set("""toyota honda nissan mazda subaru mitsubishi suzuki lexus infiniti hyundai kia genesis byd chery
greatwall nio xpeng ora jaecoo omoda tata mahindra proton perodua daihatsu geely dongfeng changan maruti
irankhodro haval tank zeekr liauto voyah hongqi vinfast
yamaha honda-motos royalenfield kawasaki cfmoto bajaj tvs hero
isuzu maxus hino udtrucks ashokleyland bharatbenz
yutong kinglong""".split())
AMERIQUES = set("""ford chevrolet tesla jeep dodge cadillac buick lincoln acura chrysler ram hummer lucid
generalmotors karma pontiac saturn plymouth oldsmobile delorean
harleydavidson indian victory canam zeromotorcycles
paccar kenworth peterbilt freightliner mack international
prevost greyhound shelby mopar""".split())

# (onglet id, nom, id de l'ancienne section du type de véhicule)
TABS = [
    ("voitures", "Voitures", "voitures"),
    ("motos", "Motos", "motos"),
    ("camions", "Camions et utilitaires", "camions"),
    ("bus", "Bus et cars", "bus"),
    ("preparateurs", "Préparateurs", "preparateurs"),
]
CONTINENTS = [("europe", "Europe"), ("asie", "Asie"), ("ameriques", "Amériques")]
# Les logos anciens (section « ancienne » d'origine) sont tous des voitures.
OLD_TAB = "voitures"


def continent(logo_id):
    if logo_id in ASIE:
        return "asie"
    if logo_id in AMERIQUES:
        return "ameriques"
    return "europe"


def main():
    pack = json.loads(PATH.read_text(encoding="utf-8"))
    # Retrouve le type de véhicule de chaque logo (anciennes sections ou nouvelles).
    by_type = {tab: [] for tab, _, _ in TABS}
    old = []
    for s in pack["sections"]:
        sid = s["id"]
        if sid in ("ancienne", f"{OLD_TAB}-anciennes"):
            old.extend(s["logos"])
            continue
        vtype = next(t for t, _, legacy in TABS if sid == legacy or sid.startswith(t + "-"))
        by_type[vtype].extend(s["logos"])

    sections, tabs = [], []
    for tab, tab_name, _ in TABS:
        ids = []
        for cid, cname in CONTINENTS:
            logos = [l for l in by_type[tab] if continent(l["id"]) == cid]
            if logos:
                sid = f"{tab}-{cid}"
                sections.append({"id": sid, "name": cname, "logos": logos})
                ids.append(sid)
        if tab == OLD_TAB and old:
            sid = f"{tab}-anciennes"
            sections.append({"id": sid, "name": "Anciennes", "logos": old})
            ids.append(sid)
        tabs.append({"id": tab, "name": tab_name, "sections": ids})

    head = {k: v for k, v in pack.items() if k not in ("sections", "tabs")}
    lines = ["{"]
    for k, v in head.items():
        lines.append(f"  {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)},")
    lines.append('  "tabs": [')
    for i, t in enumerate(tabs):
        lines.append(f"    {json.dumps(t, ensure_ascii=False)}" + ("," if i < len(tabs) - 1 else ""))
    lines.append("  ],")
    lines.append('  "sections": [')
    for si, s in enumerate(sections):
        lines.append("    {")
        lines.append(f'      "id": {json.dumps(s["id"])},')
        lines.append(f'      "name": {json.dumps(s["name"], ensure_ascii=False)},')
        lines.append('      "logos": [')
        for li, l in enumerate(s["logos"]):
            lines.append(f"        {json.dumps(l, ensure_ascii=False)}" + ("," if li < len(s["logos"]) - 1 else ""))
        lines.append("      ]")
        lines.append("    }" + ("," if si < len(sections) - 1 else ""))
    lines.append("  ]")
    lines.append("}")
    PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    for s in sections:
        print(s["id"], len(s["logos"]))


if __name__ == "__main__":
    main()
