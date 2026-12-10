#!/usr/bin/env node
/**
 * Construit data/jujutsu-kaisen.json (Jujutsu Kaisen, anime seulement : saison 1, film Jujutsu Kaisen 0,
 * saison 2 et saison 3 « Le Jeu d'extermination » partie 1 ; règle de Vanix : seulement les persos vus
 * dans l'anime, pas ceux seulement mentionnés ni ceux sans image).
 *
 * Sources (dans scripts/jujutsu-kaisen/) :
 *  - roster.txt : une ligne par perso, écrite à la main (genre, espèce, affiliation, occupation, grade,
 *                 âge, taille, rôle = indice 1, technique = indice 2, épisode de la mort, difficulté)
 *  - wiki.tsv   : 1re apparition dans l'anime (champ debutanime du wiki), produit par extract-wiki.py
 *                 depuis le dump de jujutsu-kaisen.fandom.com
 * L'arc (indice 3) se déduit de l'épisode de la 1re apparition.
 *
 * Usage : node scripts/jujutsu-kaisen/build-jujutsu-kaisen.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "jujutsu-kaisen.json");

// --- Épisodes (numérotation absolue du wiki : S1 = 1-24, S2 = 25-47, S3 = 48-59) ------------------
const FILM = "Film Jujutsu Kaisen 0";
const SEASONS = [
  ["Saison 1", 1, 24],
  ["Saison 2", 25, 47],
  ["Saison 3", 48, 59],
];
const labelOf = (n) => {
  if (n === "Film") return FILM;
  const [s, a] = SEASONS.find(([, a, b]) => n >= a && n <= b) ?? [];
  if (!s) throw new Error(`Épisode hors périmètre : ${n}`);
  return `${s}, ép. ${n - a + 1}`;
};
const order = {};
for (const [s, a, b] of SEASONS) {
  order[s] = Array.from({ length: b - a + 1 }, (_, i) => labelOf(a + i));
  if (s === "Saison 1") order["Film Jujutsu Kaisen 0"] = [FILM];
}
const flatOrder = Object.values(order).flat();

// Arcs (noms de la VF Kana) : [premier, dernier épisode absolu] ; le film est un arc à lui seul
const ARCS = [
  ["Naissance de la Matrice", 1, 8],
  ["Petit Poisson et Retour de Bâton", 9, 13],
  ["Tournoi d'échange avec Kyoto", 14, 21],
  ["Instinct Grégaire", 22, 24],
  ["Jujutsu Kaisen 0", "Film", "Film"],
  ["Trésor Caché / Mort Prématurée", 25, 29],
  ["Drame de Shibuya", 30, 47],
  ["Traque Meurtrière", 48, 59],
];
const arcOf = (n) => ARCS.find(([, a, b]) => (n === "Film" ? a === "Film" : a !== "Film" && n >= a && n <= b))[0];

// 1re apparition imposée (le wiki compte l'apparition du corps utilisé par un autre)
const FIRST_OVERRIDES = {
  "suguru-geto": "Film", // ép. 5 et 8 = Kenjaku dans son corps ; le vrai Geto apparaît dans le film
};

// --- Données wiki ---------------------------------------------------------------------------
const wiki = {};
const lines = fs.readFileSync(path.join(DIR, "wiki.tsv"), "utf8").split("\n");
for (const line of lines.slice(1)) {
  if (!line.trim()) continue;
  const [page, ep] = line.split("\t");
  wiki[page] = ep === "Film" ? "Film" : Number(ep);
}

const num = (v) => {
  if (v === undefined || v === "" || v === "?") return "?";
  if (/^~?\d+$/.test(v)) return v.startsWith("~") ? v : Number(v);
  throw new Error(`Nombre invalide : ${v}`);
};
const split = (v) => (v ? v.split("/").map((s) => s.trim()).filter(Boolean) : []);
const multi = (v) => {
  const a = split(v);
  return a.length === 1 ? a[0] : a;
};
const rank = (n) => (n === "Film" ? 24.5 : n);

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 15) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, page, aliases, gender, species, affiliation, occupation, grade, age, size, role, technique, death, difficulty] = f;
  const firstEp = FIRST_OVERRIDES[id] ?? wiki[page];
  if (firstEp === undefined) throw new Error(`${id} : page « ${page} » absente de wiki.tsv`);
  const first = labelOf(firstEp);
  const c = {
    id,
    name,
    aliases: aliases ? aliases.split(",").map((s) => s.trim()).filter(Boolean) : [],
    gender,
    species: multi(species),
    affiliation: multi(affiliation),
    occupation,
    grade,
    age: num(age),
    size: num(size),
    firstAppearance: first,
    status: death ? "Mort" : "Vivant",
    role,
    technique,
    arc: arcOf(firstEp),
    difficulty,
  };
  if (death && death !== "début") {
    const d = death === "Film" ? "Film" : Number(death);
    if (d !== "Film" && !Number.isInteger(d)) throw new Error(`Mort inconnue pour ${id} : ${death}`);
    if (rank(d) < rank(firstEp)) throw new Error(`${id} : mort (${death}) avant la 1re apparition (${firstEp})`);
    if (rank(d) > rank(firstEp)) c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: labelOf(d) }];
  }
  characters.push(c);
}

const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const GRADES = ["Classe S", "Classe 1 spéciale", "Classe 1", "Semi-classe 1", "Classe 2", "Semi-classe 2", "Classe 3", "Classe 4", "Aucun"];
for (const c of characters) if (!GRADES.includes(c.grade)) throw new Error(`${c.id} : grade inconnu ${c.grade}`);

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme ou Inconnu." },
  species: {
    header: "Espèce",
    fonction: "Multivalue",
    columnWidth: "small",
    description: "Humain, Fléau, Fœtus maudit (Peintures de la Mort), Cadavre maudit (poupées vivantes) ; « Réincarné » s'ajoute pour un exorciste du passé revenu dans un corps d'aujourd'hui. Orange si une espèce est commune.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "École d'exorcisme de Tokyo ou de Kyoto, clans (Zenin, Gojo, Kamo, Inumaki), Alliance de Kenjaku (fléaux et exorcistes renégats alliés), Faction de Geto, Jeu d'extermination (joueurs)… « Aucune » sinon. Orange si une affiliation est commune.",
  },
  occupation: {
    header: "Occupation",
    fonction: "Classique",
    description: "Élève exorciste, Exorciste, Professeur, Directeur, Assistant, Médecin, Exorciste renégat, Fléau, Civil…",
  },
  grade: {
    header: "Grade",
    fonction: "Classique",
    columnWidth: "small",
    description: "Grade d'exorciste ou de fléau (Classe S, Classe 1 spéciale, Classe 1, Semi-classe 1, Classe 2, Semi-classe 2, Classe 3, Classe 4). « Aucun » si pas de grade connu.",
  },
  age: { header: "Âge", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Âge à sa 1ʳᵉ apparition d'après le wiki ; « ? » si inconnu." },
  size: { header: "Taille", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en cm d'après le wiki ; « ? » si inconnue, « ~ » si approximative." },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime (ou le film Jujutsu Kaisen 0) où le perso apparaît (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort dans l'anime. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  technique: { header: "Technique", fonction: "Indice", hint: { prompt: "Technique", icon: "FaBolt", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: ARCS.map((a) => a[0]) },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
  },
  aliases: { header: "Alias", fonction: "Recherche" },
};

// Seulement les persos qui ont une image (règle de Vanix : persos mineurs sans image retirés)
const IMG_DIR = path.join(ROOT, "public", "universes", "jujutsu-kaisen", "characters");
const withImage = fs.existsSync(IMG_DIR)
  ? characters.filter((c) => fs.existsSync(path.join(IMG_DIR, `${c.id}.webp`)))
  : characters;
const dropped = characters.filter((c) => !withImage.includes(c));
if (dropped.length) console.log(`Sans image (retirés) : ${dropped.map((c) => c.id).join(", ")}`);

const prevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = withImage.filter((c) => {
    const v = c[key];
    return v !== undefined && v !== "" && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[key] = Math.round((filled / withImage.length) * 1000) / 1000;
}

const data = {
  id: "jujutsu-kaisen",
  name: "Jujutsu Kaisen",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: withImage.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${withImage.length} persos → ${path.relative(ROOT, OUT)}`);
