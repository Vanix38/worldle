/**
 * Mode « Plus ou moins » LoL : statistiques de base des champions (Data Dragon fr_FR championFull),
 * année de sortie (data/league-of-legends.json) et nombre de skins (data/splashes, sans l'apparence de base).
 *
 * Usage : node scripts/lol/build-stats.mjs <LoL_DDragon>/latest
 * Écrit data/stats/league-of-legends.json ({ source, stats: [{ key, label, decimals? }], characters: { <id>: { <key>: n } } })
 */
import fs from "node:fs";
import path from "node:path";

const UNIVERSE = "league-of-legends";
const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/build-stats.mjs <LoL_DDragon>/latest");
  process.exit(1);
}
const full = JSON.parse(fs.readFileSync(path.join(root, "data/fr_FR/championFull.json"), "utf8"));
const universe = JSON.parse(fs.readFileSync(`data/${UNIVERSE}.json`, "utf8"));
const splashes = JSON.parse(fs.readFileSync(`data/splashes/${UNIVERSE}.json`, "utf8")).characters;
const byName = new Map(universe.characters.map((c) => [c.name, c]));

const stats = [
  { key: "hp", label: "PV de base" },
  { key: "hp18", label: "PV au niveau 18" },
  { key: "armor", label: "Armure de base" },
  { key: "spellblock", label: "Résistance magique de base" },
  { key: "attackdamage", label: "Dégâts d'attaque de base" },
  { key: "attackspeed", label: "Vitesse d'attaque de base", decimals: 3 },
  { key: "attackrange", label: "Portée d'attaque" },
  { key: "movespeed", label: "Vitesse de déplacement" },
  { key: "releaseYear", label: "Année de sortie" },
  { key: "skins", label: "Nombre de skins" },
];

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const characters = {};
for (const champ of Object.values(full.data)) {
  const c = byName.get(champ.name);
  if (!c) {
    console.warn(`${champ.name} absent de data/${UNIVERSE}.json`);
    continue;
  }
  const s = champ.stats;
  const skins = splashes[c.id]?.filter((k) => k.num !== 0).length;
  characters[c.id] = {
    hp: round(s.hp),
    hp18: round(s.hp + 17 * s.hpperlevel),
    armor: round(s.armor),
    spellblock: round(s.spellblock),
    attackdamage: round(s.attackdamage),
    attackspeed: round(s.attackspeed, 3),
    attackrange: s.attackrange,
    movespeed: s.movespeed,
    releaseYear: c.releaseYear,
    ...(typeof skins === "number" ? { skins } : {}),
  };
}
fs.mkdirSync("data/stats", { recursive: true });
fs.writeFileSync(
  `data/stats/${UNIVERSE}.json`,
  JSON.stringify({ source: `Data Dragon ${full.version} fr_FR (statistiques de base)`, stats, characters }, null, 1) + "\n"
);
console.log(`${Object.keys(characters).length} champions écrits`);
