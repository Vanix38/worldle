#!/usr/bin/env node
/**
 * Construit data/hells-paradise.json (Hell's Paradise / Jigokuraku, anime : S1 ép. 1–13 + S2 ép. 14–25).
 * Règles de Vanix : persos vus à l'écran dans l'anime (flashbacks compris), pas les simples mentions,
 * pas de perso sans image (public/universes/hells-paradise/characters/<id>.webp).
 *
 * Source : scripts/hells-paradise/roster.txt (écrit à la main d'après jigokuraku.fandom.com :
 * « Characters in Order of Appearance » des 25 épisodes, infobox (taille, élément),
 * résumés des épisodes pour les morts).
 * Usage : node scripts/hells-paradise/build-hells-paradise.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "hells-paradise.json");
const IMG = path.join(ROOT, "public", "universes", "hells-paradise", "characters");
const LAST = 25;

const ep = (n) => `Épisode ${n}`;
const order = {
  "Saison 1": Array.from({ length: 13 }, (_, i) => ep(i + 1)),
  "Saison 2": Array.from({ length: 12 }, (_, i) => ep(i + 14)),
};

const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 14) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, race, affiliation, element, size, first, death, difficulty, role, link, ability] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= LAST)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    race,
    affiliation: list(affiliation),
    element,
    size: size === "?" ? "?" : Number(size),
    firstAppearance: ep(n),
    status: death === "" ? "Vivant" : death === "?" ? "Inconnu" : "Mort",
    role,
    link,
    ability,
    difficulty,
  };
  if (death && death !== "avant" && death !== "?") {
    const d = Number(death);
    if (!(d >= n && d <= LAST)) throw new Error(`${id} : épisode de mort invalide (${death})`);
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
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme, ou « Les deux » pour les Tensen qui changent de sexe." },
  race: { header: "Race", fonction: "Classique", columnWidth: "small", description: "Humain, Tensen, Dōshi ou Hōko (homme-arbre)." },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Clan Yamada (bourreaux), Condamnés, Iwagakure, Seigneur Tensen, Shogunat, Frères Aza, Sanka… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  element: {
    header: "Élément",
    fonction: "Classique",
    columnWidth: "small",
    description: "Élément du Tao (Wu Xing) d'après le wiki : Bois, Feu, Terre, Métal ou Eau ; « Inconnu » sinon.",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm d'après le wiki ; « ? » si inconnue ou variable (Tensen)." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime où le perso apparaît, flashbacks compris (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant, Mort ou Inconnu à la fin de la saison 2. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  link: { header: "Lien", fonction: "Indice", hint: { prompt: "Lien avec l'histoire", icon: "FaLink", order: 2 } },
  ability: { header: "Capacité", fonction: "Indice", hint: { prompt: "Capacité ou technique", icon: "FaBolt", order: 3 } },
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
  id: "hells-paradise",
  name: "Hell's Paradise",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
