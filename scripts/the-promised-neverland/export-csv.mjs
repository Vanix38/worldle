#!/usr/bin/env node
// Exporte data/the-promised-neverland.json en CSV (;) pour relecture : node scripts/the-promised-neverland/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/the-promised-neverland.json", import.meta.url), "utf8"));
const cols = ["name", "aliases", "gender", "species", "origin", "affiliation", "size", "firstAppearance", "status", "statusTimeline", "role", "link", "arc", "difficulty"];
const cell = (v) => {
  if (Array.isArray(v)) v = v.map((x) => (typeof x === "object" ? (x.from ? `${x.value} (${x.from})` : x.value) : x)).join(", ");
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
};
const out = [cols.join(";"), ...d.characters.map((c) => cols.map((k) => cell(c[k])).join(";"))].join("\n");
fs.writeFileSync(process.argv[2] || "the-promised-neverland-personnages.csv", "﻿" + out + "\n");
console.log(d.characters.length, "lignes");
