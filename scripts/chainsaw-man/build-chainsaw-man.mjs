#!/usr/bin/env node
/**
 * Construit data/chainsaw-man.json (Chainsaw Man, anime seulement : saison 1 (12 épisodes)
 * + film « Chainsaw Man – The Movie : L'arc de Reze » ; règle de Vanix : persos vus dans l'anime,
 * pas les simples mentions, pas de perso sans image).
 *
 * Sources (dans scripts/chainsaw-man/) :
 *  - roster.txt     : une ligne par perso, écrite à la main (listes « Characters » des pages
 *                     d'épisode + distribution du film sur chainsaw-man.fandom.com)
 *  - wiki-data.json : taille (cm) et image de l'infobox, extraits du dump du wiki
 *
 * Colonne « 1ʳᵉ apparition » = épisode ou film (pilote « Qu'as-tu déjà vu ? »).
 * Usage : node scripts/chainsaw-man/build-chainsaw-man.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "chainsaw-man.json");

const FILM = "Film : L'arc de Reze";
const ep = (n) => `Épisode ${n}`;
const order = {
  "Saison 1": Array.from({ length: 12 }, (_, i) => ep(i + 1)),
  Film: [FILM],
};
const flatOrder = Object.values(order).flat();
const label = (v) => (v === "film" ? FILM : ep(Number(v)));

// Arc (indice 3) d'après l'épisode de la 1re apparition (arcs du wiki)
const ARCS = [
  ["Arc d'introduction", 1, 2],
  ["Arc du Démon-Chauve-Souris", 3, 4],
  ["Arc du Démon-Éternité", 5, 7],
  ["Arc de Samouraï Sword", 8, 12],
  ["Arc de Reze (film)", 13, 13],
];
const arcOf = (lab) => {
  const i = flatOrder.indexOf(lab) + 1;
  return ARCS.find(([, a, b]) => a <= i && i <= b)[0];
};

const wiki = JSON.parse(fs.readFileSync(path.join(DIR, "wiki-data.json"), "utf8"));
const split = (v) => (v ? v.split("/").map((s) => s.trim()).filter(Boolean) : []);
const multi = (v) => {
  const a = split(v);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 13) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, page, aliases, gender, species, affiliation, contract, first, death, role, power, difficulty] = f;
  const w = wiki[page];
  if (!w) throw new Error(`${id} : page wiki inconnue (${page})`);
  const firstLabel = label(first);
  if (!flatOrder.includes(firstLabel)) throw new Error(`${id} : 1re apparition inconnue (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(",").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    species,
    affiliation: multi(affiliation),
    contract: multi(contract),
    size: w.height ?? "?",
    firstAppearance: firstLabel,
    status: death ? "Mort" : "Vivant",
    role,
    power,
    arc: arcOf(firstLabel),
    difficulty,
  };
  if (death && death !== "début") {
    const from = label(death);
    if (flatOrder.indexOf(from) <= flatOrder.indexOf(firstLabel)) throw new Error(`${id} : mort avant/à la 1re apparition`);
    c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from }];
  }
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme ou Inconnu (la plupart des démons)." },
  species: {
    header: "Espèce",
    fonction: "Classique",
    columnWidth: "small",
    description: "Humain, Démon, Hominidémon (démon dans un cadavre humain), Hybride (humain qui se transforme) ou Chat.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Sécurité publique (4ᵉ section spéciale, 2ᵉ division de Tokyo, 1ʳᵉ division de Kyoto), Devil Hunters privés, Yakuza, Police, Union soviétique… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  contract: {
    header: "Contrat",
    fonction: "Multivalue",
    description: "Démons avec qui le perso a passé un contrat (Démon-Renard, Démon-Futur…). « Aucun » sinon. Orange si un contrat est commun.",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm d'après le wiki ; « ? » si inconnue." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime (ou le film) où le perso apparaît (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort. Sans spoiler : une mort n'apparaît qu'une fois l'épisode (ou le film) où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  power: { header: "Pouvoir", fonction: "Indice", hint: { prompt: "Pouvoir", icon: "FaBolt", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: ARCS.map((a) => a[0]) },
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
  id: "chainsaw-man",
  name: "Chainsaw Man",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
