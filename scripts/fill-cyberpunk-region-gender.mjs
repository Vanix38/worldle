/**
 * Cyberpunk (Vanix, 12-02) : Région remplie pour tous les persos, Genre « Inconnu » pour les IA sans genre.
 * Règle Région : affiliation nomade (Aldecaldos, Wraiths, Red Ocher, Bright Family, Snake Nation) → Badlands,
 * sinon Night City (tous les autres persos sans région vivent ou agissent à Night City / Dogtown).
 *
 *   node scripts/fill-cyberpunk-region-gender.mjs [--csv out.csv]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const NOMADS = ["Aldecaldos", "Wraiths", "Red Ocher", "Bright Family", "Snake Nation"];

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const rows = [["id", "nom", "champ", "nouvelle valeur", "raison"]];
for (const c of data.characters) {
  if (!c.gender) {
    c.gender = "Inconnu";
    rows.push([c.id, c.name, "Genre", "Inconnu", "IA sans genre dans le lore"]);
  }
  if (!c.region) {
    const aff = c.affiliation.split(/,\s*/);
    const nomad = aff.find((a) => NOMADS.includes(a));
    c.region = nomad ? "Badlands" : "Night City";
    rows.push([c.id, c.name, "Région", c.region, nomad ? `affiliation nomade (${nomad})` : "vit / agit à Night City"]);
  }
}
data.fieldMapping.gender.description = data.fieldMapping.gender.description.replace(/^Homme et\/ou Femme/, "Homme et/ou Femme (Inconnu pour les IA sans genre)");
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");
const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${rows.length - 1} valeurs remplies.`);
