"""Mode « Soirée électorale » : scripts/soiree/resultats.txt -> data/soiree/politiques-francais.json."""
import json, os

HERE = os.path.dirname(__file__)
ROOT = os.path.join(HERE, "..", "..")
chars = json.load(open(f"{ROOT}/data/politiques-francais.json"))["characters"]
ids = {}
for c in chars:
    for n in [c["name"], *c.get("aliases", [])]:
        ids[n.lower()] = c
elections, cur, absent = [], None, set()
for line in open(f"{HERE}/resultats.txt"):
    line = line.strip()
    if not line or line.startswith("#"):
        continue
    if line.isdigit():
        cur = {"year": int(line), "candidates": []}
        elections.append(cur)
        continue
    name, party, pct = line.split("|")
    c = ids.get(name.lower())
    cur["candidates"].append({"name": name, "party": party, "pct": float(pct.replace(",", ".")), **({"id": c["id"]} if c else {})})
    if not c:
        absent.add(name)
for e in elections:
    total = sum(c["pct"] for c in e["candidates"])
    assert abs(total - 100) < 0.12, (e["year"], total)
    assert [c["pct"] for c in e["candidates"]] == sorted((c["pct"] for c in e["candidates"]), reverse=True), e["year"]
json.dump({"elections": elections}, open(f"{ROOT}/data/soiree/politiques-francais.json", "w"), ensure_ascii=False, separators=(",", ":"))
found = {c["id"] for e in elections for c in e["candidates"] if "id" in c}
easy = [c["name"] for c in chars if c["id"] in found and c["difficulty"] in ("Très facile", "Facile", "Moyen")]
print(len(elections), "élections,", len(found), "candidats à deviner,", len(easy), "au défi du jour ; hors univers :", sorted(absent))
