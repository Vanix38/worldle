/**
 * Mode « Emoji » LoL : scripts/lol/emojis/emojis.txt (une ligne par champion :
 * `<id> <emoji1> <emoji2> <emoji3> <emoji4>`, du plus vague au plus précis)
 * → data/emojis/league-of-legends.json (+ CSV de relecture avec --csv <chemin>).
 *
 * Règle : 1er emoji = classe (⚔️ combattant, 🛡️ tank, 🏹 tireur, 🔮 mage,
 * 🗡️ assassin, 💖 support), 2e = région / thème, 3e = trait, 4e = signature.
 * Aucun emoji ne doit donner le nom du champion.
 *
 * Usage : node scripts/lol/emojis/build-lol-emojis.mjs [--csv chemin.csv]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const universe = JSON.parse(fs.readFileSync(path.join(root, "data/league-of-legends.json"), "utf8"));
const names = new Map(universe.characters.map((c) => [c.id, c.name]));

const emojis = {};
const lines = fs.readFileSync(path.join(root, "scripts/lol/emojis/emojis.txt"), "utf8").split("\n");
for (const line of lines) {
  const parts = line.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0 || parts[0].startsWith("#")) continue;
  const [id, ...list] = parts;
  if (!names.has(id)) throw new Error(`Champion inconnu : ${id}`);
  if (list.length !== 4) throw new Error(`${id} : 4 emojis attendus, ${list.length} trouvés`);
  if (new Set(list).size !== 4) throw new Error(`${id} : emoji en double`);
  emojis[id] = list;
}
const missing = [...names.keys()].filter((id) => !emojis[id]);
if (missing.length) console.warn(`Sans emojis (${missing.length}) : ${missing.join(", ")}`);

const out = {
  universeId: "league-of-legends",
  source: "Écrits à la main : classe → région/thème → trait → signature",
  emojis,
};
fs.mkdirSync(path.join(root, "data/emojis"), { recursive: true });
fs.writeFileSync(path.join(root, "data/emojis/league-of-legends.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`data/emojis/league-of-legends.json : ${Object.keys(emojis).length} champions`);

const csvIdx = process.argv.indexOf("--csv");
if (csvIdx > 0) {
  const csvPath = process.argv[csvIdx + 1];
  const rows = [["id", "Champion", "Emoji 1 (classe)", "Emoji 2 (région/thème)", "Emoji 3 (trait)", "Emoji 4 (signature)"]];
  for (const [id, list] of Object.entries(emojis)) rows.push([id, names.get(id), ...list]);
  fs.mkdirSync(path.dirname(csvPath), { recursive: true });
  fs.writeFileSync(csvPath, "﻿" + rows.map((r) => r.join(";")).join("\r\n") + "\r\n");
  console.log(`CSV : ${csvPath}`);
}
