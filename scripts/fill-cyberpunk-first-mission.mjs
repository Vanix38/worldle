/**
 * Cyberpunk : « 1ʳᵉ apparition » = mission (jeu / Phantom Liberty) ou épisode (Edgerunners)
 * où le perso apparaît pour la première fois. C'est ce champ qui pilote le filtre
 * « Qu'as-tu déjà vu ? » : le joueur coche les missions faites / épisodes vus.
 *
 * - L'ancien firstAppearance (Jeu vidéo / Phantom Liberty / Edgerunners Saison N) devient
 *   le champ `work`, colonne « Œuvre ».
 * - firstAppearance = valeur lue dans scripts/cyberpunk-first-mission.txt (wiki Cyberpunk EN,
 *   12-02). Nom FR quand le wiki FR le donne, sinon nom anglais.
 * - « Aucune mission (…) » : suffixe « , Phantom Liberty » pour les persos de l'extension, pour
 *   que chaque case du filtre reste dans la bonne œuvre.
 * - order groupé : Œuvre → partie (Prologue, Acte 1…, Quêtes secondaires, Contrats…) → valeurs.
 *
 *   node scripts/fill-cyberpunk-first-mission.mjs [--csv fichier.csv]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const SRC = path.join(ROOT, "scripts", "cyberpunk-first-mission.txt");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

const JV = "Jeu vidéo";
const PL = "Phantom Liberty";
const ER1 = "Edgerunners Saison 1";
const ER2 = "Edgerunners Saison 2";

/**
 * Œuvre corrigée : seule apparition documentée sur le wiki = You Know My Name (Phantom Liberty).
 * Jerry Fawlter est « mentioned » dans 2077 ; les 4 autres n'ont aucune mission du jeu de base.
 */
const WORK_FIX = {
  "Jerry Fawlter": PL, "Josh Kavorkin": PL, "Marcus Ichida": PL, "Ruth Dzeng": PL, "Stanley Media": PL,
};

/** Missions principales, dans l'ordre du jeu (baseid du wiki : q000…, q001…, q1xx, q2xx, q30x). */
const MAIN_JV = {
  Prologue: ["Le Gosse des rues", "The Corpo-Rat", "The Nomad", "Prologue (toutes les voies)", "C'est en forgeant..."],
  "Acte 1": ["Le sauvetage", "Le charcudoc", "Le rendez-vous", "La collecte", "The Information", "Le casse"],
  "Acte 2": [
    "Playing for Time", "Love Like Fire", "Ghost Town", "Life During Wartime", "Automatic Love",
    "The Space in Between", "Disasterpiece", "Never Fade Away", "M'ap Tann Pèlen", "I Walk the Line",
    "Down on the Street", "Play It Safe", "We Gotta Live Together",
  ],
  Fins: ["Where is My Mind?", "Path of Glory", "New Dawn Fades"],
};
const MAIN_PL = [
  "Dog Eat Dog", "Hole in the Sky", "Lucretia My Reflection", "The Damned", "You Know My Name",
  "Birds with Broken Wings", "I've Seen That Face Before", "Firestarter",
  "Black Steel In The Hour of Chaos", "Somewhat Damaged", "The Killing Moon", "Things Done Changed",
];

const GIG_TYPES = new Set([
  "Thievery", "Gun for Hire", "SOS: Merc Needed", "Search and Recover", "Agent Saboteur", "Special Delivery",
]);
const NCPD_TYPES = new Set([
  "Cyberpsycho Sighting", "Assault in Progress", "Suspected Organized Crime Activity",
  "Reported Crime", "Increased Criminal Activity",
]);

const map = new Map();
for (const line of fs.readFileSync(SRC, "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [name, en, fr, type] = line.split("|");
  map.set(name, { en, fr, type });
}

const rows = [["id", "nom", "œuvre", "1re apparition", "nom anglais", "type"]];
const info = new Map(); // valeur → { work:Set, type }
data.characters = data.characters.map((c) => {
  const work = WORK_FIX[c.name] ?? ("work" in c ? c.work : c.firstAppearance);
  const m = map.get(c.name);
  if (!m) throw new Error(`pas de 1re apparition pour ${c.name}`);
  map.delete(c.name);
  // Titre FR quand il existe ; sinon titre anglais avec le préfixe de la VF (« Contrat : », « Cyberpsycho repéré : »).
  let value = (m.fr || m.en).replace(/^Gig: /, "Contrat : ").replace(/^Cyberpsycho Sighting: /, "Cyberpsycho repéré : ");
  if (value.startsWith("Aucune mission (") && work === PL) value = value.replace(/\)$/, `, ${PL})`);
  const i = info.get(value) ?? { works: new Set(), type: m.type };
  i.works.add(work);
  info.set(value, i);
  rows.push([c.id, c.name, work, value, m.en, m.type]);
  const out = {};
  for (const [k, v] of Object.entries(c)) {
    if (k === "firstMission" || k === "work") continue;
    if (k === "firstAppearance") {
      out.work = work;
      out.firstAppearance = value;
    } else out[k] = v;
  }
  return out;
});
if (map.size) throw new Error(`noms introuvables : ${[...map.keys()].join(", ")}`);

