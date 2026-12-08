#!/usr/bin/env node
// CSV de relecture (séparateur ;) : node scripts/mha/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync("data/my-hero-academia.json", "utf8"));
const j = (v) => (Array.isArray(v) ? v.join(" + ") : String(v ?? ""));
const esc = (v) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const head = ["id", "Nom", "Alias", "Genre", "Rôle", "Affiliation", "Type d'Alter", "Âge", "Taille (cm)", "1re apparition", "Statut", "Mort à (sans spoiler)", "Indice 1 Rôle", "Indice 2 Effet de l'Alter", "Indice 3 Nom de l'Alter", "Difficulté"];
const rows = d.characters.map((c) => [c.id, c.name, j(c.aliases), c.gender, j(c.role), j(c.affiliation), j(c.quirkType), j(c.age), j(c.height), c.firstAppearance, c.status, c.statusTimeline?.at(-1).from ?? "", c.hint1, c.hint2, c.hint3, c.difficulty]);
fs.writeFileSync(process.argv[2], "﻿" + [head, ...rows].map((r) => r.map((v) => esc(j(v))).join(";")).join("\n") + "\n");
console.log(rows.length);
