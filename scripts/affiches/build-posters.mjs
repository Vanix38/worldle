/**
 * Mode « Affiche » : scripts/affiches/<univers>.tsv → data/posters/<univers>.json
 * (+ CSV de relecture avec --csv <dossier> : un fichier <univers>.csv par univers).
 *
 *   node scripts/affiches/build-posters.mjs [univers…] [--csv project-files/affiches]
 *
 * Une affiche = un film, ou une saison pour les séries des univers « séries » (The Walking Dead, The Boys…).
 * Colonne 3 = libellé de « Qu'as-tu déjà vu ? » (1er épisode de la saison) : l'affiche n'est proposée
 * qu'une fois ce libellé vu. Marvel Cinéverse garde une affiche par série (libellé « … (Saison 1) »).
 *
 * Indice « Personnage » : le personnage le plus connu (difficulté la plus basse) qui apparaît pour la
 * première fois dans l'œuvre (toute la saison / toute la série), sans reprendre un mot du titre.
 * Une valeur dans la colonne 10 du TSV (facultative) l'écrase.
 *
 * Sous-univers Marvel (MCU, X-Men Fox, SSU, Marvel indépendants) : affiches de Marvel Cinéverse dont le
 * libellé existe dans leur « Qu'as-tu déjà vu ? », images partagées (`imageUniverse`).
 *
 * Images : public/universes/<univers>/posters/<id>.webp (affiche TMDB « Aucune langue », sans texte)
 * et <id>-titre.webp (affiche française, sinon anglaise), choisies à la main parmi les candidates TMDB.
 */
import fs from "fs";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const DIFF = ["Très Facile", "Facile", "Moyen", "Difficile", "Impossible"];
const MARVEL_SUBS = ["mcu", "x-men-fox", "ssu", "marvel-independants"];
const SOURCE = "Affiches TMDB (themoviedb.org) : sans texte (« Aucune langue ») + affiche française (sinon anglaise)";
const STOP = new Set(["the", "les", "des", "and", "saison", "season", "une", "par", "sur", "aux", "dans"]);

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const words = (s) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf-8"));

/** Tous les libellés sous un nœud de l'ordre. */
const leaves = (o) => (Array.isArray(o) ? o : Object.values(o).flatMap(leaves));

/**
 * Libellés de « l'œuvre » d'un libellé de saison : le plus grand groupe de l'ordre qui le contient
 * sans contenir le libellé d'une autre affiche (saison 5 de MHA = tous ses arcs ; X-Men 1992 S2 = la saison).
 */
function workLabels(order, label, otherLabels) {
  let node = order;
  while (node && !Array.isArray(node)) {
    const child = Object.values(node).find((c) => leaves(c).includes(label));
    if (!child) return [label];
    const all = leaves(child);
    if (!all.some((l) => l !== label && otherLabels.has(l))) return all;
    node = child;
  }
  return node ? leaves(node) : [label];
}

/** Listes de libellés (feuilles) de l'ordre « Qu'as-tu déjà vu ? ». */
function leafGroups(order) {
  const groups = [];
  const walk = (o) => (Array.isArray(o) ? groups.push(o) : Object.values(o).forEach(walk));
  walk(order ?? []);
  return groups;
}

