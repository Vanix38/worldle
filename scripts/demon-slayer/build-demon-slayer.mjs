#!/usr/bin/env node
/**
 * Construit data/demon-slayer.json (Demon Slayer : Kimetsu no Yaiba, anime seulement :
 * saisons 1 à 4 + film Château infini partie 1 ; règle de Vanix, pas de persos du manga seul).
 *
 * Sources (dans scripts/demon-slayer/) :
 *  - roster.txt : une ligne par perso, écrite à la main (genre, espèce, affiliations, rang, souffle,
 *                 rôle = indice 1, technique = indice 2, arc ou épisode de la mort, difficulté)
 *  - wiki.csv   : id;âge;taille;1re apparition (libellé d'épisode), produit par extract-wiki.py
 *                 depuis les fiches de kimetsu-no-yaiba.fandom.com
 * L'arc (indice 3) se déduit de l'épisode de la 1re apparition.
 *
 * Colonne « 1ʳᵉ apparition » = épisode de l'anime (pilote « Qu'as-tu déjà vu ? »).
 *
 * Usage : node scripts/demon-slayer/build-demon-slayer.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "demon-slayer.json");

// --- Épisodes ------------------------------------------------------------------------------
const SEASONS = [
  ["Saison 1", "Saison 1", 26],
  ["Train de l'infini", "Train de l'infini", 7],
  ["Quartier des plaisirs", "Quartier des plaisirs", 11],
  ["Village des forgerons", "Village des forgerons", 11],
  ["Entraînement des Piliers", "Entraînement des Piliers", 8],
];
const FILM_IC1 = "Film Château infini, partie 1";
const ep = (prefix, n) => `${prefix}, ép. ${n}`;

const order = {};
for (const [group, prefix, count] of SEASONS) {
  order[group] = Array.from({ length: count }, (_, i) => ep(prefix, i + 1));
}
order["Château infini"] = [FILM_IC1];
const flatOrder = Object.values(order).flat();

// Arc (indice 3) → dernier épisode de l'arc (une mort n'est révélée qu'une fois l'arc fini)
const ARCS = {
  "Sélection finale": [ep("Saison 1", 1), ep("Saison 1", 5)],
  "Premières missions": [ep("Saison 1", 6), ep("Saison 1", 14)],
  "Mont Natagumo": [ep("Saison 1", 15), ep("Saison 1", 21)],
  "Procès et rééducation": [ep("Saison 1", 22), ep("Saison 1", 26)],
  "Train de l'infini": [ep("Train de l'infini", 1), ep("Train de l'infini", 7)],
  "Quartier des plaisirs": [ep("Quartier des plaisirs", 1), ep("Quartier des plaisirs", 11)],
  "Village des forgerons": [ep("Village des forgerons", 1), ep("Village des forgerons", 11)],
  "Entraînement des Piliers": [ep("Entraînement des Piliers", 1), ep("Entraînement des Piliers", 8)],
  "Château infini (film, partie 1)": [FILM_IC1, FILM_IC1],
};
const ARC_ORDER = Object.keys(ARCS);
function arcOf(label) {
  const i = flatOrder.indexOf(label);
  return ARC_ORDER.find((a) => flatOrder.indexOf(ARCS[a][0]) <= i && i <= flatOrder.indexOf(ARCS[a][1]));
}

// Changements sans spoiler (valeur au début → valeur à partir d'un épisode)
const VALUE_TIMELINES = {
  // Kaigaku : vu en pourfendeur dans un souvenir (saison 1), devenu Lune supérieure dans le film
  kaigaku: {
    species: ["Humain", "Démon", FILM_IC1],
    rank: ["Pourfendeur", "Lune supérieure", FILM_IC1],
    affiliation: ["Corps des pourfendeurs", "Douze Lunes démoniaques", FILM_IC1],
  },
  // Nakime : joueuse de biwa du château, promue Lune supérieure plus tard
  nakime: { rank: ["Démon", "Lune supérieure", FILM_IC1] },
};

// --- Données wiki ---------------------------------------------------------------------------
const wiki = {};
const wikiPath = path.join(DIR, "wiki.csv");
if (fs.existsSync(wikiPath)) {
  for (const line of fs.readFileSync(wikiPath, "utf8").split("\n").slice(1)) {
    if (!line.trim()) continue;
    const [id, age, size, first] = line.split(";");
    wiki[id] = { age, size, first };
  }
}
const num = (v) => {
  if (v === undefined || v === "" || v === "?") return "?";
  if (/^~?\d+$/.test(v)) return v.startsWith("~") ? v : Number(v);
  return "?";
};

const split = (v) => (v ? v.split("/").map((s) => s.trim()).filter(Boolean) : []);
const multi = (v) => {
  const a = split(v);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 14) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, , aliases, gender, species, affiliation, rank, breathing, role, technique, , death, difficulty] = f;
  const w = wiki[id] ?? {};
  const first = w.first;
  if (!first || !flatOrder.includes(first)) throw new Error(`${id} : 1re apparition absente ou inconnue dans wiki.csv (${first})`);
  const arcOfFirst = arcOf(first);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(",").map((s) => s.trim()).filter(Boolean) : [],
    gender,
    species: multi(species),
    affiliation: multi(affiliation),
    rank,
    breathing: multi(breathing),
    age: num(w.age),
    size: num(w.size),
    firstAppearance: first,
    status: death ? "Mort" : "Vivant",
    role,
    technique,
    arc: arcOfFirst,
    difficulty,
  };
  if (death && death !== "début") {
    const from = ARCS[death]?.[1] ?? (flatOrder.includes(death) ? death : null);
    if (!from) throw new Error(`Mort inconnue pour ${id} : ${death}`);
    if (flatOrder.indexOf(from) > flatOrder.indexOf(first)) {
      c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from }];
    }
  }
  for (const [key, [before, after, from]] of Object.entries(VALUE_TIMELINES[id] ?? {})) {
    c[key] = after;
    if (flatOrder.indexOf(from) > flatOrder.indexOf(first)) c[`${key}Timeline`] = [{ value: before }, { value: after, from }];
  }
  characters.push(c);
}

const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  species: {
    header: "Espèce",
    fonction: "Classique",
    columnWidth: "small",
    description: "Humain ou Démon.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Corps des pourfendeurs, Douze Lunes démoniaques, Domaine des papillons, Village des forgerons, familles (Kamado, Rengoku, Tokito, Ubuyashiki, famille araignée)… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  rank: {
    header: "Rang",
    fonction: "Classique",
    description: "Pilier, Ancien Pilier, Pourfendeur, Kakushi, Kunoichi, Forgeron, Maître, Lune supérieure, Lune inférieure, Démon, Roi des démons, Civil…",
  },
  breathing: {
    header: "Souffle",
    fonction: "Multivalue",
    description: "Style de souffle utilisé (Eau, Flamme, Tonnerre, Soleil…). « Aucun » pour ceux qui n'en utilisent pas. Orange si un souffle est commun.",
  },
  age: { header: "Âge", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Âge à sa 1ʳᵉ apparition d'après le wiki ; « ? » si inconnu." },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm d'après le wiki ; « ? » si inconnue." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime où le perso apparaît (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort. Sans spoiler : une mort n'apparaît qu'une fois l'arc où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  technique: { header: "Technique", fonction: "Indice", hint: { prompt: "Technique", icon: "FaBolt", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: ARC_ORDER },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
  },
  aliases: { header: "Alias", fonction: "Recherche" },
};

const prevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => {
    const v = c[key];
    return v !== undefined && v !== "" && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const data = {
  id: "demon-slayer",
  name: "Demon Slayer",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
