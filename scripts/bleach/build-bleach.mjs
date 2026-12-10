#!/usr/bin/env node
/**
 * Construit data/bleach.json (Bleach, anime 2004-2012 + Thousand-Year Blood War + 4 films).
 *
 * Sources (dans scripts/bleach/) :
 * - roster.tsv : données écrites à la main (nom, race, affiliation, division, rang, statut, indices,
 *   difficulté), avec les étapes sans spoiler « valeur@épisode ».
 * - wiki-data.json : genre, taille, 1ʳᵉ apparition et nombre d'épisodes lus sur bleach.fandom.com
 *   (listes « Characters in Order of Appearance » des pages d'épisode + infobox), produit par extract-wiki.py.
 *
 * Usage : node scripts/bleach/build-bleach.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, "..", "..");
const OUT = join(ROOT, "data", "bleach.json");
const wiki = JSON.parse(readFileSync(join(DIR, "wiki-data.json"), "utf8"));

// Arcs de l'anime (numérotation du wiki : 366 épisodes + 50 épisodes de Thousand-Year Blood War)
const SERIES = "Bleach (2004-2012)";
const TYBW = "Thousand-Year Blood War";
const ARCS = [
  [SERIES, "Shinigami remplaçant", 1, 20],
  [SERIES, "Soul Society : l'infiltration", 21, 41],
  [SERIES, "Soul Society : le sauvetage", 42, 63],
  [SERIES, "Les Bount (filler)", 64, 91],
  [SERIES, "Les Bount à Soul Society (filler)", 92, 109],
  [SERIES, "Les Arrancar", 110, 143],
  [SERIES, "Hueco Mundo", 144, 167],
  [SERIES, "Le capitaine Amagai (filler)", 168, 189],
  [SERIES, "Hueco Mundo : la bataille de Las Noches", 190, 205],
  [SERIES, "Le passé : Turn Back the Pendulum", 206, 214],
  [SERIES, "La fausse Karakura", 215, 229],
  [SERIES, "Les Zanpakutō rebelles (filler)", 230, 255],
  [SERIES, "Les sabres-bêtes (filler)", 256, 265],
  [SERIES, "La fausse Karakura : la bataille contre Aizen", 266, 316],
  [SERIES, "L'invasion du Gotei 13 (filler)", 317, 342],
  [SERIES, "Le Shinigami remplaçant perdu (Fullbring)", 343, 366],
  [TYBW, "Partie 1 : The Blood Warfare", 367, 379],
  [TYBW, "Partie 2 : The Separation", 380, 392],
  [TYBW, "Partie 3 : The Conflict", 393, 406],
  [TYBW, "Partie 4 : The Calamity", 407, 416],
];
const LAST = 416;
const FILMS = "Films";
const MOVIES = {
  "Memories of Nobody": "Film 1 : Memories of Nobody",
  "The DiamondDust Rebellion": "Film 2 : The DiamondDust Rebellion",
  "Fade to Black": "Film 3 : Fade to Black",
  "The Hell Verse": "Film 4 : Hell Verse",
};
const epLabel = (n) => {
  if (!(n >= 1 && n <= LAST)) throw new Error(`Épisode inconnu : ${n}`);
  return `Épisode ${n}`;
};
const order = { [SERIES]: {}, [TYBW]: {}, [FILMS]: Object.values(MOVIES) };
for (const [group, name, a, b] of ARCS) {
  order[group][name] = [];
  for (let n = a; n <= b; n++) order[group][name].push(epLabel(n));
}

// Tailles corrigées à la main (le wiki donne d'abord une autre forme)
const HEIGHT_OVERRIDES = { Kon: 27 };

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
/** Étapes → valeur finale + timeline (les étapes avant ou à la 1ʳᵉ apparition fusionnent). */
function toTimeline(steps, first) {
  const kept = [];
  for (const s of steps) {
    if (first === null || s.ep <= first) kept[0] = { ep: 0, value: s.value };
    else kept.push(s);
  }
  const final = kept[kept.length - 1].value;
  const timeline =
    kept.length > 1 ? kept.map((s) => (s.ep ? { value: s.value, from: epLabel(s.ep) } : { value: s.value })) : null;
  return { final, timeline };
}

function autoDifficulty(n) {
  if (n >= 100) return "Très facile";
  if (n >= 40) return "Facile";
  if (n >= 15) return "Moyen";
  if (n >= 5) return "Difficile";
  return "Impossible";
}