function buildUniverse(id) {
  const tsv = fs.readFileSync(path.join(root, `scripts/affiches/${id}.tsv`), "utf-8");
  const universe = readJson(`data/${id}.json`);
  const groups = leafGroups(universe.fieldMapping?.firstAppearance?.order);
  const allLabels = new Set(groups.flat());
  const posters = [];
  const order = universe.fieldMapping?.firstAppearance?.order;
  const posterLabels = new Set(tsv.split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("\t")[2]));
  for (const line of tsv.split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [pid, name, label, type, year, franchise, difficulty, , aliases = "", characterOverride = ""] = line.split("\t");
    if (!DIFF.includes(difficulty)) throw new Error(`${id}/${pid}: difficulté inconnue ${difficulty}`);
    if (allLabels.size && !allLabels.has(label)) throw new Error(`${id}/${pid}: libellé absent de « Qu'as-tu déjà vu ? » : ${label}`);
    // Marvel : « Série (Saison N) » → toutes les saisons ; ailleurs : toute la saison (groupe du libellé).
    const marvelBase = label.match(/^(.*) \(Saison \d+\)$/)?.[1];
    const group = order ? workLabels(order, label, posterLabels) : [label];
    const inWork =
      type !== "Série" ? (c) => c.firstAppearance === label
      : marvelBase ? (c) => c.firstAppearance?.startsWith(`${marvelBase} (Saison`)
      : (c) => group?.includes(c.firstAppearance);
    const titleWords = new Set([...words(name), ...words(marvelBase ?? (type === "Film" ? label : "")), ...aliases.split("|").flatMap(words)]);
    const chars = universe.characters
      .filter(inWork)
      .filter((c) => ![c.name, ...(c.aliases ?? [])].some((n) => words(n).some((w) => titleWords.has(w))))
      .sort((a, b) => DIFF.indexOf(a.difficulty) - DIFF.indexOf(b.difficulty) || a.name.localeCompare(b.name));
    const pick = characterOverride.trim() || (chars[0] ? chars[0].name.replace(/\s*\((MCU|Terre-[^)]*|Earth-[^)]*)\)\s*/g, " ").trim() : "?");
    // Le libellé d'un film (ou d'une série Marvel, sans la saison) reste cherchable s'il diffère du titre.
    const extra = marvelBase ?? (type === "Film" ? label : "");
    posters.push({
      id: pid,
      name,
      aliases: [...new Set([...aliases.split("|"), extra].map((a) => a.trim()).filter((a) => a && norm(a) !== norm(name)))],
      type,
      year: Number(year),
      franchise,
      character: pick,
      firstAppearance: label,
      difficulty,
    });
  }
  return posters;
}

function write(id, data) {
  fs.mkdirSync(path.join(root, "data/posters"), { recursive: true });
  fs.writeFileSync(path.join(root, `data/posters/${id}.json`), JSON.stringify(data, null, 2) + "\n");
  console.log(`${id} : ${data.posters.length} affiches`);
}

function writeCsv(dir, id, posters) {
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [["id", "titre", "type", "année", "franchise", "difficulté", "indice personnage", "alias", "vu à partir de"].map(q).join(";")];
  for (const p of posters) rows.push([p.id, p.name, p.type, p.year, p.franchise, p.difficulty, p.character, p.aliases.join(" | "), p.firstAppearance].map(q).join(";"));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${id}.csv`), "﻿" + rows.join("\n") + "\n");
}

const args = process.argv.slice(2);
const csvIdx = args.indexOf("--csv");
const csvDir = csvIdx >= 0 ? path.resolve(args[csvIdx + 1]) : null;
const wanted = args.filter((a, i) => !a.startsWith("--") && (csvIdx < 0 || i !== csvIdx + 1));
const ids = wanted.length
  ? wanted
  : fs.readdirSync(path.join(root, "scripts/affiches")).filter((f) => f.endsWith(".tsv")).map((f) => f.slice(0, -4));

for (const id of ids) {
  const posters = buildUniverse(id);
  write(id, { source: SOURCE, posters });
  if (csvDir) writeCsv(csvDir, id, posters);
  if (id !== "marvel-cineverse") continue;
  for (const sub of MARVEL_SUBS) {
    const labels = new Set(leafGroups(readJson(`data/${sub}.json`).fieldMapping?.firstAppearance?.order).flat());
    const subPosters = posters.filter((p) => labels.has(p.firstAppearance));
    write(sub, { source: SOURCE, imageUniverse: "marvel-cineverse", posters: subPosters });
    if (csvDir) writeCsv(csvDir, sub, subPosters);
  }
}
