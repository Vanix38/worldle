// Génère data/iconic-weapons/<univers>.json (mode « Arme iconique ») depuis scripts/cyberpunk/iconic-weapons.tsv.
// Images : public/universes/cyberpunk/iconic-weapons/<id>.webp (icônes du wiki, 400×200), partagées par
// les univers cyberpunk et cyberpunk-2077. Usage : node scripts/cyberpunk/build-iconic-weapons.mjs
import fs from "fs";
import path from "path";

const ROOT = process.cwd();
const IMAGE_UNIVERSE = "cyberpunk";
const UNIVERSES = ["cyberpunk", "cyberpunk-2077"];

const slug = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const rows = fs
  .readFileSync(path.join(ROOT, "scripts/cyberpunk/iconic-weapons.tsv"), "utf-8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => {
    const [name, characterId, link, , type, mission] = l.split("\t");
    return { id: slug(name), name, characterId, link, type, mission };
  });

let ok = true;
for (const r of rows) {
  const img = path.join(ROOT, "public/universes", IMAGE_UNIVERSE, "iconic-weapons", `${r.id}.webp`);
  if (!fs.existsSync(img)) {
    console.error(`Image manquante : ${img}`);
    ok = false;
  }
}
if (!ok) process.exit(1);

fs.mkdirSync(path.join(ROOT, "data/iconic-weapons"), { recursive: true });
for (const u of UNIVERSES) {
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", `${u}.json`), "utf-8"));
  const ids = new Set(data.characters.map((c) => c.id));
  const weapons = rows.filter((r) => ids.has(r.characterId));
  const missing = rows.filter((r) => !ids.has(r.characterId)).map((r) => `${r.name} (${r.characterId})`);
  const out = {
    description:
      "Mode « Arme iconique » : deviner le personnage à qui appartient une arme iconique (ou qui la lâche / la donne). Source : wiki Cyberpunk EN, 2026-12-11.",
    imageUniverse: IMAGE_UNIVERSE,
    weapons: weapons.map(({ id, name, characterId, link, type, mission }) => ({ id, name, characterId, link, type, mission })),
  };
  fs.writeFileSync(path.join(ROOT, "data/iconic-weapons", `${u}.json`), JSON.stringify(out, null, 2) + "\n");
  const chars = new Set(weapons.map((w) => w.characterId)).size;
  console.log(`${u} : ${weapons.length} armes, ${chars} persos${missing.length ? ` (absents : ${missing.join(", ")})` : ""}`);
}
