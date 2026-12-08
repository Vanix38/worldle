#!/usr/bin/env node
// Exporte data/black-clover.json en CSV (séparateur « ; ») pour relecture.
// Usage : node scripts/black-clover/export-csv.mjs <fichier.csv>
import { readFileSync, writeFileSync } from "node:fs";
const d = JSON.parse(readFileSync(new URL("../../data/black-clover.json", import.meta.url), "utf8"));
const cols = ["name", "aliases", "gender", "species", "kingdom", "socialClass", "affiliation", "attribute", "clover", "age", "height", "status", "firstAppearance", "role", "effect", "spell", "difficulty"];
const tl = (c, k) => (c[`${k}Timeline`] ? " (" + c[`${k}Timeline`].map((s) => `${[].concat(s.value).join(", ")}${s.from ? " dès " + s.from : ""}`).join(" → ") + ")" : "");
const esc = (v) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const head = ["Nom", "Alias", "Genre", "Espèce", "Royaume", "Classe sociale", "Affiliation", "Attribut", "Trèfle", "Âge", "Taille", "Statut", "1re apparition", "Indice 1 Rôle", "Indice 2 Effet", "Indice 3 Sort", "Difficulté"];
const rows = d.characters.map((c) => cols.map((k) => esc([].concat(c[k] ?? "").join(", ") + tl(c, k))).join(";"));
writeFileSync(process.argv[2], "﻿" + [head.join(";"), ...rows].join("\n") + "\n");
console.log(rows.length + " lignes");
