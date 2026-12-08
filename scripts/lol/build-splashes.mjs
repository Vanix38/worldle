/**
 * Mode « Splash art » LoL : splash arts de chaque apparence (skin) et noms FR des apparences.
 *
 * Source : Data Dragon (miroir GitHub InFinity54/LoL_DDragon, les hôtes Riot étant bloqués
 * depuis le cloud) :
 *   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/InFinity54/LoL_DDragon.git dd
 *   cd dd && git sparse-checkout set --no-cone 'latest/data/fr_FR/championFull.json' 'img/champion/splash/*' && git checkout
 *
 * Usage : node scripts/lol/build-splashes.mjs <chemin du clone>
 *
 * Les chromas (skins avec `parentSkin`) n'ont pas de splash à eux : ils sont ignorés.
 *
 * Écrit :
 *   data/splashes/league-of-legends.json  ({ source, characters: { <id>: [{ num, name }] } })
 *   public/universes/league-of-legends/splashes/<id>-<num>.webp  (960 px de large, webp q30, ~24 Ko)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UNIVERSE = "league-of-legends";
const WIDTH = 960;
const QUALITY = 30;
/** Nom affiché pour l'apparence par défaut (« default » dans Data Dragon). */
const DEFAULT_SKIN = "Apparence de base";

const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/build-splashes.mjs <LoL_DDragon>");
  process.exit(1);
}

const full = JSON.parse(fs.readFileSync(path.join(root, "latest/data/fr_FR/championFull.json"), "utf8"));
const universe = JSON.parse(fs.readFileSync(`data/${UNIVERSE}.json`, "utf8"));
const idByName = new Map(universe.characters.map((c) => [c.name, c.id]));

const splashDir = path.join(root, "img/champion/splash");
/** Fichiers en ignorant la casse (Fiddlesticks_46.jpg -> FiddleSticks_46.jpg). */
const listing = new Map(fs.readdirSync(splashDir).map((f) => [f.toLowerCase(), f]));

const outDir = `public/universes/${UNIVERSE}/splashes`;
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const characters = {};
const problems = [];
let bytes = 0;

for (const champ of Object.values(full.data)) {
  const id = idByName.get(champ.name);
  if (!id) {
    problems.push(`${champ.id} (${champ.name}) absent de data/${UNIVERSE}.json`);
    continue;
  }
  characters[id] = [];
  for (const skin of champ.skins) {
    if (skin.parentSkin !== undefined) continue; // chroma
    const real = listing.get(`${champ.id}_${skin.num}.jpg`.toLowerCase());
    if (!real) {
      problems.push(`${champ.id} ${skin.num} (${skin.name}) : splash introuvable`);
      continue;
    }
    const out = path.join(outDir, `${id}-${skin.num}.webp`);
    await sharp(path.join(splashDir, real))
      .resize({ width: WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 6 })
      .toFile(out);
    bytes += fs.statSync(out).size;
    const name = skin.name === "default" ? DEFAULT_SKIN : skin.name.trim();
    characters[id].push({ num: skin.num, name });
  }
}

for (const c of universe.characters)
  if (!characters[c.id]?.length) problems.push(`${c.name} : aucun splash dans Data Dragon`);

const sorted = Object.fromEntries(Object.entries(characters).sort(([a], [b]) => a.localeCompare(b)));
fs.mkdirSync("data/splashes", { recursive: true });
fs.writeFileSync(
  `data/splashes/${UNIVERSE}.json`,
  JSON.stringify({ source: `Data Dragon ${full.version} fr_FR`, characters: sorted }, null, 2) + "\n"
);

const count = Object.values(sorted).reduce((n, l) => n + l.length, 0);
console.log(`${Object.keys(sorted).length} champions, ${count} splash arts, ${(bytes / 1e6).toFixed(1)} Mo`);
if (problems.length) {
  console.log(problems.join("\n"));
  process.exitCode = 1;
}
