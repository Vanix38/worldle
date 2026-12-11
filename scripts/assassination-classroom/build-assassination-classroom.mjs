#!/usr/bin/env node
/**
 * Construit data/assassination-classroom.json (Assassination Classroom, anime : saisons 1 et 2, 47 épisodes).
 * Règles de Vanix : persos vus à l'écran dans l'anime (pas les simples mentions, pas les persos
 * coupés de l'anime comme Kaho Tsuchiya, Kokona Tagawa ou Craig Hojo), pas de perso sans image
 * (public/universes/assassination-classroom/characters/<id>.webp).
 *
 * Source : scripts/assassination-classroom/roster.txt (écrit à la main d'après ansatsukyoshitsu.fandom.com :
 * infobox « debut-anime » + listes « Characters » des pages d'épisodes, taille de l'infobox).
 * Usage : node scripts/assassination-classroom/build-assassination-classroom.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "assassination-classroom.json");
const IMG = path.join(ROOT, "public", "universes", "assassination-classroom", "characters");

const ep = (n) => `Épisode ${n}`;
const order = {
  "Saison 1": Array.from({ length: 22 }, (_, i) => ep(i + 1)),
  "Saison 2": Array.from({ length: 25 }, (_, i) => ep(i + 23)),
};

const ARCS = [
  ["Rentrée de la classe 3-E", 1, 6],
  ["Voyage scolaire à Kyoto", 7, 8],
  ["Élèves transférés", 9, 11],
  ["Fin du premier trimestre", 12, 16],
  ["Vacances sur l'île", 17, 22],
  ["Rentrée d'automne et Dieu de la Mort", 23, 30],
  ["Festival et examens d'automne", 31, 35],
  ["Le passé de Koro-sensei", 36, 41],
  ["Remise des diplômes", 42, 47],
];
const arcOf = (n) => ARCS.find(([, a, b]) => a <= n && n <= b)[0];
const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 13) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, role, affiliation, hair, size, first, death, difficulty, skill, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= 47)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    role: list(role),
    affiliation: list(affiliation),
    hair,
    size: size === "?" ? "?" : Number(size),
    firstAppearance: ep(n),
    status: death !== "" ? "Mort" : "Vivant",
    skill,
    link,
    arc: arcOf(n),
    difficulty,
  };
  if (death && death !== "0") {
    const d = Number(death);
    if (d < n) throw new Error(`${id} : mort avant la 1re apparition`);
    if (d > n) c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ep(d) }];
  }
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme (Ritsu : avatar féminin)." },
  role: {
    header: "Rôle",
    fonction: "Multivalue",
    columnWidth: "medium",
    description: "Élève, Enseignant, Assassin, Agent du gouvernement, Scientifique, Parent, Civil, Voyou, Mascotte. Orange si un rôle est commun.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Classe 3-E, Bâtiment principal (collège Kunugigaoka), Cinq Virtuoses, Ministère de la Défense, Assassins à gages, Alliance de Shiro, Famille Shiota, Garderie Wakaba… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  hair: {
    header: "Cheveux",
    fonction: "Classique",
    columnWidth: "small",
    description: "Couleur des cheveux dans l'anime (« Chauve » ou « Aucun » pour Koro-sensei et Kunudon).",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm d'après le wiki ; « ? » si inconnue." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime où le perso apparaît (flèche avant/après). Épisodes 1 à 22 = saison 1, 23 à 47 = saison 2.",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  skill: { header: "Spécialité", fonction: "Indice", hint: { prompt: "Spécialité", icon: "FaCrosshairs", order: 1 } },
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
  id: "assassination-classroom",
  name: "Assassination Classroom",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
