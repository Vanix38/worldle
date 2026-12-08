#!/usr/bin/env node
/**
 * Construit data/black-clover.json (Black Clover, anime saison 1 + film).
 *
 * Sources (dans scripts/black-clover/) :
 * - roster.tsv : données écrites à la main (nom VF, espèce, royaume, classe,
 *   affiliations, attributs, trèfle, statut, indices, difficulté), avec les
 *   étapes sans spoiler « valeur@épisode ».
 * - wiki-data.json : 1ʳᵉ apparition (épisode), genre, âge et taille lus sur
 *   blackclover.fandom.com (listes « characters » des pages d'épisode + infobox).
 *
 * Usage : node scripts/black-clover/build-black-clover.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, "..", "..");
const OUT = join(ROOT, "data", "black-clover.json");
const wiki = JSON.parse(readFileSync(join(DIR, "wiki-data.json"), "utf8"));

// Arcs de l'anime (saison 1, 170 épisodes)
const ARCS = [
  ["Examen d'entrée", 1, 13],
  ["Le donjon", 14, 19],
  ["Attaque de la capitale royale", 20, 27],
  ["Face à l'Œil Maléfique", 28, 39],
  ["Le Sanctuaire Englouti", 40, 51],
  ["La Forêt des Sorcières", 52, 65],
  ["Les Chevaliers Royaux", 66, 96],
  ["La réincarnation des elfes", 97, 120],
  ["Procès d'Asta et royaume de Heart", 121, 157],
  ["Invasion de Spade", 158, 170],
];
const MOVIE = "L'Épée de l'Empereur-Mage (film)";
const epLabel = (n) => {
  if (!(n >= 1 && n <= 170)) throw new Error(`Épisode inconnu : ${n}`);
  return `Épisode ${n}`;
};
const order = { "Saison 1": {} };
for (const [name, a, b] of ARCS) {
  order["Saison 1"][name] = [];
  for (let n = a; n <= b; n++) order["Saison 1"][name].push(epLabel(n));
}
order["Film"] = [MOVIE];

const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** "A,B@31" → étapes cumulatives [{ep:0,value:[A]},{ep:31,value:[A,B]}] */
function cumulative(spec, empty) {
  const items = list(spec).map((s) => {
    const [v, ep] = s.split("@");
    return { v: v.trim(), ep: ep ? Number(ep) : 0 };
  });
  const eps = [...new Set(items.map((i) => i.ep))].sort((a, b) => a - b);
  const steps = eps.map((ep) => ({ ep, value: [...new Set(items.filter((i) => i.ep <= ep).map((i) => i.v))] }));
  if (!steps.length || steps[0].ep > 0) steps.unshift({ ep: 0, value: [empty] });
  return steps;
}
/** "A>B@160" → [{ep:0,value:A},{ep:160,value:B}] */
function sequence(spec) {
  return spec.split(">").map((p, i) => {
    const [v, ep] = p.split("@");
    return { ep: i === 0 ? 0 : Number(ep), value: v.trim() };
  });
}
function toTimeline(steps, first) {
  const kept = [];
  for (const s of steps) {
    if (first !== null && s.ep <= first) kept[0] = { ep: 0, value: s.value };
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

const imgDir = join(ROOT, "public", "universes", "black-clover", "characters");
const characters = [];
const ids = new Set();
for (const line of lines) {
  const c = line.split("\t");
  if (c.length !== 15) throw new Error(`Ligne invalide (${c.length} colonnes) : ${c[0]}`);
  const [title, id, name, aliases, espece, royaume, classe, aff, attrs, trefle, statut, role, sort, difficulty, effet] = c;
  if (ids.has(id)) throw new Error(`id en double : ${id}`);
  ids.add(id);
  const w = wiki[title];
  if (!w) throw new Error(`Absent du wiki : ${title}`);
  const first = w.first ?? null; // null = film uniquement

  const ch = { id, name };
  const al = aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name);
  if (al.length) ch.aliases = al;
  ch.gender = { Male: "Homme", Female: "Femme" }[w.gender] ?? "Aucun";
  ch.species = list(espece);

  const set = (key, steps) => {
    const t = toTimeline(steps, first);
    ch[key] = t.final;
    if (t.timeline) ch[`${key}Timeline`] = t.timeline;
  };
  set("kingdom", sequence(royaume));
  set("socialClass", sequence(classe));
  set("affiliation", cumulative(aff, "Aucune"));
  ch.attribute = list(attrs);
  ch.clover = { 3: "Trois feuilles", 4: "Quatre feuilles", 5: "Cinq feuilles" }[trefle] ?? "Aucun";
  ch.age = w.age ?? "?";
  ch.height = w.height ?? "?";

  if (statut === "V") ch.status = "Vivant";
  else if (statut === "D") ch.status = "Mort";
  else if (statut === "?") ch.status = "Inconnu";
  else {
    const ep = Number(statut);
    if (!ep) throw new Error(`Statut invalide ${statut} : ${title}`);
    ch.status = "Mort";
    if (first !== null && ep > first) ch.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: epLabel(ep) }];
  }

  ch.firstAppearance = first === null ? MOVIE : epLabel(first);
  ch.role = role;
  ch.effect = effet;
  ch.spell = sort;
  ch.difficulty = difficulty;
  characters.push(ch);
}

