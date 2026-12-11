#!/usr/bin/env node
/**
 * Construit data/dr-stone.json (Dr. Stone, anime : saisons 1 à 4 = 94 épisodes + spécial « Ryusui »).
 * Règles de Vanix : persos vus à l'écran dans l'anime (pas les simples mentions),
 * pas de perso sans image (public/universes/dr-stone/characters/<id>.webp).
 *
 * Source : scripts/dr-stone/roster.txt (écrit à la main d'après dr-stone.fandom.com :
 * listes « Characters » des pages d'épisodes = 1re apparition, infobox = taille/nationalité/famille).
 * Images : python3 scripts/dr-stone/crop-images.py <raw>.
 * Usage : node scripts/dr-stone/build-dr-stone.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "dr-stone.json");
const IMG = path.join(ROOT, "public", "universes", "dr-stone", "characters");

const ep = (n) => `Épisode ${n}`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => ep(a + i));
const SPECIAL = "Spécial « Ryusui »";
const order = {
  "Saison 1": range(1, 24),
  "Saison 2 : Stone Wars": range(25, 35),
  "Épisode spécial": [SPECIAL],
  "Saison 3 : New World": range(36, 57),
  "Saison 4 : Science Future": range(58, 94),
};
const label = (v) => (v === "R" ? SPECIAL : ep(Number(v)));

const ARCS = [
  ["Arc du réveil", 1, 2],
  ["Arc contre Tsukasa", 3, 5],
  ["Arc du Royaume de la Science", 6, 13],
  ["Arc du Grand Tournoi", 14, 15],
  ["Arc des origines du village", 16, 17],
  ["Arc contre Hyoga", 18, 19],
  ["Arc des communications (Stone Wars)", 20, 35],
  ["Arc de l'ère des explorations", 36, 40],
  ["Arc de l'Île au trésor", 41, 55],
  ["Arc de la Nouvelle Amérique", 56, 69],
  ["Arc de l'Amérique du Sud", 70, 79],
  ["Arc du nouveau monde de pierre", 80, 82],
  ["Arc du tour du monde", 83, 87],
  ["Arc de la mission lunaire", 88, 94],
];
const arcOf = (v) => (v === "R" ? ARCS[6][0] : ARCS.find(([, a, b]) => a <= Number(v) && Number(v) <= b)[0]);
const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 15) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, species, era, nationality, affiliation, size, first, death, difficulty, occupation, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  if (!(first === "R" || (Number(first) >= 1 && Number(first) <= 94))) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    species,
    era,
    nationality: list(nationality),
    affiliation: list(affiliation),
    size: size === "?" ? "?" : Number(size),
    firstAppearance: label(first),
    status: death !== "" ? "Mort" : "Vivant",
    occupation,
    link,
    arc: arcOf(first),
    difficulty,
  };
  if (death !== "" && death !== "0") {
    if (!(Number(death) > Number(first))) throw new Error(`${id} : mort avant ou pendant la 1re apparition`);
    c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ep(Number(death)) }];
  }
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme, Inconnu (François) ou Aucun (Why-man)." },
  species: { header: "Espèce", fonction: "Classique", columnWidth: "small", description: "Humain, Chien (Chalk) ou Machine (Why-man)." },
  era: {
    header: "Naissance",
    fonction: "Classique",
    columnWidth: "medium",
    description: "Né avant la pétrification de l'humanité (réveillé ou astronaute de l'ISS) ou après, dans le monde de pierre.",
  },
  nationality: { header: "Nationalité", fonction: "Multivalue", columnWidth: "medium", description: "Japonaise, Américaine, Russe… Orange si une nationalité est commune." },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Royaume de la Science, Village d'Ishigami, Empire de Tsukasa, Royaume de la Pétrification, Colonie américaine, Groupe Nanami, Station spatiale internationale… (anciennes incluses). Orange si une affiliation est commune.",
  },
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
    description: "Vivant ou Mort (la pétrification ne compte pas). Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  occupation: { header: "Occupation", fonction: "Indice", hint: { prompt: "Occupation", icon: "FaUserTag", order: 1 } },
  link: { header: "Lien", fonction: "Indice", hint: { prompt: "Lien avec l'histoire", icon: "FaLink", order: 2 } },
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
  id: "dr-stone",
  name: "Dr. Stone",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
