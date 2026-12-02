/**
 * Champ « firstMission » : première mission (jeu) ou premier épisode (Edgerunners) de chaque perso.
 * Source : scripts/cyberpunk-first-mission.txt (wiki Cyberpunk EN, extrait le 12-02).
 * Nom FR quand le wiki FR le donne, sinon nom anglais (beaucoup de missions gardent leur titre anglais en VF).
 * Masqué en jeu (fonction « Indice » sans méta hint) tant que Vanix n'a pas décidé.
 *   node scripts/fill-cyberpunk-first-mission.mjs [--csv fichier.csv]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const SRC = path.join(ROOT, "scripts", "cyberpunk-first-mission.txt");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

const map = new Map();
for (const line of fs.readFileSync(SRC, "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [name, en, fr, type] = line.split("|");
  map.set(name, { en, fr, type });
}

const rows = [["id", "nom", "1re apparition", "première mission", "nom anglais", "type"]];
let filled = 0;
data.characters = data.characters.map((c) => {
  const m = map.get(c.name);
  const value = m ? m.fr || m.en : "";
  if (m) map.delete(c.name);
  if (value) filled++;
  rows.push([c.id, c.name, c.firstAppearance, value, m ? m.en : "", m ? m.type : ""]);
  // place le champ juste après firstAppearance
  const out = {};
  for (const [k, v] of Object.entries(c)) {
    if (k === "firstMission") continue;
    out[k] = v;
    if (k === "firstAppearance") out.firstMission = value;
  }
  if (!("firstMission" in out)) out.firstMission = value;
  return out;
});
if (map.size) throw new Error(`noms introuvables : ${[...map.keys()].join(", ")}`);

data.fieldMapping.firstMission = {
  header: "Première mission",
  fonction: "Indice",
  description:
    "Mission où le perso apparaît pour la première fois (jeu / Phantom Liberty) ou premier épisode (Edgerunners), d'après le wiki. Masqué en jeu (ni colonne ni indice) pour l'instant.",
};
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${filled}/${data.characters.length} persos avec une première mission.`);
