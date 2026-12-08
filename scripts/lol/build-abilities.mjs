/**
 * Mode « Compétence » LoL : icônes et noms FR des compétences de chaque champion.
 *
 * Source : Data Dragon (miroir GitHub InFinity54/LoL_DDragon, les hôtes Riot étant bloqués
 * depuis le cloud) :
 *   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/InFinity54/LoL_DDragon.git dd
 *   cd dd && git sparse-checkout set --no-cone 'latest/data/fr_FR/championFull.json' 'latest/img/spell/*' 'latest/img/passive/*' && git checkout
 *
 * Usage : node scripts/lol/build-abilities.mjs <chemin du clone>/latest
 *
 * Écrit :
 *   data/abilities/league-of-legends.json  ({ version, characters: { <id>: [{ key, name }] } })
 *   public/universes/league-of-legends/abilities/<id>-<key>.webp  (64×64, P/Q/W/E/R)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UNIVERSE = "league-of-legends";
const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/build-abilities.mjs <LoL_DDragon>/latest");
  process.exit(1);
}

const full = JSON.parse(fs.readFileSync(path.join(root, "data/fr_FR/championFull.json"), "utf8"));
const universe = JSON.parse(fs.readFileSync(`data/${UNIVERSE}.json`, "utf8"));
const idByName = new Map(universe.characters.map((c) => [c.name, c.id]));

const outDir = `public/universes/${UNIVERSE}/abilities`;
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

/** Fichier d'image, en ignorant la casse (Sejuani_passive.png -> Sejuani_Passive.png). */
const listings = {};
function findImage(group, file) {
  const dir = path.join(root, "img", group);
  listings[group] ??= new Map(fs.readdirSync(dir).map((f) => [f.toLowerCase(), f]));
  const real = listings[group].get(file.toLowerCase());
  return real ? path.join(dir, real) : null;
}

const KEYS = ["Q", "W", "E", "R"];

/**
 * Passifs dont l'icône montre la tête / le visage du champion (Vanix 12-08 : retirés,
 * trop faciles). Les silhouettes sans visage reconnaissable et les gros plans d'œil sont gardés.
 */
const PASSIVE_WITH_FACE = new Set([
  "aatrox", "alistar", "aphelios", "cho-gath", "draven", "evelynn", "garen", "gnar", "jinx",
  "kai-sa", "karthus", "katarina", "kha-zix", "kled", "kog-maw", "leblanc", "malphite", "pyke",
  "renekton", "sion", "talon", "teemo", "tryndamere", "udyr", "vayne", "viktor", "vladimir",
  "yorick", "zaahen", "zed", "zilean",
]);
const characters = {};
const problems = [];

for (const champ of Object.values(full.data)) {
  const id = idByName.get(champ.name);
  if (!id) {
    problems.push(`${champ.id} (${champ.name}) absent de data/${UNIVERSE}.json`);
    continue;
  }
  const abilities = [
    ...(PASSIVE_WITH_FACE.has(id) ? [] : [{ key: "P", name: champ.passive.name, group: "passive", file: champ.passive.image.full }]),
    ...champ.spells.map((s, i) => ({ key: KEYS[i], name: s.name, group: "spell", file: s.image.full })),
  ];
  characters[id] = [];
  for (const a of abilities) {
    const src = findImage(a.group, a.file);
    if (!src) {
      problems.push(`${champ.id} ${a.key} : image ${a.group}/${a.file} introuvable`);
      continue;
    }
    await sharp(src).resize(64, 64).webp({ quality: 90 }).toFile(path.join(outDir, `${id}-${a.key}.webp`));
    characters[id].push({ key: a.key, name: a.name.trim() });
  }
}

for (const id of PASSIVE_WITH_FACE) if (!characters[id]) problems.push(`PASSIVE_WITH_FACE : ${id} inconnu`);
for (const c of universe.characters)
  if (!characters[c.id]) problems.push(`${c.name} : aucune compétence dans Data Dragon`);

const sorted = Object.fromEntries(Object.entries(characters).sort(([a], [b]) => a.localeCompare(b)));
fs.mkdirSync("data/abilities", { recursive: true });
fs.writeFileSync(
  `data/abilities/${UNIVERSE}.json`,
  JSON.stringify({ source: `Data Dragon ${full.version} fr_FR`, characters: sorted }, null, 2) + "\n"
);

const count = Object.values(sorted).reduce((n, l) => n + l.length, 0);
console.log(`${Object.keys(sorted).length} champions, ${count} compétences`);
if (problems.length) {
  console.log(problems.join("\n"));
  process.exitCode = 1;
}
