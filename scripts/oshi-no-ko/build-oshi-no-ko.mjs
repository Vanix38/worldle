#!/usr/bin/env node
/**
 * Construit data/oshi-no-ko.json (Oshi no Ko, anime : saisons 1 à 3 = épisodes 1 à 35).
 * Règles de Vanix : persos nommés vus à l'écran dans l'anime (pas les simples mentions ni les
 * caméos floutés du générique), pas de perso sans image (public/universes/oshi-no-ko/characters/<id>.webp).
 *
 * Source : scripts/oshi-no-ko/roster.txt (écrit à la main d'après oshinoko.fandom.com :
 * listes « Characters » des pages d'épisode, infobox des persos, page Characters/Minor).
 * Usage : node scripts/oshi-no-ko/build-oshi-no-ko.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "oshi-no-ko.json");
const IMG = path.join(ROOT, "public", "universes", "oshi-no-ko", "characters");

const LAST = 35;
const ep = (n) => `Épisode ${n}`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => ep(a + i));
const order = {
  "Saison 1": range(1, 11),
  "Saison 2": range(12, 24),
  "Saison 3": range(25, LAST),
};

const ARCS = [
  ["Enfance", 1, 1],
  ["Show-business", 2, 5],
  ["Téléréalité", 6, 9],
  ["Premier concert", 10, 11],
  ["Pièce 2.5D (Tokyo Blade)", 12, 20],
  ["Vie privée", 21, 24],
  ["Têtes d'affiche (Dig Deep!)", 25, 31],
  ["Scandale", 32, 33],
  ["Film", 34, LAST],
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
  const [id, name, aliases, gender, hair, profession, affiliation, projects, size, first, status, difficulty, role, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= LAST)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    hair,
    profession: list(profession),
    affiliation: list(affiliation),
    projects: list(projects),
    size: size === "?" ? "?" : Number(size),
    firstAppearance: ep(n),
    role,
    link,
    arc: arcOf(n),
    difficulty,
  };
  // Statut : « Vivant », « Mort », « Réincarné », ou timeline « A>B@ép » (B révélé à partir de l'épisode).
  const m = status.match(/^(.+)>(.+)@(\d+)$/);
  if (m) {
    if (Number(m[3]) <= n) throw new Error(`${id} : changement de statut avant/à la 1re apparition`);
    c.status = m[2];
    c.statusTimeline = [{ value: m[1] }, { value: m[2], from: ep(Number(m[3])) }];
  } else c.status = status;
  if (!["Vivant", "Mort", "Réincarné"].includes(c.status)) throw new Error(`${id} : statut ${c.status}`);
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  hair: {
    header: "Cheveux",
    fonction: "Classique",
    columnWidth: "medium",
    description: "Couleur de cheveux dans l'anime (« Inconnu » si toujours cachés : masque, bonnet, capuche).",
  },
  profession: {
    header: "Métier",
    fonction: "Multivalue",
    description:
      "Idole, Comédien (acteur ou actrice), Mannequin, Créateur de contenu, Réalisateur, Producteur, Manager, Mangaka… Orange si un métier est commun.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Agence, troupe ou groupe : Ichigo Production, B-Komachi (1ʳᵉ génération ou nouveau), Compagnie Lala Lai, Sonic Stage Productions, Lycée Youtou… « Aucune » sinon.",
  },
  projects: {
    header: "Projets",
    fonction: "Multivalue",
    description:
      "Œuvres dans l'anime auxquelles le perso participe (acteur, auteur ou équipe) : Sweet Today, LoveforReal, Tokyo Blade, Dig Deep! One Chance. « Aucun » sinon.",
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
    description:
      "Vivant, Mort ou Réincarné. Sans spoiler : un changement n'apparaît qu'une fois l'épisode où il est révélé coché dans ta progression.",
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
  id: "oshi-no-ko",
  name: "Oshi no Ko",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
