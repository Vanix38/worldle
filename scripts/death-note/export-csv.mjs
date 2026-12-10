#!/usr/bin/env node
// Exporte data/death-note.json en CSV (;) pour relecture : node scripts/death-note/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/death-note.json", import.meta.url), "utf8"));
const cols = ["name", "aliases", "gender", "species", "affiliation", "deathNoteKiller", "shinigamiEyes", "size", "firstAppearance", "status", "statusTimeline", "occupation", "link", "arc", "difficulty"];
const cell = (v) => {
  if (Array.isArray(v)) v = v.map((x) => (typeof x === "object" ? (x.from ? `${x.value} (${x.from})` : x.value) : x)).join(", ");
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
};
const out = [cols.join(";"), ...d.characters.map((c) => cols.map((k) => cell(c[k])).join(";"))].join("\n");
fs.writeFileSync(process.argv[2] || "death-note-personnages.csv", "﻿" + out + "\n");
console.log(d.characters.length, "lignes");
