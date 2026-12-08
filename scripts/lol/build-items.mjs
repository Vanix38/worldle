/**
 * Mode « Objets » LoL : icônes et noms FR des objets de la Faille de l'invocateur.
 *
 * Source : Data Dragon (miroir GitHub InFinity54/LoL_DDragon, les hôtes Riot étant bloqués
 * depuis le cloud) :
 *   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/InFinity54/LoL_DDragon.git dd
 *   cd dd && git sparse-checkout set --no-cone '/latest/data/fr_FR/item.json' '/latest/data/en_US/item.json' '/latest/img/item/*' && git checkout
 *
 * Usage : node scripts/lol/build-items.mjs <chemin du clone>/latest
 *
 * Garde : objets de la Faille (map 11), achetables, visibles en boutique, sans champion requis
 * (pas d'améliorations d'Ornn ni d'objets de Gangplank…), ids < 10000 (les 32xxxx / 66xxxx sont
 * les copies Arena / autres modes). Dédoublonné par nom FR (plus petit id gardé, ex. les 2 séries
 * de bébés familiers de jungle).
 *
 * Écrit :
 *   data/items/league-of-legends.json  ({ source, items: [{ id, name, aliases }] })
 *   public/universes/league-of-legends/items/<id>.webp  (64×64)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UNIVERSE = "league-of-legends";
const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/build-items.mjs <LoL_DDragon>/latest");
  process.exit(1);
}

const fr = JSON.parse(fs.readFileSync(path.join(root, "data/fr_FR/item.json"), "utf8"));
const en = JSON.parse(fs.readFileSync(path.join(root, "data/en_US/item.json"), "utf8"));

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

const kept = new Map();
for (const [id, item] of Object.entries(fr.data).sort((a, b) => Number(a[0]) - Number(b[0]))) {
  if (Number(id) >= 10000) continue;
  if (!item.maps?.["11"]) continue;
  if (!item.gold?.purchasable) continue;
  if (item.inStore === false || item.hideFromAll) continue;
  if (item.requiredChampion || item.requiredAlly) continue;
  const name = item.name.trim();
  if (kept.has(norm(name))) continue;
  const aliases = [];
  const add = (a) => {
    const v = a?.trim();
    if (v && norm(v) !== norm(name) && !aliases.some((x) => norm(x) === norm(v))) aliases.push(v);
  };
  add(en.data[id]?.name); // nom anglais en premier : affiché sous le nom FR
  for (const c of (item.colloq ?? "").split(";")) add(c);
  kept.set(norm(name), { id, name, aliases, file: item.image.full });
}

const outDir = `public/universes/${UNIVERSE}/items`;
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const items = [];
for (const it of kept.values()) {
  const src = path.join(root, "img/item", it.file);
  if (!fs.existsSync(src)) {
    console.warn(`image introuvable : ${it.id} ${it.name} (${it.file})`);
    continue;
  }
  await sharp(src).resize(64, 64).webp({ quality: 90 }).toFile(path.join(outDir, `${it.id}.webp`));
  items.push({ id: it.id, name: it.name, aliases: it.aliases });
}
items.sort((a, b) => a.name.localeCompare(b.name, "fr"));

fs.mkdirSync("data/items", { recursive: true });
fs.writeFileSync(
  `data/items/${UNIVERSE}.json`,
  JSON.stringify({ source: `Data Dragon ${fr.version} fr_FR (Faille de l'invocateur)`, items }, null, 2) + "\n"
);
console.log(`${items.length} objets écrits`);