const lines = readFileSync(join(DIR, "roster.tsv"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"));

const imgDir = join(ROOT, "public", "universes", "bleach", "characters");
const characters = [];
const ids = new Set();
for (const line of lines) {
  const c = line.split("\t");
  if (c.length !== 14) throw new Error(`Ligne invalide (${c.length} colonnes) : ${c[0]}`);
  const [title, id, name, aliases, genre, race, aff, div, rang, statut, role, pouvoir, lien, diff] = c;
  if (ids.has(id)) throw new Error(`id en double : ${id}`);
  ids.add(id);
  const w = wiki[title];
  if (!w) throw new Error(`Absent du wiki : ${title}`);
  const first = w.first ?? null; // null = film uniquement
  if (first === null && !MOVIES[w.movie]) throw new Error(`Ni épisode ni film : ${title}`);

  const ch = { id, name };
  const al = [...new Set([title.replace(/ \(Zanpakutō spirit\)$/, ""), ...aliases.split(";")].map((s) => s.trim()))].filter(
    (a) => a && a !== name,
  );
  if (al.length) ch.aliases = al;
  ch.gender = genre || ({ Male: "Homme", Female: "Femme" }[w.gender] ?? "Aucun");

  const set = (key, steps) => {
    const t = toTimeline(steps, first);
    ch[key] = t.final;
    if (t.timeline) ch[`${key}Timeline`] = t.timeline;
  };
  // race : « A,B@ép » cumulatif, ou « A>B@ép » quand la race change
  set("race", race.includes(">") ? sequence(race).map((s) => ({ ...s, value: list(s.value) })) : cumulative(race, "Inconnu"));
  set("affiliation", cumulative(aff, "Aucune"));
  set("division", sequence(div));
  set("rank", sequence(rang));
  ch.height = HEIGHT_OVERRIDES[title] ?? w.height ?? "?";

  if (statut === "V") ch.status = "Vivant";
  else if (statut === "D") ch.status = "Mort";
  else if (statut === "?") ch.status = "Inconnu";
  else {
    const ep = Number(statut);
    if (!ep) throw new Error(`Statut invalide ${statut} : ${title}`);
    ch.status = "Mort";
    if (first !== null && ep > first) ch.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: epLabel(ep) }];
  }

  ch.firstAppearance = first === null ? MOVIES[w.movie] : epLabel(first);
  ch.role = role;
  ch.power = pouvoir || "Aucun";
  ch.link = lien || "Aucun";
  ch.difficulty = diff || autoDifficulty(w.episodes);
  characters.push(ch);
}

// Persos sans image retirés (règle de Vanix)
const withImage = characters.filter((ch) => existsSync(join(imgDir, `${ch.id}.webp`)));
const removed = characters.filter((ch) => !withImage.includes(ch)).map((c) => c.name);

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme d'après le wiki ; « Aucun » pour les esprits et créatures sans genre." },
  race: {
    header: "Race",
    fonction: "Multivalue",
    columnWidth: "small",
    description:
      "Shinigami, Humain, Hollow, Arrancar, Quincy, Fullbringer, Bount, Âme (Plus et habitants du Rukongai), Âme modifiée, Esprit de Zanpakutō, Damné… Plusieurs races possibles (Visored = Shinigami + Hollow). Sans spoiler : une race révélée plus tard n'apparaît qu'une fois l'épisode coché.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Gotei 13, Armée d'Aizen, Wandenreich, Visored, Xcution, Bount, Division Zéro, Boutique Urahara, clans nobles et familles… Orange si une affiliation est commune. Sans spoiler : une affiliation s'ajoute seulement une fois l'épisode coché.",
  },
  division: {
    header: "Division",
    fonction: "Classique",
    columnWidth: "small",
    description: "Division du Gotei 13 (1ʳᵉ à 13ᵉ), y compris pour les anciens membres. « Aucune » hors du Gotei 13. Sans spoiler : un passé révélé plus tard n'apparaît qu'une fois l'épisode coché.",
  },
  rank: {
    header: "Rang",
    fonction: "Classique",
    columnWidth: "small",
    description: "Capitaine, Lieutenant, Officier, Membre (Gotei 13), Espada, Fracción, Arrancar, Sternritter, Garde royale… « Aucun » sans grade. Sans spoiler : suit la progression cochée.",
  },
  height: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en centimètres d'après le wiki (avant l'ellipse). « ? » si inconnue, affichée sans flèche." },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort, d'après l'anime. Sans spoiler : le statut affiché est celui connu au dernier épisode coché dans ta progression.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    nonChronologicalGroups: [FILMS],
    order,
    description:
      "Premier épisode de l'anime où on voit le perso (flash-backs compris), groupé par arc, fillers compris. Sert à « Qu'as-tu déjà vu ? ». Les persos des films n'apparaissent que si tu coches le film.",
  },
  role: { header: "Rôle", fonction: "Indice", description: "Indice 1 : qui est le perso, tel qu'on le découvre.", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  power: {
    header: "Pouvoir",
    fonction: "Indice",
    description: "Indice 2 : nom de son Zanpakutō, de sa Resurrección, de son Schrift, de son Fullbring ou de sa poupée.",
    hint: { prompt: "Pouvoir", icon: "FaMagic", order: 2 },
  },
  link: { header: "Lien", fonction: "Indice", description: "Indice 3 : un proche ou un allié du perso.", hint: { prompt: "Lien", icon: "FaUsers", order: 3 } },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
    description: "Facilité à deviner le personnage (nombre d'épisodes où il apparaît, ajusté à la main).",
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Noms du wiki anglais et surnoms (recherche uniquement)." },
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
  id: "bleach",
  name: "Bleach",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: withImage.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${withImage.length} personnages écrits dans data/bleach.json`);
if (removed.length) console.log(`${removed.length} sans image retirés : ${removed.join(", ")}`);
