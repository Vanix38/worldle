/**
 * Cyberpunk (Vanix, 12-02) :
 *  1. les affiliations qui sont des personnes (Maine, Regina Jones, Mr. Hands…) sont remplacées
 *     par de vraies factions, ou retirées quand le perso n'en a pas d'autre ;
 *  2. les 7 vendeurs génériques (Food/Meds Vendor) sont retirés du jeu, avec leur image.
 *
 *   node scripts/fix-cyberpunk-affiliations.mjs [--csv out.csv]
 *
 * Idempotent.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const IMG = (id) => path.join(ROOT, "public", "universes", "cyberpunk", "characters", `${id}.webp`);

// id -> [affiliation, type de faction, raison]
const FIX = {
  "aaron-mccarlson": ["NCPD", "Forces de l'ordre", "Regina Jones = fixer qui lui confie des contrats, pas une faction"],
  "max-jones": ["WNS, NC Inquirer", "Médias & musique", "Regina Jones retirée (fixer)"],
  "baird": ["Arasaka", "Corpo", "Mr. Hands retiré (fixer)"],
  "capricorn": ["Arasaka", "Corpo", "Kyoko, Talia Yang, D retirés (personnes)"],
  "cassius-ryder": ["", "", "« Doc Ryder » = lui-même ; aucune faction"],
  "darius-clarke": ["", "", "« Doc Ryder » = son patron, pas une faction"],
  "chang-hoon-nam": ["", "", "Wakako Okada retirée (fixer) ; aucune faction"],
  "david-martinez": ["Arasaka, Crew de Maine", "Corpo, Mercenaires", "Maine → Crew de Maine (l'équipe d'edgerunners)"],
  "lucyna-kushinada": ["Arasaka, Crew de Maine", "Corpo, Mercenaires", "Maine → Crew de Maine"],
  "dorio-gunnarsdottir": ["Crew de Maine", "Mercenaires", "Maine → Crew de Maine"],
  "falco": ["Crew de Maine", "Mercenaires", "Maine, David → Crew de Maine"],
  "kiwi": ["Crew de Maine", "Mercenaires", "Maine, David, Faraday → Crew de Maine"],
  "pilar": ["Crew de Maine", "Mercenaires", "Maine → Crew de Maine"],
  "rebecca": ["Crew de Maine", "Mercenaires", "Maine, David → Crew de Maine"],
  "sasha-yakovleva": ["Crew de Maine", "Mercenaires", "Maine → Crew de Maine"],
  "julio": ["Crew de Maine", "Mercenaires", "David → Crew de Maine (devenu le crew de David)"],
  "imogen": ["", "", "Herold Lowe retiré (personne) ; aucune faction"],
  "iris-tanner": ["Wraiths", "Gang", "Dakota Smith retirée (fixer)"],
  "mickey": ["AUTOFIXER", "Corpo", "Muamar Reyes retiré (fixer)"],
  "nadezhda-tiurina": ["KGB", "Gouvernement & armée", "Mikhail Akulov retiré (personne)"],
  "nibbles": ["", "", "V, Rogue Amendiares retirés (chat de V)"],
  "oleg-darkevich": ["", "", "Dexter DeShawn retiré (personne) ; aucune faction"],
  "solomon-reed": ["NUSA SpecOps, FIA, NUSA", "Gouvernement & armée", "Dino Dinovic retiré (personne)"],
  "yupi": ["", "", "D retiré (personne) ; aucune faction"],
};
// Affiliations vides complétées (propositions validées par Vanix le 12-02).
const ADD = {
  "guadalupe-alejandra-welles": ["El Coyote Cojo", "Corpo", "patronne du bar"],
  "pepe-najarro": ["El Coyote Cojo", "Corpo", "barman d'El Coyote Cojo"],
  "misty-olszewski": ["Misty's Esoterica", "Corpo", "sa boutique"],
  "sal-bigelow": ["Sal Bigelow's Braindance Paradise", "Corpo", "son salon de braindance (comme Jessie)"],
  "muamar-reyes": ["AUTOFIXER", "Corpo", "comme Mickey"],
  "t-bug": ["Afterlife Mercs", "Mercenaires", "netrunneuse mercenaire"],
  "dexter-deshawn": ["Afterlife Mercs", "Mercenaires", "fixer de l'Afterlife"],
  "herold-lowe": ["BARGHEST", "Gang", "marchand de Dogtown"],
  "sophia-dupont": ["BARGHEST", "Gang", "marchande de Dogtown"],
  "sammy-taylor": ["BARGHEST", "Gang", "marchand de Dogtown"],
  "ronald-malone": ["BARGHEST", "Gang", "brocanteur de Dogtown"],
  "imogen": ["BARGHEST", "Gang", "vendeuse de Dogtown"],
  "briana-dolson": ["BARGHEST", "Gang", "meneuse de communauté à Dogtown"],
  "georgina-zembinsky": ["Mayor's Office", "Gouvernement & armée", "procureure de Night City"],
};
for (const [id, v] of Object.entries(ADD)) FIX[id] = v;
// Vanix 12-02 : tous les persos de rôle Civil sans affiliation → « Civil » (type « Civils »).
const CIVIL = ["Civil", "Civils", "rôle Civil sans faction"];
const VENDORS = [
  "food-vendor-biotechnica-flats", "food-vendor-kabuki-market-central", "food-vendor-kabuki-market-plaza",
  "food-vendor-northside", "meds-vendor-docks", "meds-vendor-little-china", "meds-vendor-northside",
];

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const rows = [["id", "nom", "ancienne affiliation", "nouvelle affiliation", "ancien type", "nouveau type", "raison"]];
for (const c of data.characters) {
  const f = FIX[c.id];
  if (!f) continue;
  rows.push([c.id, c.name, c.affiliation, f[0], c.affiliationType, f[1], f[2]]);
  c.affiliation = f[0];
  c.affiliationType = f[1];
}
for (const c of data.characters) {
  if (c.affiliation || !c.role.split(/,\s*/).includes("Civil")) continue;
  rows.push([c.id, c.name, c.affiliation, CIVIL[0], c.affiliationType, CIVIL[1], CIVIL[2]]);
  c.affiliation = CIVIL[0];
  c.affiliationType = CIVIL[1];
}
// Vanix 12-02 : les persos restants sans faction reçoivent une catégorie générique (comme « Civil »).
const MEDICAL = /Charcudoc|Chirurgien|Médecin/;
function generic(c) {
  const r = c.role.split(/,\s*/), o = c.occupation;
  if (/Charcudoc/.test(o)) return ["Charcudoc", "Civils"];
  if (MEDICAL.test(o)) return ["Médecin", "Civils"];
  if (r.includes("Marchand") || /Vendeu|Brocant/.test(o)) return ["Marchand", "Civils"];
  if (r.includes("Joytoy")) return ["Joytoy", "Civils"];
  if (r.includes("Fixer")) return ["Fixer", "Mercenaires"];
  if (r.includes("Netrunner")) return ["Netrunner indépendant", "Mercenaires"];
  if (r.includes("Media")) return ["Médias indépendants", "Médias & musique"];
  if (r.includes("Rockerboy")) return ["Musicien", "Médias & musique"];
  if (r.includes("Techie")) return ["Technicien", "Civils"];
  if (r.includes("Gangster")) return ["Criminel", "Gang"];
  if (r.includes("Corpo")) return ["Corpo", "Corpo"];
  if (r.includes("IA")) return ["IA", "Civils"];
  if (/Combattant de rue/.test(o)) return ["Civil", "Civils"];
  if (r.includes("Solo")) return ["Mercenaire", "Mercenaires"];
  return null;
}
for (const c of data.characters) {
  if (c.affiliation) continue;
  const g = generic(c);
  if (!g) continue;
  rows.push([c.id, c.name, "", g[0], "", g[1], `catégorie générique (rôle ${c.role}, ${c.occupation})`]);
  c.affiliation = g[0];
  c.affiliationType = g[1];
}
// Doublons fusionnés (Vanix 12-02). « Nomad » est retiré : le clan (Aldecaldos, Snake Nation…) suffit.
const MERGE = { "U.S. Army": "NUSA Armed Forces", USMC: "NUSA Armed Forces", "World News Service": "WNS", Afterlife: "Afterlife Mercs", Nomad: null };
const NOMAD_TYPE_DROP = ["yorinobu-arasaka"]; // n'avait que « Nomad » comme lien nomade
for (const c of data.characters) {
  const old = c.affiliation.split(/,\s*/).filter(Boolean);
  if (!old.some((a) => a in MERGE)) continue;
  const next = [...new Set(old.map((a) => (a in MERGE ? MERGE[a] : a)).filter(Boolean))].join(", ");
  let type = c.affiliationType;
  if (NOMAD_TYPE_DROP.includes(c.id)) type = type.split(/,\s*/).filter((t) => t !== "Nomades").join(", ");
  rows.push([c.id, c.name, c.affiliation, next, c.affiliationType, type, "fusion de doublons"]);
  c.affiliation = next;
  c.affiliationType = type;
}
// Affiliations à un seul perso (Vanix 12-02) : 4 → catégorie générique, 16 retirées (le perso garde sa grande faction).
const SINGLE = {
  "Haven Clinic": "Civil", "Forlorn Hope": "Musicien", "Misty's Esoterica": "Marchand", "Good Old Dogtown": "Marchand",
  Kiji: null, "Hatashi Shipping Company": null, Hato: null, "Danger Gal": null, Taka: null, Epilogues: null,
  "Silverhand Studios": null, "MSM Records": null, Blazetech: null, EuroBank: null, "CCI Development": null,
  "NC Inquirer": null, "FTF Radio": null, "Asukaga & Finch": null, Bakkers: null, HFN: null,
};
const TYPE_OF = { Civil: "Civils", Musicien: "Médias & musique", Marchand: "Civils" };
// Type de faction recalculé à partir des affiliations restantes (type connu par faction dans les données).
const typeOf = {};
for (const c of data.characters) {
  const a = c.affiliation.split(/,\s*/).filter(Boolean), t = c.affiliationType.split(/,\s*/).filter(Boolean);
  if (a.length === 1 && t.length === 1) typeOf[a[0]] = typeOf[a[0]] ?? t[0];
}
Object.assign(typeOf, TYPE_OF, { Samurai: "Médias & musique", Arasaka: "Corpo", Aldecaldos: "Nomades", "The Collective": "Corpo",
  Militech: "Corpo", Clouds: "Corpo", "The Mox": "Gang", "Steel Dragons": "Gang", "NUSA Armed Forces": "Gouvernement & armée",
  WNS: "Médias & musique", "Night City Council": "Gouvernement & armée", "Federalist Party": "Gouvernement & armée",
  "Mayor's Office": "Gouvernement & armée", "Afterlife Mercs": "Mercenaires", FIA: "Gouvernement & armée", NUSA: "Gouvernement & armée",
  "Night International": "Corpo" });
