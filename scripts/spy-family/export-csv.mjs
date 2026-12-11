#!/usr/bin/env node
/** Exporte data/spy-family.json en CSV (;) pour relecture. Usage : node scripts/spy-family/export-csv.mjs <sortie.csv> */
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/spy-family.json", import.meta.url)));
const cols = ["name", "aliases", "gender", "species", "country", "affiliation", "ageGroup", "firstAppearance", "status", "statusTimeline", "difficulty", "occupation", "link", "arc"];
const fmt = (v) => (v === undefined ? "" : Array.isArray(v) ? v.map((x) => (typeof x === "object" ? `${x.value}${x.from ? " dès " + x.from : ""}` : x)).join(", ") : String(v));
const lines = [["Nom", "Alias", "Genre", "Espèce", "Pays", "Affiliation", "Âge", "1re apparition", "Statut", "Évolution statut", "Difficulté", "Occupation (indice 1)", "Lien (indice 2)", "Arc (indice 3)"].join(";")];
for (const c of d.characters) lines.push(cols.map((k) => `"${fmt(c[k]).replace(/"/g, '""')}"`).join(";"));
fs.writeFileSync(process.argv[2] || "spy-family-personnages.csv", "﻿" + lines.join("\n") + "\n");
console.log(d.characters.length);
