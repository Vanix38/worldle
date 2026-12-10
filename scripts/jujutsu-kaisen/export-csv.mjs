#!/usr/bin/env node
// Export de relecture (séparateur ;) : node scripts/jujutsu-kaisen/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/jujutsu-kaisen.json", import.meta.url)));
const cols = ["name", "aliases", "gender", "species", "affiliation", "occupation", "grade", "age", "size", "firstAppearance", "status", "statusTimeline", "role", "technique", "arc", "difficulty"];
const fmt = (v) => (Array.isArray(v) ? v.map((x) => (typeof x === "object" ? (x.from ? `${x.value} dès ${x.from}` : x.value) : x)).join(", ") : v ?? "");
const esc = (s) => (/[;"\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const head = ["Nom", "Alias", "Genre", "Espèce", "Affiliation", "Occupation", "Grade", "Âge", "Taille", "1re apparition", "Statut", "Mort (sans spoiler)", "Indice 1 Rôle", "Indice 2 Technique", "Indice 3 Arc", "Difficulté"];
const rows = [head.join(";"), ...d.characters.map((c) => cols.map((k) => esc(fmt(c[k]))).join(";"))];
fs.writeFileSync(process.argv[2], "﻿" + rows.join("\n") + "\n");
console.log(`${d.characters.length} lignes → ${process.argv[2]}`);
