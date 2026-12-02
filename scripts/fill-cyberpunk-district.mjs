/**
 * Cyberpunk (Vanix, 12-02) : Quartier complété d'après la faction, et région précisée pour quelques agents étrangers.
 * Règles (persos de Night City sans quartier), dans l'ordre :
 *  1. 1re apparition Phantom Liberty → Dogtown ;
 *  2. sinon, quartier du territoire de leur faction (table TURF).
 * Les persos sans faction territoriale (NCPD, Civil, Marchand, Scavengers…) restent sans quartier.
 *
 *   node scripts/fill-cyberpunk-district.mjs [--csv out.csv]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");

const TURF = {
  "Tyger Claws": ["Westbrook", "Watson"], // Japantown + Kabuki
  Valentinos: ["Heywood"],
  Maelstrom: ["Watson"], // Northside
  Animals: ["Pacifica"],
  "Voodoo Boys": ["Pacifica"],
  "6th Street": ["Santo Domingo"],
  Clouds: ["Westbrook"], // Jig-Jig Street, Japantown
  "The Mox": ["Watson"], // Lizzie's Bar, Kabuki
  "Afterlife Mercs": ["Watson"], // l'Afterlife, Little China
  "Crew de Maine": ["Watson"],
  BARGHEST: ["Dogtown"],
  Arasaka: ["City Center"], // Arasaka Tower, Corpo Plaza
  Militech: ["City Center"],
  "Kang Tao": ["City Center"],
  "Mayor's Office": ["City Center"],
  "Night City Council": ["City Center"],
};
// Région précisée (en plus de Night City) pour les agents venus d'ailleurs.
const REGION_ADD = {
  "alena-xenakis": "NUSA", "james-norris": "NUSA",
  "ana-friedman": "Étranger", "steven-santos": "Étranger", "katya-karelina": "Étranger", "boris-ribakov": "Étranger",
};

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const rows = [["id", "nom", "champ", "ancienne valeur", "nouvelle valeur", "raison"]];
for (const c of data.characters) {
  if (REGION_ADD[c.id] && !c.region.includes(REGION_ADD[c.id])) {
    const next = [...c.region.split(/,\s*/).filter(Boolean), REGION_ADD[c.id]].join(", ");
    rows.push([c.id, c.name, "Région", c.region, next, "agent venu d'ailleurs (" + c.affiliation + ")"]);
    c.region = next;
  }
  if (c.district || !c.region.includes("Night City")) continue;
  let d = [], why = "";
  if (c.firstAppearance === "Phantom Liberty") { d = ["Dogtown"]; why = "Phantom Liberty"; }
  else {
    const affs = c.affiliation.split(/,\s*/).filter((a) => TURF[a]);
    d = [...new Set(affs.flatMap((a) => TURF[a]))];
    why = affs.length ? `territoire : ${affs.join(", ")}` : "";
  }
  if (!d.length) continue;
  rows.push([c.id, c.name, "Quartier", "", d.join(", "), why]);
  c.district = d.join(", ");
}
// Vanix 12-02 : plus de case vide. Night City sans territoire → « Toute la ville » ; hors de la ville → « Hors de Night City ».
for (const c of data.characters) {
  if (c.district) continue;
  c.district = c.region.includes("Night City") ? "Toute la ville" : "Hors de Night City";
  rows.push([c.id, c.name, "Quartier", "", c.district, c.region.includes("Night City") ? "pas de territoire précis" : `région : ${c.region}`]);
}
data.fieldMapping.district.description = "Quartier de Night City (Watson, Westbrook, City Center, Heywood, Santo Domingo, Pacifica, Dogtown), « Toute la ville » pour les persos sans territoire précis, « Hors de Night City » pour les autres. Orange si au moins une valeur est commune.";
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");
const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${rows.length - 1} valeurs modifiées.`);
