#!/usr/bin/env node
// Exporte data/chainsaw-man.json en CSV (;) pour la revue : node scripts/chainsaw-man/export-csv.mjs <sortie.csv>
import fs from "fs";
const d = JSON.parse(fs.readFileSync(new URL("../../data/chainsaw-man.json", import.meta.url), "utf8"));
const j = (v) => (Array.isArray(v) ? v.join(", ") : v ?? "");
const cell = (v) => {
  const s = String(j(v));
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const head = ["id", "Nom", "Alias", "Genre", "Espèce", "Affiliation", "Contrat", "Taille", "1re apparition", "Statut", "Mort à partir de", "Rôle (indice 1)", "Pouvoir (indice 2)", "Arc (indice 3)", "Difficulté"];
const rows = d.characters.map((c) => [c.id, c.name, c.aliases, c.gender, c.species, c.affiliation, c.contract, c.size, c.firstAppearance, c.status, c.statusTimeline?.[1]?.from ?? "", c.role, c.power, c.arc, c.difficulty].map(cell).join(";"));
fs.writeFileSync(process.argv[2], "﻿" + [head.join(";"), ...rows].join("\n") + "\n");
console.log(rows.length + " lignes");
