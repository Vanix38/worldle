#!/usr/bin/env node
/**
 * Construit data/vinland-saga.json (Vinland Saga, anime saisons 1 et 2 : 48 épisodes).
 * Règles de Vanix : persos vus à l'écran dans l'anime, pas les simples mentions,
 * pas de perso sans image (public/universes/vinland-saga/characters/<id>.webp).
 *
 * Source : scripts/vinland-saga/roster.txt (écrit à la main d'après vinlandsaga.fandom.com :
 * listes « Characters in order of appearance » des épisodes, infobox « animedebut »,
 * résumés des épisodes pour les morts). Images : portraits anime MyAnimeList / AniList / wiki.
 * Usage : node scripts/vinland-saga/build-vinland-saga.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "vinland-saga.json");
const IMG = path.join(ROOT, "public", "universes", "vinland-saga", "characters");

const ep = (n) => `Épisode ${n}`;
const order = {
  "Saison 1 (Prologue, la guerre)": Array.from({ length: 24 }, (_, i) => ep(i + 1)),
  "Saison 2 (La ferme de Ketil)": Array.from({ length: 24 }, (_, i) => ep(i + 25)),
};

const ARCS = [
  ["Islande", 1, 4],
  ["La bande d'Askeladd", 5, 7],
  ["Le pont de Londres", 8, 9],
  ["L'escorte du prince Canute", 10, 21],
  ["Gainsborough", 22, 24],
  ["L'esclavage", 25, 33],
  ["Gardar et Arnheid", 34, 41],
  ["La bataille de la ferme", 42, 48],
];
const arcOf = (n) => ARCS.find(([, a, b]) => a <= n && n <= b)[0];
const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};
/** « A>B@25>C@47 » → { value: C, timeline: [{value: A}, {value: B, from: Épisode 25}, …] } */
const timeline = (spec) => {
  const parts = spec.split(">");
  if (parts.length === 1) return { value: parts[0] };
  const steps = [{ value: parts[0] }];
  for (const p of parts.slice(1)) {
    const [v, from] = p.split("@");
    steps.push({ value: v, from: ep(Number(from)) });
  }
  return { value: steps.at(-1).value, timeline: steps };
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 13) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, origin, affiliation, condition, size, first, death, difficulty, role, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= 48)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const cond = timeline(condition);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    origin: list(origin),
    affiliation: list(affiliation),
    condition: cond.value,
    size: size ? Number(size) : "?",
    firstAppearance: ep(n),
    status: death !== "" ? "Mort" : "Vivant",
    role,
    link,
    arc: arcOf(n),
    difficulty,
  };
  if (cond.timeline) c.conditionTimeline = cond.timeline;
  const d = death === "" ? null : Number(death);
  if (d !== null && d !== 0 && d < n) throw new Error(`${id} : mort avant la 1re apparition`);
  if (d !== null && d > n) c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ep(d) }];
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  origin: {
    header: "Origine",
    fonction: "Multivalue",
    columnWidth: "medium",
    description: "Peuple d'origine : Danois, Islandais, Anglais, Gallois, Norvégien, Groenlandais, Franc… Orange si une origine est commune.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Bande d'Askeladd, Jomsvikings, Armée danoise, Famille royale danoise, Garde de Canute, Famille de Thors, Village islandais, Ferme de Ketil, Invités (gardes de la ferme), Royaume d'Angleterre… Orange si une affiliation est commune.",
  },
  condition: {
    header: "Condition",
    fonction: "Classique",
    columnWidth: "medium",
    description:
      "Royauté, Noblesse, Guerrier, Clergé, Libre ou Esclave. Sans spoiler : un changement (ex. devenir esclave) n'apparaît qu'une fois l'épisode coché dans ta progression.",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm d'après le guide officiel (wiki) ; « ? » si inconnue." },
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
    return v !== undefined && v !== "" && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const data = {
  id: "vinland-saga",
  name: "Vinland Saga",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
