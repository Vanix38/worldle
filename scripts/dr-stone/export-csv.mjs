#!/usr/bin/env node
// Exporte data/dr-stone.json en CSV (;) pour relecture : node scripts/dr-stone/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/dr-stone.json", import.meta.url), "utf8"));
const cols = ["name", "aliases", "gender", "species", "era", "nationality", "affiliation", "size", "firstAppearance", "status", "statusTimeline", "occupation", "link", "arc", "difficulty"];
const cell = (v) => {
  if (Array.isArray(v)) v = v.map((x) => (typeof x === "object" ? (x.from ? `${x.value} (${x.from})` : x.value) : x)).join(", ");
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
};
const out = [cols.join(";"), ...d.characters.map((c) => cols.map((k) => cell(c[k])).join(";"))].join("\n");
fs.writeFileSync(process.argv[2] || "dr-stone-personnages.csv", "﻿" + out + "\n");
console.log(d.characters.length, "lignes");
