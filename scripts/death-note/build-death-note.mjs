#!/usr/bin/env node
/**
 * Construit data/death-note.json (Death Note, anime 2006 : 37 épisodes).
 * Règles de Vanix : persos vus à l'écran dans l'anime, pas les simples mentions,
 * pas de perso sans image (public/universes/death-note/characters/<id>.webp).
 *
 * Source : scripts/death-note/roster.txt (écrit à la main d'après deathnote.fandom.com :
 * catégorie « Anime characters », infobox « anime » = 1re apparition, synopsis des épisodes
 * pour les morts).
 * Usage : node scripts/death-note/build-death-note.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "death-note.json");
const IMG = path.join(ROOT, "public", "universes", "death-note", "characters");

const ep = (n) => `Épisode ${n}`;
const order = {
  "Première partie (Kira contre L)": Array.from({ length: 25 }, (_, i) => ep(i + 1)),
  "Seconde partie (Near et Mello)": Array.from({ length: 12 }, (_, i) => ep(i + 26)),
};
const flatOrder = Object.values(order).flat();

const ARCS = [
  ["Arc de Kira contre L", 1, 7],
  ["Arc du second Kira", 8, 16],
  ["Arc Yotsuba", 17, 25],
  ["Arc de Mello et de la Mafia", 26, 30],
  ["Arc de Mikami et Takada", 31, 37],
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
  if (f.length !== 14) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, species, affiliation, killer, eyes, size, first, death, difficulty, occupation, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= 37)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    species,
    affiliation: list(affiliation),
    deathNoteKiller: killer,
    shinigamiEyes: eyes,
    size: size === "?" ? "?" : Number(size),
    firstAppearance: ep(n),
    status: death ? "Mort" : "Vivant",
    occupation,
    link,
    arc: arcOf(n),
    difficulty,
  };
  if (death && Number(death) < n) throw new Error(`${id} : mort avant la 1re apparition`);
  if (death && Number(death) > n) c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ep(Number(death)) }];
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  species: { header: "Espèce", fonction: "Classique", columnWidth: "small", description: "Humain ou Shinigami (dieu de la mort)." },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Cellule d'enquête, Police japonaise, FBI, SPK, Wammy's House, Mafia, Groupe Yotsuba, Médias, Partisans de Kira, Famille Yagami, Royaume des Shinigami, Criminels… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  deathNoteKiller: {
    header: "Tueur au Death Note",
    fonction: "Classique",
    columnWidth: "medium",
    description: "Oui si le perso tue quelqu'un en écrivant son nom dans un Death Note dans l'anime.",
  },
  shinigamiEyes: {
    header: "Yeux de Shinigami",
    fonction: "Classique",
    columnWidth: "medium",
    description: "Oui si le perso voit le nom et la durée de vie des gens (Shinigami, ou humain qui a passé l'échange des yeux).",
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
    description: "Vivant ou Mort. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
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
  id: "death-note",
  name: "Death Note",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