for (const c of data.characters) {
  const old = c.affiliation.split(/,\s*/).filter(Boolean);
  if (!old.some((a) => a in SINGLE)) continue;
  const next = [...new Set(old.map((a) => (a in SINGLE ? SINGLE[a] : a)).filter(Boolean))];
  const types = [...new Set(next.map((a) => typeOf[a]).filter(Boolean))];
  if (next.some((a) => !typeOf[a])) throw new Error(`type inconnu pour ${c.id} : ${next}`);
  rows.push([c.id, c.name, c.affiliation, next.join(", "), c.affiliationType, types.join(", "), "affiliation à un seul perso"]);
  c.affiliation = next.join(", ");
  c.affiliationType = types.join(", ");
}
const missing = Object.keys(FIX).filter((id) => !data.characters.some((c) => c.id === id));
if (missing.length) throw new Error(`ids inconnus : ${missing.join(", ")}`);
for (const id of VENDORS) {
  const c = data.characters.find((x) => x.id === id);
  if (c) rows.push([id, c.name, c.affiliation, "", c.affiliationType, "", "vendeur générique retiré du jeu"]);
  if (fs.existsSync(IMG(id))) fs.unlinkSync(IMG(id));
}
data.characters = data.characters.filter((c) => !VENDORS.includes(c.id));
data.fieldMapping.affiliationType.description = data.fieldMapping.affiliationType.description.replace("Médias & musique.", "Médias & musique, Civils.");
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const en = path.join(ROOT, "scripts", "cyberpunk-voix-en.json");
const EN = JSON.parse(fs.readFileSync(en, "utf8"));
for (const id of VENDORS) delete EN[id];
fs.writeFileSync(en, JSON.stringify(EN, null, 1) + "\n");

const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${Object.keys(FIX).length} affiliations corrigées, ${VENDORS.length} vendeurs retirés, ${data.characters.length} persos.`);
