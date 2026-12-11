#!/usr/bin/env node
/**
 * Construit data/tokyo-revengers.json (Tokyo Revengers, anime S1–S4 : épisodes 1–60 diffusés au 10/12/2026).
 * Règles de Vanix : persos vus à l'écran dans l'anime, pas les simples mentions,
 * pas de perso sans image (public/universes/tokyo-revengers/characters/<id>.webp).
 *
 * Source : scripts/tokyo-revengers/roster.txt (écrit à la main d'après tokyorevengers.fandom.com).
 * Usage : node scripts/tokyo-revengers/build-tokyo-revengers.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "tokyo-revengers.json");
const IMG = path.join(ROOT, "public", "universes", "tokyo-revengers", "characters");
const LAST_EP = 60;

const ep = (n) => `Épisode ${n}`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => ep(a + i));
const order = {
  "Saison 1": range(1, 24),
  "Saison 2 : Christmas Showdown": range(25, 37),
  "Saison 3 : Tenjiku": range(38, 50),
  "Saison 4 : La Guerre des Trois Titans": range(51, LAST_EP),
};

const ARCS = [
  ["Arc Toman", 1, 5],
  ["Arc Moebius", 6, 12],
  ["Arc Valhalla (Bloody Halloween)", 13, 25],
  ["Arc Black Dragon (Christmas Showdown)", 26, 37],
  ["Arc Tenjiku", 38, 50],
  ["Arc Bonten", 51, 54],
  ["Arc des Trois Titans", 55, LAST_EP],
];
const arcOf = (n) => ARCS.find(([, a, b]) => a <= n && n <= b)[0];
const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};
const num = (v) => (v === "?" || v === "" ? "?" : Number(v));

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 13) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, gang, size, birth, blood, first, death, difficulty, role, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= LAST_EP)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    gang: list(gang),
    size: num(size),
    birthYear: num(birth),
    bloodType: blood === "?" ? "Inconnu" : blood,
    firstAppearance: ep(n),
    status: death ? "Mort" : "Vivant",
    role,
    link,
    arc: arcOf(n),
    difficulty,
  };
  if (death && death !== "-") {
    const d = Number(death);
    if (!(d > n && d <= LAST_EP)) throw new Error(`${id} : épisode de mort invalide`);
    c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ep(d) }];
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
  gang: {
    header: "Gang",
    fonction: "Multivalue",
    description:
      "Tous les gangs du perso dans l'anime : Toman, Moebius, Valhalla, Black Dragon (toutes générations), Tenjiku, S-62, Brahman, Rokuhara Tandai, Kanto Manji, Bonten (futur), bande de Mizo, bande de Kiyomasa… « Police » pour les policiers, « Aucun » sinon. Orange si un gang est commun.",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm (Character Book officiel) ; « ? » si inconnue." },
  birthYear: {
    header: "Naissance",
    fonction: "ComparaisonChiffre",
    columnWidth: "medium",
    description: "Année de naissance (Character Book officiel) ; « ? » si inconnue.",
  },
  bloodType: { header: "Sang", fonction: "Classique", columnWidth: "small", description: "Groupe sanguin (Character Book officiel) : A, B, O, AB ou Inconnu." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime où le perso apparaît, flash-backs compris (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description:
      "Vivant ou Mort dans le passé (2005–2008) ; les morts d'un futur effacé par un saut dans le temps ne comptent pas. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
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
    return v !== undefined && v !== "" && v !== "?" && v !== "Inconnu" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const data = {
  id: "tokyo-revengers",
  name: "Tokyo Revengers",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
