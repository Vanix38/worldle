#!/usr/bin/env node
/**
 * Construit data/attack-on-titan.json (L'Attaque des Titans, anime seulement).
 *
 * Sources (dans scripts/snk/) :
 * - roster.tsv : données écrites à la main (nom VF, peuple, affiliations, titan,
 *   statut, indices, difficulté), avec les étapes sans spoiler « valeur@épisode ».
 * - wiki-data.json : 1ʳᵉ apparition (épisode), taille et genre lus sur le wiki
 *   attackontitan.fandom.com (pages « (Anime) » + listes « Characters in order of appearance »).
 * - episodes.json : les 94 épisodes (numérotation du wiki).
 *
 * Usage : node scripts/snk/build-snk.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, "..", "..");
const OUT = join(ROOT, "data", "attack-on-titan.json");

const episodes = JSON.parse(readFileSync(join(DIR, "episodes.json"), "utf8"));
const wiki = JSON.parse(readFileSync(join(DIR, "wiki-data.json"), "utf8"));

// Groupes de la progression « Qu'as-tu déjà vu ? »
const GROUPS = [
  ["Saison 1", 1, 25],
  ["Saison 2", 26, 37],
  ["Saison 3 · Partie 1", 38, 49],
  ["Saison 3 · Partie 2", 50, 59],
  ["Saison finale · Partie 1", 60, 75],
  ["Saison finale · Partie 2", 76, 87],
  ["Chapitres finaux", 88, 94],
];
const pad = (n) => String(n).padStart(2, "0");
const label = {};
for (const e of episodes) label[e.n] = `S${e.season}E${pad(e.num)} · ${e.title}`;
const order = {};
for (const [g, a, b] of GROUPS) order[g] = episodes.filter((e) => e.n >= a && e.n <= b).map((e) => label[e.n]);
const epLabel = (n) => {
  if (!label[n]) throw new Error(`Épisode inconnu : ${n}`);
  return label[n];
};

const PEUPLE = {
  P: "Eldien (Paradis)",
  M: "Eldien (Mahr)",
  MA: "Mahr",
  H: "Hizuru",
  A: "Autre pays",
  E: "Empire eldien",
  "?": "Inconnu",
};

// Tailles du wiki qui sont celles de la forme Titan (pas la taille humaine)
const NO_HEIGHT = new Set([
  "Frieda Reiss (Anime)",
  "Marcel Galliard (Anime)",
  "Porco Galliard (Anime)",
  "Conny's father (Anime)",
]);

/** "A,B@31,C@57" → [{value:[A]},{value:[A,B],from:31},…] (cumulatif) */
function cumulative(spec, { empty, dropOnAdd } = {}) {
  const items = spec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const [v, ep] = s.split("@");
      return { v: v.trim(), ep: ep ? Number(ep) : 0 };
    });
  const eps = [...new Set(items.map((i) => i.ep))].sort((a, b) => a - b);
  const steps = [];
  for (const ep of eps) {
    let vals = items.filter((i) => i.ep <= ep).map((i) => i.v);
    if (dropOnAdd && vals.length > 1) vals = vals.filter((v) => v !== dropOnAdd);
    steps.push({ ep, value: [...new Set(vals)] });
  }
  if (steps.length === 0 || steps[0].ep > 0) steps.unshift({ ep: 0, value: [empty] });
  return steps;
}

function toTimeline(steps, first) {
  // les étapes avant (ou à) la 1ʳᵉ apparition sont fusionnées dans la valeur de départ
  const kept = [];
  for (const s of steps) {
    if (s.ep <= first && kept.length) kept[0] = { ep: 0, value: s.value };
    else if (s.ep <= first) kept.push({ ep: 0, value: s.value });
    else kept.push(s);
  }
  const final = kept[kept.length - 1].value;
  const timeline =
    kept.length > 1 ? kept.map((s) => (s.ep ? { value: s.value, from: epLabel(s.ep) } : { value: s.value })) : null;
  return { final, timeline };
}