// ---- order groupé ----
const fr = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base" });
const episode = (v) => v.match(/^Saison (\d+), épisode (\d+)/).slice(1).map(Number);
const used = new Set(info.keys());
const placed = new Set();
const take = (list) => list.filter((v) => used.has(v) && !placed.has(v)).map((v) => (placed.add(v), v));
const rest = (pred) => take([...info.keys()].filter((v) => pred(v, info.get(v))).sort(fr));

const isPL = (v, i) => MAIN_PL.includes(v) || [...i.works].every((w) => w === PL);
const sideGroups = (pred) => {
  const g = {
    "Quêtes secondaires": rest((v, i) => pred(v, i) && !GIG_TYPES.has(i.type) && !NCPD_TYPES.has(i.type) && !/^(Contrat : |Aucune mission)/.test(v)),
    Contrats: rest((v, i) => pred(v, i) && (GIG_TYPES.has(i.type) || /^Contrat : /.test(v))),
    "Activités NCPD": rest((v, i) => pred(v, i) && NCPD_TYPES.has(i.type)),
    "Hors mission": rest((v) => pred(v, info.get(v)) && v.startsWith("Aucune mission")),
  };
  return Object.fromEntries(Object.entries(g).filter(([, l]) => l.length));
};

const seasonEps = (n) =>
  take([...used].filter((v) => v.startsWith(`Saison ${n},`)).sort((a, b) => episode(a)[1] - episode(b)[1]));

const order = {};
order[ER1] = seasonEps(1);
const er2 = seasonEps(2);
const jv = {};
for (const [part, list] of Object.entries(MAIN_JV)) {
  const l = take(list);
  if (l.length) jv[part] = l;
}
const pl = { "Missions principales": take(MAIN_PL) };
Object.assign(pl, sideGroups((v, i) => isPL(v, i)));
Object.assign(jv, sideGroups((v, i) => !isPL(v, i)));
order[JV] = jv;
order[PL] = pl;
order[ER2] = er2;

const missing = [...used].filter((v) => !placed.has(v));
if (missing.length) throw new Error(`valeurs non classées : ${missing.join(", ")}`);
// cohérence œuvre ↔ groupe
const groupOf = new Map();
for (const [w, g] of Object.entries(order)) for (const v of (Array.isArray(g) ? g : Object.values(g).flat())) groupOf.set(v, w);
const mismatch = data.characters.filter((c) => groupOf.get(c.firstAppearance) !== c.work);

// ---- fieldMapping / fieldPrevalence ----
const oldFa = data.fieldMapping.work ?? data.fieldMapping.firstAppearance;
const workEntry = {
  header: "Œuvre",
  fonction: "Comparaison",
  columnWidth: "medium",
  order: [ER1, JV, PL, ER2],
  description:
    "Œuvre où le perso apparaît pour la première fois. Chronologie : Edgerunners Saison 1 → Jeu vidéo → Phantom Liberty → Edgerunners Saison 2.",
};
const faEntry = {
  header: "1ʳᵉ apparition",
  fonction: "Comparaison",
  columnWidth: "large",
  order,
  description:
    "Mission (jeu / Phantom Liberty) ou épisode (Edgerunners) où le perso apparaît pour la première fois, d'après le wiki. Sert au filtre « Qu'as-tu déjà vu ? » : le joueur coche les missions faites et les épisodes vus. « Aucune mission (…) » = perso croisé hors mission (marchand, exploration…).",
};
void oldFa;
const fm = {};
for (const [k, v] of Object.entries(data.fieldMapping)) {
  if (k === "firstMission" || k === "work") continue;
  if (k === "firstAppearance") {
    fm.work = workEntry;
    fm.firstAppearance = faEntry;
  } else fm[k] = v;
}
data.fieldMapping = fm;
const fp = {};
for (const [k, v] of Object.entries(data.fieldPrevalence)) {
  if (k === "firstMission" || k === "work") continue;
  if (k === "firstAppearance") fp.work = 1;
  fp[k] = v;
}
data.fieldPrevalence = fp;

fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const ci = process.argv.indexOf("--csv");
if (ci !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[ci + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
const count = (g) => (Array.isArray(g) ? g.length : Object.values(g).flat().length);
console.log(`${data.characters.length} persos, ${used.size} cases dans le filtre :`);
for (const [w, g] of Object.entries(order)) {
  console.log(`  ${w} (${count(g)})` + (Array.isArray(g) ? "" : " : " + Object.entries(g).map(([k, l]) => `${k} ${l.length}`).join(", ")));
}
if (mismatch.length) console.log("œuvre ≠ groupe :", mismatch.map((c) => `${c.name} (${c.work} / ${c.firstAppearance})`).join(" ; "));
