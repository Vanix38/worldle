/**
 * Mode « Citation » LoL, étape 2 : construit data/quotes/league-of-legends.json à partir des
 * répliques VF entendues en jeu :
 *  - scripts/lol/quotes/wiki-dialogues.json (sections Dialogue du wiki FR, arrêté vers 2016) ;
 *  - scripts/lol/quotes/sporcle-selection.tsv (réplique de sélection, quiz Sporcle vers 2021).
 *
 * Usage : node scripts/lol/quotes/build-lol-quotes.mjs [review.csv]
 * Écartées : réplique contenant le nom du champion, < 15 caractères (< 8 pour les répliques
 * de sélection), didascalies (*Cri de Rek'Sai*), doublons,
 * et les champions dont la voix a été refaite après l'arrêt du wiki (vers 2016) : le wiki n'a
 * que l'ancienne VF, qu'on n'entend plus en jeu (OUTDATED_VOICE).
 */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const champs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/league-of-legends.json"), "utf8")).characters;
const dialogues = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/lol/quotes/wiki-dialogues.json"), "utf8"));

/** Refonte avec nouvelle voix après le quiz Sporcle (début 2021). */
const OUTDATED_SELECTION = ["skarner", "udyr"];
/** Refonte avec nouvelle voix (VF du wiki périmée). */
const OUTDATED_VOICE = [
  "akali", // 2018
  "dr-mundo", // 2021
  "evelynn", // 2017
  "fiddlesticks", // 2020
  "galio", // 2017
  "maokai", // 2017
  "mordekaiser", // 2019
  "pantheon", // 2019
  "urgot", // 2017
  "volibear", // 2020
  "warwick", // 2017
  "yorick", // 2016
];
const MIN_LENGTH = 15;
const MIN_LENGTH_SELECTION = 8;

const byName = new Map(champs.map((c) => [c.name, c]));
const selection = {};
for (const line of fs.readFileSync(path.join(ROOT, "scripts/lol/quotes/sporcle-selection.tsv"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [text, name] = line.split("\t");
  const c = byName.get(name.trim());
  if (!c) throw new Error(`Champion inconnu : ${name}`);
  (selection[c.id] ??= []).push({ text, cat: "En sélection (Sporcle)", source: "sporcle" });
}

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const key = (s) => norm(s).replace(/[^a-z0-9]/g, "");
const tidy = (q) =>
  q
    .replace(/\s*\.\.\.\s*/g, "… ")
    .replace(/\s+([!?;:.,])/g, (m, p) => (p === "." || p === "," ? p : ` ${p}`))
    .replace(/\s+/g, " ")
    .replace(/… $/, "…")
    .trim();

const rows = [];
const quotes = {};
for (const c of champs) {
  const lines = [...(selection[c.id] ?? []), ...(dialogues[c.id] ?? []).map((l) => ({ ...l, source: "wiki" }))];
  const names = [c.name, ...(c.aliases || []), ...c.name.split(/[ .']/).filter((w) => w.length >= 3)];
  const seen = new Set();
  for (const l of lines) {
    const q = tidy(l.text);
    let why = null;
    const sel = l.source === "sporcle";
    if ((sel ? OUTDATED_SELECTION : OUTDATED_VOICE).includes(c.id)) why = "voix refaite depuis";
    else if (/^\*.*\*$/.test(q)) why = "pas une réplique";
    else if (seen.has(key(q))) why = "doublon";
    else if (names.some((n) => new RegExp(`(^|[^a-z])${norm(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(norm(q)))) why = "nom du champion";
    else if (q.length < (sel ? MIN_LENGTH_SELECTION : MIN_LENGTH)) why = "trop courte";
    seen.add(key(q));
    rows.push({ name: c.name, why, cat: l.cat, q });
    if (!why) (quotes[c.id] ??= []).push(q);
  }
}

fs.mkdirSync(path.join(ROOT, "data/quotes"), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, "data/quotes/league-of-legends.json"),
  JSON.stringify(
    { universeId: "league-of-legends", source: "Répliques VF en jeu : wiki FR leagueoflegends.fandom.com/fr (sections Dialogue) + répliques de sélection (quiz Sporcle)", quotes },
    null,
    2
  ) + "\n"
);

const csvPath = process.argv[2];
if (csvPath) {
  const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const out = [["Champion", "Statut", "Situation en jeu", "Réplique"].join(";")];
  for (const r of rows) out.push([r.name, r.why ? `écartée (${r.why})` : "gardée", r.cat, r.q].map(esc).join(";"));
  for (const c of champs.filter((c) => !quotes[c.id])) out.push([c.name, "aucune réplique gardée", "", ""].map(esc).join(";"));
  fs.writeFileSync(csvPath, "﻿" + out.join("\n") + "\n");
}
const kept = Object.values(quotes).flat().length;
console.log(`${kept} répliques gardées pour ${Object.keys(quotes).length}/${champs.length} champions.`);
