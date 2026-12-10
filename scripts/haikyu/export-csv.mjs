#!/usr/bin/env node
// Exporte data/haikyu.json en CSV (séparateur « ; ») pour relecture : node scripts/haikyu/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/haikyu.json", import.meta.url), "utf8"));
const cols = ["id", "name", "gender", "team", "position", "year", "number", "size", "prefecture", "firstAppearance", "role", "strength", "arc", "difficulty", "aliases"];
const esc = (v) => {
  const s = Array.isArray(v) ? v.join(", ") : String(v ?? "");
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const lines = [cols.join(";"), ...d.characters.map((c) => cols.map((k) => esc(c[k])).join(";"))];
fs.writeFileSync(process.argv[2] || "haikyu-personnages.csv", "﻿" + lines.join("\n") + "\n");
console.log(`${d.characters.length} lignes`);
