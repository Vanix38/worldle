#!/usr/bin/env node
// Exporte data/bungo-stray-dogs.json en CSV (;) pour relecture : node scripts/bungo-stray-dogs/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/bungo-stray-dogs.json", import.meta.url), "utf8"));
const cols = ["name", "aliases", "gender", "affiliation", "affiliationTimeline", "ability", "country", "inspiration", "firstAppearance", "status", "statusTimeline", "role", "abilityName", "arc", "difficulty"];
const cell = (v) => {
  if (Array.isArray(v)) v = v.map((x) => (typeof x === "object" && !Array.isArray(x) ? (x.from ? `${[].concat(x.value).join(" + ")} (${x.from})` : [].concat(x.value).join(" + ")) : x)).join(", ");
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
};
const out = [cols.join(";"), ...d.characters.map((c) => cols.map((k) => cell(c[k])).join(";"))].join("\n");
fs.writeFileSync(process.argv[2] || "bungo-stray-dogs-personnages.csv", "﻿" + out + "\n");
console.log(d.characters.length, "lignes");
