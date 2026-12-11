#!/usr/bin/env node
/**
 * Construit data/the-promised-neverland.json (The Promised Neverland, MANGA : 181 chapitres).
 * Règles de Vanix : version manga uniquement (pas l'anime ni les one-shots / romans), persos vus
 * dans le manga (flashbacks et caméos compris, pas les simples mentions), pas de perso sans image
 * (public/universes/the-promised-neverland/characters/<id>.webp, dessin du manga).
 *
 * Source : scripts/the-promised-neverland/roster.txt (écrit à la main d'après yakusokunoneverland.fandom.com :
 * catégorie « Manga characters », infobox « Manga » = 1re apparition, pages des chapitres pour les morts).
 * Usage : node scripts/the-promised-neverland/build-the-promised-neverland.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const ID = "the-promised-neverland";
const OUT = path.join(ROOT, "data", `${ID}.json`);
const IMG = path.join(ROOT, "public", "universes", ID, "characters");

// Arcs du manga (découpage du wiki, noms FR).
const ARCS = [
  ["La vérité de Grace Field", 1, 9],
  ["L'évasion de Grace Field", 10, 37],
  ["La forêt promise", 38, 52],
  ["À la recherche de Minerva", 53, 74],
  ["La bataille de Goldy Pond", 75, 95],
  ["Cuvitidala", 96, 112],
  ["Le roi du Paradis", 113, 130],
  ["Les Sept Murs", 131, 145],
  ["La bataille de la capitale", 146, 159],
  ["Retour à Grace Field", 160, 178],
  ["Le monde des humains", 179, 181],
];
const ch = (n) => `Chapitre ${n}`;
const order = Object.fromEntries(ARCS.map(([name, a, b]) => [name, Array.from({ length: b - a + 1 }, (_, i) => ch(a + i))]));
const arcOf = (n) => ARCS.find(([, a, b]) => a <= n && n <= b)[0];
const list = (v) => {
  const a = v.split(";").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|").map((s) => s.trim());
  if (f.length !== 14) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, species, origin, affiliation, size, first, death, difficulty, role, link] = f;
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const n = Number(first);
  if (!(n >= 1 && n <= 181)) throw new Error(`${id} : 1re apparition invalide (${first})`);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(";").map((s) => s.trim()).filter((a) => a && a !== name) : [],
    gender,
    species,
    origin,
    affiliation: list(affiliation),
    size: size === "?" ? "?" : Number(size),
    firstAppearance: ch(n),
    status: death ? "Mort" : "Vivant",
    role,
    link,
    arc: arcOf(n),
    difficulty,
  };
  if (death.includes(">")) {
    // Cru mort puis réapparu vivant (Leuvis).
    const [d, back] = death.split(">").map(Number);
    if (!(n < d && d < back)) throw new Error(`${id} : chronologie de statut invalide`);
    c.status = "Vivant";
    c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ch(d) }, { value: "Vivant", from: ch(back) }];
  } else if (death) {
    const d = Number(death);
    if (d < n) throw new Error(`${id} : mort avant la 1re apparition`);
    if (d > n) c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: ch(d) }];
  }
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme ou Inconnu." },
  species: { header: "Espèce", fonction: "Classique", columnWidth: "small", description: "Humain ou Démon." },
  origin: {
    header: "Origine",
    fonction: "Classique",
    columnWidth: "medium",
    description:
      "Ferme ou monde d'origine : Grace Field, Glory Bell, Grand Valley, Goodwill Ridge, Ferme premium, Ferme industrielle, Monde des démons ou Monde des humains.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Évadés de Grace Field, Personnel de Grace Field, Résistance de Goldy Pond, Refuge B06-32, Lambda 7214, Paradis (le groupe de Norman), Braconniers, Famille royale, Cinq familles régentes, Clan Geelan, Hérétiques, Clan Ratri… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm au début de l'histoire (2045) d'après le wiki ; « ? » si inconnue." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier chapitre du manga où le perso apparaît, flashbacks et caméos compris (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort. Sans spoiler : une mort n'apparaît qu'une fois le chapitre où elle arrive coché dans ta progression.",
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
  id: ID,
  name: "The Promised Neverland",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
