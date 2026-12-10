#!/usr/bin/env node
// Exporte data/assassination-classroom.json en CSV (;) pour relecture : node scripts/assassination-classroom/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/assassination-classroom.json", import.meta.url), "utf8"));
const cols = ["name", "aliases", "gender", "role", "affiliation", "hair", "size", "firstAppearance", "status", "statusTimeline", "skill", "link", "arc", "difficulty"];
const cell = (v) => {
  if (Array.isArray(v)) v = v.map((x) => (typeof x === "object" ? (x.from ? `${x.value} (${x.from})` : x.value) : x)).join(", ");
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
};
const out = [cols.join(";"), ...d.characters.map((c) => cols.map((k) => cell(c[k])).join(";"))].join("\n");
fs.writeFileSync(process.argv[2] || "assassination-classroom-personnages.csv", "﻿" + out + "\n");
console.log(d.characters.length, "lignes");
