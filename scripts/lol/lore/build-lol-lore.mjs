// Mode « Lore » LoL : scripts/lol/lore/relations.tsv -> data/lore/league-of-legends.json
// Usage : node scripts/lol/lore/build-lol-lore.mjs [--csv chemin.csv]
// Refuse un indice qui contient le nom ou un alias du champion à deviner.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const UNIVERSE = "league-of-legends";
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (s) => ` ${norm(s).replace(/[^a-z0-9]+/g, " ").trim()} `;

const data = JSON.parse(fs.readFileSync(path.join(ROOT, `data/${UNIVERSE}.json`), "utf-8"));
const byId = new Map(data.characters.map((c) => [c.id, c]));

const entries = {};
const errors = [];
const csv = [["id", "champion", "indice", "texte"].join(";")];
const lines = fs.readFileSync(path.join(ROOT, "scripts/lol/lore/relations.tsv"), "utf-8").split("\n");
for (const line of lines) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [id, ...clues] = line.split("\t").map((s) => s.trim());
  const c = byId.get(id);
  if (!c) {
    errors.push(`id inconnu : ${id}`);
    continue;
  }
  if (entries[id]) errors.push(`doublon : ${id}`);
  const list = clues.filter(Boolean);
  if (list.length < 3) errors.push(`${id} : moins de 3 indices`);
  for (const clue of list) {
    for (const n of [c.name, ...(c.aliases ?? [])]) {
      if (words(clue).includes(words(n))) errors.push(`${id} : « ${clue} » contient « ${n} »`);
    }
  }
  entries[id] = list;
  list.forEach((clue, i) => csv.push([id, c.name, i + 1, clue.replace(/;/g, ",")].join(";")));
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const out = {
  source: "universe.leagueoflegends.com (biographies et champions liés), Arcane ; indices écrits à la main",
  entries,
};
fs.mkdirSync(path.join(ROOT, "data/lore"), { recursive: true });
fs.writeFileSync(path.join(ROOT, `data/lore/${UNIVERSE}.json`), JSON.stringify(out, null, 2) + "\n");
console.log(`${Object.keys(entries).length} champions écrits dans data/lore/${UNIVERSE}.json`);

const csvArg = process.argv.indexOf("--csv");
if (csvArg > 0) {
  fs.writeFileSync(process.argv[csvArg + 1], "﻿" + csv.join("\n") + "\n");
  console.log(`CSV : ${process.argv[csvArg + 1]}`);
}
