#!/usr/bin/env node
/**
 * Construit data/spy-family.json (Spy × Family : anime saisons 1 à 3 = 50 épisodes + film Code: White).
 * Règles de Vanix : persos vus à l'écran (pas les simples mentions ni les persos imaginés/en photo),
 * persos nommés seulement (sauf les parents de Loid), pas de perso sans image
 * (public/universes/spy-family/characters/<id>.webp).
 *
 * Source : scripts/spy-family/roster.txt, écrit à la main d'après spy-x-family.fandom.com
 * (section « Characters » de chaque épisode : {{Card|…|debut/death/ment…}}, infobox des persos,
 * « List of Characters/Minor »).
 * Usage : node scripts/spy-family/build-spy-family.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "spy-family.json");
const IMG = path.join(ROOT, "public", "universes", "spy-family", "characters");

const FILM = "Film Code: White";
/** Numéro d'épisode global (1–50, comme sur le wiki) → libellé « Saison N, ép. X ». */
const SEASONS = [
  [1, 1, 25],
  [2, 26, 37],
  [3, 38, 50],
];
const label = (v) => {
  if (v === "F") return FILM;
  const n = Number(v);
  const s = SEASONS.find(([, a, b]) => a <= n && n <= b);
  if (!s) throw new Error(`Épisode invalide : ${v}`);
  return `Saison ${s[0]}, ép. ${n - s[1] + 1}`;
};
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => label(a + i));
const order = {
  "Saison 1": range(1, 25),
  "Saison 2": range(26, 37),
  Film: [FILM],
  "Saison 3": range(38, 50),
};
const flat = Object.values(order).flat();
const rank = (v) => flat.indexOf(label(v));

/** Arcs du wiki (champ « Arc » des épisodes), traduits. */
const ARCS = [
  ["Formation de la famille", 1, 2],
  ["Entretien d'admission", 3, 5],
  ["Rentrée à Eden", 6, 7],
  ["Police secrète", 8, 9],
  ["Première Stella", 10, 12],
  ["Complot des chiens", 13, 15],
  ["Examens de mi-trimestre", 16, 19],
  ["Tournoi de Campbelldon", 20, 24],
  ["Réception des Imperial Scholars", 25, 29],
  ["Croisière", 30, 35],
  ["Passé de Loid", 36, 41],
  ["Plans d'amitié", 42, 43],
  ["Bus détourné", 44, 47],
  ["Affaire Wheeler", 48, 50],
];
const arcOf = (v) => (v === "F" ? FILM : ARCS.find(([, a, b]) => a <= Number(v) && Number(v) <= b)[0]);
const arcOrder = [...ARCS.slice(0, 10).map((a) => a[0]), FILM, ...ARCS.slice(10).map((a) => a[0])];
const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 14) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, species, country, affiliation, age, first, death, status, difficulty, occupation, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    species,
    country,
    affiliation: list(affiliation),
    ageGroup: age,
    firstAppearance: label(first),
    status: death ? "Mort" : status,
    occupation,
    link,
    arc: arcOf(first),
    difficulty,
  };
  if (!["Vivant", "Mort", "Inconnu"].includes(c.status)) throw new Error(`${id} : statut ${c.status}`);
  if (death && rank(death) < rank(first)) throw new Error(`${id} : mort avant la 1re apparition`);
  if (death && rank(death) > rank(first)) c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: label(death) }];
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  species: { header: "Espèce", fonction: "Classique", columnWidth: "small", description: "Humain, Chien, Chat ou Manchot." },
  country: {
    header: "Pays",
    fonction: "Classique",
    columnWidth: "small",
    description: "Westalis (l'Ouest) ou Ostania (l'Est), d'après le camp du perso ; « Fiction (Spy Wars) » pour le héros du dessin animé.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Famille Forger, WISE, Garden, SSS (police secrète), Mairie de Berlint, Académie Eden, Famille Desmond, Famille Blackbell, Red Circus, armées… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  ageGroup: {
    header: "Âge",
    fonction: "Comparaison",
    columnWidth: "small",
    description: "Tranche d'âge (flèche plus jeune / plus vieux) ; « Inconnu » pour les animaux.",
    order: ["Enfant", "Adolescent", "Adulte", "Senior"],
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime (ou le film Code: White, sorti entre les saisons 2 et 3) où le perso apparaît.",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant, Mort ou Inconnu. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  occupation: { header: "Occupation", fonction: "Indice", hint: { prompt: "Occupation", icon: "FaUserTag", order: 1 } },
  link: { header: "Lien", fonction: "Indice", hint: { prompt: "Lien avec l'histoire", icon: "FaLink", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: arcOrder },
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
  id: "spy-family",
  name: "Spy × Family",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
