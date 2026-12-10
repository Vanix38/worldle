#!/usr/bin/env node
/**
 * Construit data/haikyu.json (Haikyu!!, anime seulement : saisons 1 à 4 (85 épisodes),
 * OAV et film récap ; règle de Vanix : persos vus dans l'anime, pas les simples mentions,
 * pas de perso sans image).
 *
 * Sources (dans scripts/haikyu/) :
 *  - roster.txt     : une ligne par perso, écrite à la main (noms, équipe, poste, année, indices)
 *  - wiki-data.json : taille (cm, avril 2012), numéro de maillot au lycée et 1re apparition,
 *                     extraits de haikyuu.fandom.com (listes « Debut / Appearances » des pages
 *                     d'épisode + champ « dia » de l'infobox)
 *
 * Usage : node scripts/haikyu/build-haikyu.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "haikyu.json");
const IMG_DIR = path.join(ROOT, "public", "universes", "haikyu", "characters");

const EPISODES = { 1: 25, 2: 25, 3: 10, 4: 25 };
const ep = (s, n) => `Saison ${s}, ép. ${n}`;
const EXTRAS = [
  "OAV : L'arrivée de Lev Haiba",
  "OAV : Contre les mauvaises notes",
  "Film : Talent and Sense (récap)",
  "OAV : Terre contre air",
  "OAV : Le chemin de la balle",
];
const EXTRA_GROUP = "OAV et films";
const order = {};
for (const [s, n] of Object.entries(EPISODES)) order[`Saison ${s}`] = Array.from({ length: n }, (_, i) => ep(s, i + 1));
order[EXTRA_GROUP] = EXTRAS;
const flatOrder = Object.values(order).flat();

// Arc (indice 3) d'après la 1re apparition
const ARCS = [
  ["Débuts à Karasuno", 1, 1, 10],
  ["Match amical contre Nekoma", 1, 11, 13],
  ["Tournoi Interhigh", 1, 14, 25],
  ["Camp d'entraînement à Tokyo", 2, 1, 12],
  ["Qualifications du tournoi de printemps", 2, 13, 25],
  ["Finale contre Shiratorizawa", 3, 1, 10],
  ["Camps d'entraînement d'hiver", 4, 1, 9],
  ["Tournoi national de printemps", 4, 10, 25],
];
const arcOf = (label) => {
  const m = label.match(/^Saison (\d), ép\. (\d+)$/);
  if (!m) return label.startsWith("OAV") ? "Épisode spécial (OAV)" : "Film récapitulatif";
  const s = Number(m[1]);
  const e = Number(m[2]);
  return ARCS.find(([, ss, a, b]) => ss === s && a <= e && e <= b)[0];
};

const YEARS = ["Primaire", "Collège", "1ʳᵉ année", "2ᵉ année", "3ᵉ année", "Adulte"];
const DIFFICULTIES = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"];

const wiki = JSON.parse(fs.readFileSync(path.join(DIR, "wiki-data.json"), "utf8"));
const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 11) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, team, position, year, prefecture, role, strength, difficulty] = f;
  const w = wiki[id];
  if (!w) throw new Error(`${id} : absent de wiki-data.json`);
  if (!fs.existsSync(path.join(IMG_DIR, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  if (!YEARS.includes(year)) throw new Error(`${id} : année inconnue (${year})`);
  if (!DIFFICULTIES.includes(difficulty)) throw new Error(`${id} : difficulté inconnue (${difficulty})`);
  if (!flatOrder.includes(w.first)) throw new Error(`${id} : 1re apparition inconnue (${w.first})`);
  characters.push({
    id,
    name,
    aliases: [...new Set([w.page, ...aliases.split(",")].map((s) => s.trim()))].filter((a) => a && a !== name),
    gender,
    team,
    position,
    year,
    number: w.number ?? "?",
    size: w.height ?? "?",
    prefecture,
    firstAppearance: w.first,
    role,
    strength,
    arc: arcOf(w.first),
    difficulty,
  });
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small" },
  team: {
    header: "Équipe",
    fonction: "Classique",
    description:
      "Lycée (ou club) du perso pendant la série : Karasuno, Nekoma, Aoba Johsai, Shiratorizawa, Inarizaki… « Karasuno (filles) » pour l'équipe féminine, « Association du quartier » pour l'équipe des anciens. « Aucune » pour les familles, fans, journalistes…",
  },
  position: {
    header: "Poste",
    fonction: "Classique",
    columnWidth: "small",
    description:
      "Passeur, Ailier (attaquant de l'aile gauche), Pointu (aile droite), Central, Libéro, Serveur (remplaçant au service) ; sinon Entraîneur, Manager, Professeur ou Aucun.",
  },
  year: {
    header: "Année",
    fonction: "Comparaison",
    columnWidth: "small",
    description: "Classe en 2012 (début de la série) : Primaire, Collège, 1ʳᵉ/2ᵉ/3ᵉ année de lycée ou Adulte (flèche plus jeune/plus âgé).",
    order: YEARS,
  },
  number: {
    header: "Numéro",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Numéro de maillot au lycée pendant la série (premier tournoi de l'anime) ; « ? » pour les non-joueurs.",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm (avril 2012) d'après le wiki ; « ? » si inconnue." },
  prefecture: {
    header: "Préfecture",
    fonction: "Classique",
    description: "Préfecture du lycée (ou du domicile) : Miyagi, Tokyo, Hyōgo, Kanagawa… « Hors du Japon » pour les étrangers.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime où le perso apparaît (flèche avant/après). Quelques persos n'apparaissent que dans un OAV ou le film récapitulatif.",
    nonChronologicalGroups: [EXTRA_GROUP],
    order,
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  strength: { header: "Point fort", fonction: "Indice", hint: { prompt: "Point fort", icon: "FaBolt", order: 2 } },
  arc: {
    header: "Arc",
    fonction: "Indice",
    hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 },
    order: [...ARCS.map((a) => a[0]), "Épisode spécial (OAV)", "Film récapitulatif"],
  },
  difficulty: { header: "Difficulté", fonction: "Comparaison", columnWidth: "small", order: DIFFICULTIES },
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
  id: "haikyu",
  name: "Haikyu!!",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
