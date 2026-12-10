// Exporte data/bleach.json en CSV (;) pour relecture : node scripts/bleach/export-csv.mjs <sortie.csv>
import { readFileSync, writeFileSync } from "node:fs";
const d = JSON.parse(readFileSync(new URL("../../data/bleach.json", import.meta.url), "utf8"));
const tl = (t) => (t ? t.map((s) => `${[].concat(s.value).join(" + ")}${s.from ? ` (dès ${s.from})` : ""}`).join(" → ") : "");
const cols = [
  ["Nom", (c) => c.name], ["Alias", (c) => (c.aliases || []).join(", ")], ["Genre", (c) => c.gender],
  ["Race", (c) => tl(c.raceTimeline) || c.race.join(" + ")], ["Affiliation", (c) => tl(c.affiliationTimeline) || c.affiliation.join(" + ")],
  ["Division", (c) => tl(c.divisionTimeline) || c.division], ["Rang", (c) => tl(c.rankTimeline) || c.rank], ["Taille", (c) => c.height],
  ["Statut", (c) => tl(c.statusTimeline) || c.status], ["1re apparition", (c) => c.firstAppearance],
  ["Indice 1 Rôle", (c) => c.role], ["Indice 2 Pouvoir", (c) => c.power], ["Indice 3 Lien", (c) => c.link], ["Difficulté", (c) => c.difficulty],
];
const esc = (v) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const out = [cols.map((c) => c[0]).join(";"), ...d.characters.map((c) => cols.map(([, f]) => esc(f(c))).join(";"))].join("\n");
writeFileSync(process.argv[2], "﻿" + out + "\n");
console.log(d.characters.length, "lignes");