const lines = readFileSync(join(DIR, "roster.tsv"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"));

const imgDir = join(ROOT, "public", "universes", "attack-on-titan", "characters");
const characters = [];
const ids = new Set();
for (const line of lines) {
  const c = line.split("\t");
  if (c.length !== 13) throw new Error(`Ligne invalide (${c.length} colonnes) : ${c[0]}`);
  const [title, id, name, aliases, peuple, aff, titan, statut, firstOv, hint1, hint2, hint3, difficulty] = c;
  if (ids.has(id)) throw new Error(`id en double : ${id}`);
  ids.add(id);
  const w = wiki[title];
  if (!w) throw new Error(`Absent du wiki : ${title}`);
  const first = Number(firstOv || w.first);
  if (!first) throw new Error(`Pas de 1ʳᵉ apparition : ${title}`);

  const ch = { id, name };
  const al = aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name);
  if (al.length) ch.aliases = al;

  ch.gender = { Male: "Homme", Female: "Femme" }[w.gender] ?? (title.startsWith("Hange") ? "Non précisé" : "Aucun");

  // Peuple : "P>M@57" = Eldien (Paradis) puis Eldien (Mahr) à partir de l'épisode 57
  const pSteps = peuple.split(">").map((p, i) => {
    const [code, ep] = p.split("@");
    if (!PEUPLE[code]) throw new Error(`Peuple inconnu ${code} : ${title}`);
    return { ep: i === 0 ? 0 : Number(ep), value: PEUPLE[code] };
  });
  const pt = toTimeline(pSteps, first);
  ch.people = pt.final;
  if (pt.timeline) ch.peopleTimeline = pt.timeline;

  const at = toTimeline(cumulative(aff, { empty: "Aucune", dropOnAdd: "Civil" }), first);
  ch.affiliation = at.final;
  if (at.timeline) ch.affiliationTimeline = at.timeline;

  const tt = toTimeline(cumulative(titan, { empty: "Aucun" }), first);
  ch.titan = tt.final;
  if (tt.timeline) ch.titanTimeline = tt.timeline;

  ch.height = NO_HEIGHT.has(title) || !w.height ? "?" : w.height;

  // Statut sans spoiler
  if (statut === "V") ch.status = "Vivant";
  else if (statut === "D") ch.status = "Mort";
  else if (statut === "?") ch.status = "Inconnu";
  else {
    const ep = Number(statut);
    if (!ep) throw new Error(`Statut invalide ${statut} : ${title}`);
    ch.status = "Mort";
    if (ep > first) ch.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: epLabel(ep) }];
  }

  ch.firstAppearance = epLabel(first);
  ch.role = hint1;
  ch.sign = hint2;
  ch.link = hint3;
  ch.difficulty = difficulty;
  ch.wikiTitle = title;
  characters.push(ch);
}

// Persos sans image retirés (règle de Vanix)
const withImage = characters.filter((ch) => existsSync(join(imgDir, `${ch.id}.webp`)));
const removed = characters.filter((ch) => !withImage.includes(ch)).map((c) => c.name);
for (const ch of withImage) delete ch.wikiTitle;

const fieldMapping = {
  gender: {
    header: "Genre",
    fonction: "Classique",
    columnWidth: "small",
    description: "Homme ou Femme d'après le wiki ; « Non précisé » pour Hansi, « Aucun » pour les Titans purs.",
  },
  people: {
    header: "Peuple",
    fonction: "Classique",
    description:
      "Eldien (Paradis), Eldien (Mahr), Mahr, Hizuru, Autre pays ou Empire eldien (temps anciens). Sans spoiler : l'origine révélée plus tard (ex. Reiner) n'apparaît qu'une fois l'épisode coché.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Toutes les affiliations connues (Bataillon d'exploration, Garnison, Brigades spéciales, Brigade d'entraînement, Guerriers mahr, Jägeristes…). Orange si une affiliation est commune. Sans spoiler : une affiliation s'ajoute seulement une fois l'épisode coché.",
  },
  titan: {
    header: "Titan",
    fonction: "Multivalue",
    description:
      "Pouvoir des Titans : un des Neuf Titans, « Titan pur » ou « Aucun ». Sans spoiler : un Titan n'apparaît qu'une fois l'épisode de la révélation coché (ex. Reiner reste « Aucun » avant S2E06).",
  },
  height: {
    header: "Taille",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description:
      "Taille humaine en centimètres d'après le wiki (Titans purs : taille du Titan). « ? » si inconnue, affichée sans flèche.",
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description:
      "Vivant, Mort ou Inconnu. Sans spoiler : le statut affiché est celui connu au dernier épisode coché dans ta progression.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    order,
    description: "Premier épisode de l'anime où le personnage est vu (flash-backs compris). Sert à « Qu'as-tu déjà vu ? ».",
  },
  role: {
    header: "Rôle",
    fonction: "Indice",
    description: "Indice 1 : grade ou rôle, tel qu'on le connaît à sa 1ʳᵉ apparition.",
    hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 },
  },
  sign: {
    header: "Signe distinctif",
    fonction: "Indice",
    description: "Indice 2 : apparence ou détail reconnaissable.",
    hint: { prompt: "Signe distinctif", icon: "FaEye", order: 2 },
  },
  link: {
    header: "Lien",
    fonction: "Indice",
    description: "Indice 3 : lien avec un autre personnage, sans spoiler.",
    hint: { prompt: "Lien", icon: "FaLink", order: 3 },
  },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
    description: "Facilité à deviner le personnage (notoriété, nombre d'épisodes).",
  },
  aliases: {
    header: "Alias",
    fonction: "Recherche",
    description: "Noms anglais et japonais, surnoms (recherche uniquement).",
  },
};

const prevalence = {};
for (const k of Object.keys(fieldMapping)) {
  const n = withImage.filter((c) => {
    const v = c[k];
    return v !== undefined && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[k] = Math.round((n / withImage.length) * 1000) / 1000;
}

const data = {
  id: "attack-on-titan",
  name: "L'Attaque des Titans",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: withImage.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${withImage.length} personnages écrits dans data/attack-on-titan.json`);
if (removed.length) console.log(`${removed.length} sans image retirés : ${removed.join(", ")}`);
