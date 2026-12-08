/**
 * Mode « Titan » de L'Attaque des Titans : deviner le perso à partir de son Titan.
 *
 * Source : scripts/snk/titans.tsv (une ligne par image : perso, n°, fichier du wiki, Titan, épisode
 * absolu 1-94 à partir duquel l'image est jouable). Images : zip de la page
 * project-files/snk/telecharger-titans.html, extrait dans un dossier (fichiers <id>-<n>.<ext>).
 *
 * Usage : node scripts/snk/build-titans.mjs <dossier des images>
 * Écrit :
 *   data/titans/attack-on-titan.json
 *   public/universes/attack-on-titan/titans/<id>-<n>.webp  (640 px, webp q72)
 */
import fs from "fs";
import path from "path";
import sharp from "sharp";

const UNIVERSE = "attack-on-titan";
const src = process.argv[2];
if (!src) {
  console.error("Usage : node scripts/snk/build-titans.mjs <dossier des images>");
  process.exit(1);
}

const universe = JSON.parse(fs.readFileSync(`data/${UNIVERSE}.json`, "utf8"));
const ids = new Set(universe.characters.map((c) => c.id));
const episodes = Object.values(universe.fieldMapping.firstAppearance.order).flat();
if (episodes.length !== 94) throw new Error(`94 épisodes attendus, ${episodes.length} trouvés`);

const outDir = `public/universes/${UNIVERSE}/titans`;
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const files = fs.readdirSync(src);

const characters = {};
const problems = [];
let bytes = 0;
for (const line of fs.readFileSync("scripts/snk/titans.tsv", "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [id, num, , titan, ep] = line.split("\t");
  if (!ids.has(id)) {
    problems.push(`${id} : perso absent de l'univers`);
    continue;
  }
  const file = files.find((f) => path.parse(f).name === `${id}-${num}`);
  if (!file) {
    problems.push(`${id}-${num} : image absente`);
    continue;
  }
  const episode = episodes[Number(ep) - 1];
  if (!episode) throw new Error(`${id}-${num} : épisode ${ep} inconnu`);
  const out = path.join(outDir, `${id}-${num}.webp`);
  await sharp(path.join(src, file)).resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toFile(out);
  bytes += fs.statSync(out).size;
  (characters[id] ??= []).push({ num: Number(num), titan, episode });
}

const order = universe.characters.map((c) => c.id).filter((id) => characters[id]);
const data = {
  source: "attackontitan.fandom.com (images « character image » des Titans, anime)",
  characters: Object.fromEntries(order.map((id) => [id, characters[id]])),
};
fs.mkdirSync("data/titans", { recursive: true });
fs.writeFileSync(`data/titans/${UNIVERSE}.json`, JSON.stringify(data, null, 2) + "\n");
const count = Object.values(characters).flat().length;
console.log(`${order.length} persos, ${count} images, ${(bytes / 1e6).toFixed(2)} Mo`);
if (problems.length) console.log("Problèmes :\n" + problems.join("\n"));
