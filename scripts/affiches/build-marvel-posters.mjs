/**
 * Mode « Affiche » Marvel Cinéverse : scripts/affiches/marvel-cineverse.tsv → data/posters/marvel-cineverse.json
 * (+ CSV de relecture project-files/affiches-marvel/affiches.csv avec --csv <chemin>).
 *
 * Indice « Personnage » : le personnage le plus connu (difficulté la plus basse) qui apparaît pour la
 * première fois dans l'œuvre (n'importe quelle saison pour une série), sans reprendre un mot du titre.
 * Une valeur dans la colonne 10 du TSV (facultative) l'écrase.
 *
 * Images : public/universes/marvel-cineverse/posters/<id>.webp (affiche TMDB « sans langue », sans texte)
 * et <id>-titre.webp (affiche française, sinon anglaise), téléchargées depuis TMDB via le navigateur.
 */
import fs from "fs";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const tsv = fs.readFileSync(path.join(root, "scripts/affiches/marvel-cineverse.tsv"), "utf-8");
const universe = JSON.parse(fs.readFileSync(path.join(root, "data/marvel-cineverse.json"), "utf-8"));
const DIFF = ["Très Facile", "Facile", "Moyen", "Difficile", "Impossible"];

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2);

const posters = [];
for (const line of tsv.split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [id, name, label, type, year, franchise, difficulty, , aliases = "", characterOverride = ""] = line.split("\t");
  if (!DIFF.includes(difficulty)) throw new Error(`${id}: difficulté inconnue ${difficulty}`);
  // Série : toutes les saisons comptent pour l'indice personnage.
  const base = label.replace(/ \(Saison \d+\)$/, "");
  const labels = type === "Série" ? (c) => c.firstAppearance?.startsWith(`${base} (Saison`) : (c) => c.firstAppearance === label;
  const titleWords = new Set([...words(name), ...words(label), ...aliases.split("|").flatMap(words)]);
  const chars = universe.characters
    .filter(labels)
    .filter((c) => ![c.name, ...(c.aliases ?? [])].some((n) => words(n).some((w) => titleWords.has(w))))
    .sort((a, b) => DIFF.indexOf(a.difficulty) - DIFF.indexOf(b.difficulty) || a.name.localeCompare(b.name));
  const pick = characterOverride.trim() || (chars[0] ? chars[0].name.replace(/\s*\((MCU|Terre-[^)]*|Earth-[^)]*)\)\s*/g, " ").trim() : "?");
  posters.push({
    id,
    name,
    // Le libellé de « Qu'as-tu déjà vu ? » (sans la saison) reste cherchable s'il diffère du titre.
    aliases: [...new Set([...aliases.split("|"), base].map((a) => a.trim()).filter((a) => a && norm(a) !== norm(name)))],
    type,
    year: Number(year),
    franchise,
    character: pick,
    firstAppearance: label,
    difficulty,
  });
}

const out = { source: "Affiches TMDB (themoviedb.org) : sans texte (« Aucune langue ») + affiche française", posters };
fs.mkdirSync(path.join(root, "data/posters"), { recursive: true });
fs.writeFileSync(path.join(root, "data/posters/marvel-cineverse.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`${posters.length} affiches`);

const csvIdx = process.argv.indexOf("--csv");
if (csvIdx > 0) {
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["id", "titre", "type", "année", "franchise", "difficulté", "indice personnage", "alias"].map(q).join(";")];
  for (const p of posters) rows.push([p.id, p.name, p.type, p.year, p.franchise, p.difficulty, p.character, p.aliases.join(" | ")].map(q).join(";"));
  fs.mkdirSync(path.dirname(process.argv[csvIdx + 1]), { recursive: true });
  fs.writeFileSync(process.argv[csvIdx + 1], "﻿" + rows.join("\n") + "\n");
}