// Persos sans image retirés (règle de Vanix)
const withImage = characters.filter((ch) => existsSync(join(imgDir, `${ch.id}.webp`)));
const removed = characters.filter((ch) => !withImage.includes(ch)).map((c) => c.name);

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme d'après le wiki ; « Aucun » pour les démons et esprits sans genre connu." },
  species: { header: "Espèce", fonction: "Multivalue", columnWidth: "small", description: "Humain, Elfe, Démon, Esprit ou Nain (Charmy est mi-humaine, mi-naine)." },
  kingdom: {
    header: "Royaume",
    fonction: "Classique",
    description: "Royaume d'origine : Clover, Diamond, Spade, Heart, Forêt des Sorcières, Hino ou Outre-monde (démons). Sans spoiler : une origine révélée plus tard n'apparaît qu'une fois l'épisode coché.",
  },
  socialClass: {
    header: "Classe sociale",
    fonction: "Classique",
    description: "Royauté, Noblesse, Roturier ou Paysan (régions oubliées), d'après le wiki. « Aucun » pour les étrangers, elfes et démons sans classe connue.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Compagnies de Chevaliers-Mages (Taureau Noir, Aube d'Or…), Chevaliers Royaux, Œil Maléfique du Crépuscule, Triade Sombre, etc. Orange si une affiliation est commune. Sans spoiler : une affiliation s'ajoute seulement une fois l'épisode coché.",
  },
  attribute: {
    header: "Attribut magique",
    fonction: "Multivalue",
    description: "Attribut(s) magique(s) de naissance (Feu, Eau, Vent, Anti-magie…). « Aucun » si le personnage n'utilise pas de magie à l'écran.",
  },
  clover: {
    header: "Trèfle",
    fonction: "Classique",
    columnWidth: "small",
    description: "Trèfle du grimoire : trois, quatre ou cinq feuilles. « Aucun » sans grimoire (enfants, démons, esprits, non-mages).",
  },
  age: { header: "Âge", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Âge à la 1ʳᵉ apparition d'après le wiki. « ? » si inconnu, affiché sans flèche." },
  height: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en centimètres d'après le wiki. « ? » si inconnue, affichée sans flèche." },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant, Mort ou Inconnu, d'après l'anime. Sans spoiler : le statut affiché est celui connu au dernier épisode coché dans ta progression.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    nonChronologicalGroups: ["Film"],
    order,
    description: "Premier épisode de l'anime où on voit le perso (flash-backs compris), groupé par arc. Sert à « Qu'as-tu déjà vu ? ». Les persos du film n'apparaissent que si tu coches le film.",
  },
  role: { header: "Rôle", fonction: "Indice", description: "Indice 1 : rôle ou rang, tel qu'on le connaît à sa 1ʳᵉ apparition.", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  effect: { header: "Effet de sa magie", fonction: "Indice", description: "Indice 2 : ce que fait sa magie, sans le nom de l'attribut.", hint: { prompt: "Effet de sa magie", icon: "FaMagic", order: 2 } },
  spell: { header: "Sort", fonction: "Indice", description: "Indice 3 : nom d'un de ses sorts (VF du wiki FR si elle existe).", hint: { prompt: "Sort", icon: "FaBook", order: 3 } },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
    description: "Facilité à deviner le personnage (nombre d'épisodes où il apparaît).",
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Noms anglais (wiki EN) et surnoms (recherche uniquement)." },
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
  id: "black-clover",
  name: "Black Clover",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: withImage.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${withImage.length} personnages écrits dans data/black-clover.json`);
if (removed.length) console.log(`${removed.length} sans image retirés : ${removed.join(", ")}`);
