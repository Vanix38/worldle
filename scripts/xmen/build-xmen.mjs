#!/usr/bin/env node
/**
 * Construit data/xmen.json (X-Men : la série animée 1992-1997 + X-Men '97).
 *
 * Sources (dans scripts/xmen/) :
 *  - roster.txt            : une ligne par perso (nom VF, page du wiki Marvel, camp, affiliations, pouvoirs…)
 *  - wiki-apparitions.csv  : 1er épisode / nombre d'épisodes / genre, lus sur marvel.fandom.com
 *                            (sections « Appearing » des 95 pages d'épisodes, apparitions réelles seulement)
 *  - episodes.json         : clé d'épisode (A3.06 = 1992 S3E6, N1.05 = '97 S1E5) → titre
 *  - roles.txt             : rôle dans la série (indice 2), écrit à la main, sans jamais le nom du perso
 *
 * Usage : node scripts/xmen/build-xmen.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "xmen.json");

const episodes = JSON.parse(fs.readFileSync(path.join(DIR, "episodes.json"), "utf8"));

/** A3.06 → « 1992 S3E6 · Phoenix Saga - Part IV: The Starjammers » */
function episodeLabel(key) {
  const m = key.match(/^([AN])(\d)\.(\d+)$/);
  if (!m) throw new Error(`Clé d'épisode invalide : ${key}`);
  const [, serie, s, e] = m;
  const prefix = serie === "A" ? "1992" : "'97";
  return `${prefix} S${s}E${Number(e)} · ${episodes[key]}`;
}
function seriesName(key) {
  return key.startsWith("A") ? "X-Men (1992)" : "X-Men '97";
}
function seasonOf(key) {
  return Number(key.slice(1, 2));
}
function workLabel(key) {
  return `${seriesName(key)}, saison ${seasonOf(key)}`;
}

// --- Ordre des épisodes (groupé série → saison → épisodes) -------------------------------
const order = {};
for (const key of Object.keys(episodes).sort()) {
  const serie = seriesName(key);
  const season = `Saison ${seasonOf(key)}`;
  order[serie] ??= {};
  (order[serie][season] ??= []).push(episodeLabel(key));
}
const workOrder = Object.keys(episodes)
  .sort()
  .map(workLabel)
  .filter((v, i, a) => a.indexOf(v) === i);

// --- Données wiki ---------------------------------------------------------------------------
const wiki = {};
for (const line of fs.readFileSync(path.join(DIR, "wiki-apparitions.csv"), "utf8").split("\n")) {
  if (!line.trim()) continue;
  const [title, first, count, gender] = line.split(";");
  wiki[title] = { first, count: Number(count), gender };
}

// --- Morts (épisode, d'après les champs Death du wiki) --------------------------------------
// [clé épisode de la mort, clé épisode du retour éventuel]
const DEATHS = {
  gambit: ["N1.05", "N2.06"], // tué à Genosha, ramené par Apocalypse
  morph: ["A1.02", "A2.01"], // tué par les Sentinelles, ramené par Mister Sinistre
  magneto: ["N2.04"],
  diablo: ["N2.09"],
  "moira-mactaggert": ["N1.05"],
  "le-hurleur": ["N1.05"],
  dazzler: ["N1.05"],
  magik: ["N2.07"],
  maverick: ["N2.05"],
  "madelyne-pryor": ["N1.05"],
  "garrison-kane": ["N2.05"],
  "fabian-cortez": ["A5.09"],
  exodus: ["N2.07"],
  callisto: ["N1.05"],
  leech: ["N1.05"],
  tommy: ["N1.05"],
  erg: ["N1.05"],
  ape: ["N1.05"],
  candra: ["N2.08"],
  baal: ["N2.04"],
  "roi-d-ombre": ["A4.16"],
  "bolivar-trask": ["N1.07"],
  gyrich: ["N1.07"],
  "valerie-cooper": ["N2.09"],
  "general-logos": ["N2.03"],
  "sebastian-shaw": ["N1.05"],
  "le-professeur": ["A3.01"],
  "abraham-cornelius": ["N2.05"],
  bastion: ["N1.10"],
  "rose-gilberti": ["N1.08"],
  "cameron-hodge": ["A5.02"],
};

// --- Camps / affiliations sans spoiler (d'après les pages du wiki Marvel) ---------------------
// champ → [valeur de départ, [clé épisode, valeur à partir de cet épisode], …]
// La dernière valeur doit être celle de roster.txt.
const VALUE_TIMELINES = {
  magneto: {
    camp: ["Méchant", ["N1.01", "Méchant/Héros"]], // devient directeur de l'école
    affiliation: ["Confrérie des mutants", ["A4.06", "Confrérie des mutants/Acolytes"], ["N1.01", "Confrérie des mutants/Acolytes/X-Men"]],
  },
  gambit: { affiliation: ["X-Men/Guildes de La Nouvelle-Orléans", ["N2.06", "X-Men/Guildes de La Nouvelle-Orléans/Cavaliers d'Apocalypse"]] },
  "cameron-hodge": { affiliation: ["Amis de l'humanité", ["A5.01", "Amis de l'humanité/Phalanx"]] },
  plague: { affiliation: ["Morlocks", ["A1.09", "Morlocks/Cavaliers d'Apocalypse"]] }, // devient Pestilence
  "emma-frost": { camp: ["Méchant", ["N1.05", "Méchant/Héros"]] }, // conseil de Genosha
  "madelyne-pryor": { camp: ["Héros", ["N1.03", "Méchant/Héros"]] }, // Reine des Démons
  "amelia-voght": { camp: ["Méchant", ["A4.07", "Méchant/Héros"]] }, // se retourne contre Cortez
  "valerie-cooper": {
    camp: ["Neutre", ["N1.08", "Méchant"]], // révélée membre de l'OTZ
    affiliation: ["ONU", ["N1.08", "ONU/Opération Tolérance Zéro"], ["N2.02", "ONU/Opération Tolérance Zéro/X-Factor"]],
  },
  forge: { affiliation: ["X-Factor/XSE", ["N1.09", "X-Factor/X-Men/XSE"]] },
  psylocke: { affiliation: ["Indépendant", ["N2.02", "X-Force/X-Men"]] },
};

// --- Importance & difficulté ----------------------------------------------------------------
const PRINCIPAL = new Set(
  "cyclope wolverine malicia tornade le-fauve gambit jubile jean-grey professeur-x morph bishop magneto solar forge cable mister-sinistre apocalypse dents-de-sabre bastion".split(" "),
);
const TRES_FACILE = new Set(
  "cyclope wolverine malicia tornade le-fauve gambit jubile jean-grey professeur-x magneto".split(" "),
);
const FACILE = new Set(
  "morph bishop cable diablo mystique apocalypse mister-sinistre dents-de-sabre le-fleau sentinelles colossus psylocke archangel force-phenix solar forge captain-america emma-frost iceberg vif-argent sorciere-rouge veuve-noire iron-man docteur-fatalis".split(" "),
);
const MOYEN = new Set(
  "havok polaris madelyne-pryor omega-red lilandra bastion lady-deathstrike le-hurleur moira-mactaggert robert-kelly gyrich bolivar-trask graydon-creed master-mold mojo spiral magik daredevil crane-rouge exodus callisto dazzler deathbird gladiator roi-d-ombre sebastian-shaw multiple-man strong-guy proteus nimrod juggernaut miss-marvel la-guepe giant-man hercule ronan rama-tut phalanx avalanche pyro blob crapaud cameron-hodge felina corsaire valerie-cooper".split(" "),
);
// Persos peu présents dans la série mais connus des fans (comics, films, X-Men '97) : Difficile au lieu d'Impossible.
const DIFFICILE = new Set(
  "le-cerveau samourai-d-argent vulcain black-tom aurora vega baron-zemo general-ross scarlet-spider william-stryker warlock mere-askani homme-pourpre maitre-de-l-evolution donald-pierce caliban garrison-kane harfang puck shaman vindicator siryn rocket husk etoile-noire danger shanna".split(" "),
);
function importanceOf(id, count) {
  if (PRINCIPAL.has(id)) return "Principal";
  if (count >= 10) return "Récurrent";
  if (count >= 4) return "Secondaire";
  return "Figurant";
}
function difficultyOf(id, count) {
  if (TRES_FACILE.has(id)) return "Très facile";
  if (FACILE.has(id)) return "Facile";
  if (MOYEN.has(id) || count >= 6) return "Moyen";
  if (DIFFICILE.has(id) || count >= 3) return "Difficile";
  return "Impossible";
}

const GENDER = { Male: "Homme", Female: "Femme" };
// Genre choisi par Vanix quand le wiki n'en donne pas (entités, groupes, robots).
const GENDER_OVERRIDES = {
  morph: "Homme",
  "force-phenix": "Aucun",
  "l-adversaire": "Aucun",
  sentinelles: "Aucun",
  phalanx: "Aucun",
};
const split = (s) =>
  s
    .split("/")
    .map((x) => x.trim())
    .filter(Boolean);
const one = (arr) => (arr.length === 1 ? arr[0] : arr);

// --- Rôles (indice 2) -----------------------------------------------------------------------
const roles = {};
for (const line of fs.readFileSync(path.join(DIR, "roles.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [id, role] = line.split("|");
  roles[id] = role.trim();
}

/** « Henry « Hank » McCoy » → « Henry McCoy », « Logan (James Howlett) » → « James Howlett » */
function searchableRealName(realName) {
  const paren = realName.match(/\(([^)]+)\)/);
  if (paren) return paren[1].trim();
  return realName.replace(/\s*«[^»]*»\s*/g, " ").replace(/\s+/g, " ").trim();
}
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

// --- Personnages ----------------------------------------------------------------------------
const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [id, name, page, aliases, camp, affiliation, species, powerType, powers, realName, origin] = line.split("|");
  const w = wiki[page.replace(" (Earth-92131)", "")];
  if (!w) throw new Error(`Pas de données wiki pour ${id} (${page})`);
  if (!roles[id]) throw new Error(`Pas de rôle pour ${id} (scripts/xmen/roles.txt)`);
  const aliasList = aliases
    ? aliases
        .split(",")
        .map((a) => a.trim())
        .filter((a) => a && a !== name)
    : [];
  // Le vrai nom n'est plus un indice : il reste cherchable dans les alias.
  const real = searchableRealName(realName);
  if (real && ![name, ...aliasList].some((a) => norm(a) === norm(real))) aliasList.push(real);
  const c = {
    id,
    name,
    aliases: aliasList,
    gender: GENDER_OVERRIDES[id] ?? GENDER[w.gender] ?? "Inconnu",
    species: one(split(species)),
    camp: one(split(camp)),
    affiliation: one(split(affiliation)),
    powerType: one(split(powerType)),
    origin,
    firstAppearance: episodeLabel(w.first),
    status: "Vivant",
    powers,
    role: roles[id],
    work: workLabel(w.first),
    importance: importanceOf(id, w.count),
    difficulty: difficultyOf(id, w.count),
  };
  for (const [field, [first, ...changes]] of Object.entries(VALUE_TIMELINES[id] ?? {})) {
    const steps = [{ value: one(split(first)) }, ...changes.map(([ep, v]) => ({ value: one(split(v)), from: episodeLabel(ep) }))];
    const last = JSON.stringify(steps[steps.length - 1].value);
    if (last !== JSON.stringify(c[field])) throw new Error(`${id}.${field} : fin de chronologie ${last} ≠ ${JSON.stringify(c[field])}`);
    c[`${field}Timeline`] = steps;
  }
  const death = DEATHS[id];
  if (death) {
    const steps = [{ value: "Vivant" }, { value: "Mort", from: episodeLabel(death[0]) }];
    if (death[1]) steps.push({ value: "Vivant", from: episodeLabel(death[1]) });
    c.status = steps[steps.length - 1].value;
    c.statusTimeline = steps;
  }
  characters.push(c);
}
characters.sort((a, b) => a.name.localeCompare(b.name, "fr"));

const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: {
    header: "Genre",
    fonction: "Classique",
    columnWidth: "small",
    description: "Homme ou Femme d'après le wiki Marvel ; « Aucun » pour les entités, groupes et robots sans genre (Force Phénix, Sentinelles…).",
  },
  species: {
    header: "Espèce",
    fonction: "Multivalue",
    description:
      "Mutant, Humain, Extraterrestre, Robot ou IA, Entité cosmique, Dieu, Animal. Les humains transformés ont une 2ᵉ valeur : Cyborg (Lady Deathstrike, Bastion…) ou Mutate (mutants artificiels de la Terre sauvage). Orange si une espèce est commune.",
  },
  camp: {
    header: "Camp",
    fonction: "Multivalue",
    description: "Héros, Méchant ou Neutre (plusieurs si le perso change de camp, ex. Magnéto). Orange si un camp est commun. Sans spoiler : un changement de camp n'apparaît qu'une fois l'épisode coché dans ta progression.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Équipes et groupes (X-Men, X-Factor, X-Force, Confrérie des mutants, Acolytes, Morlocks, Garde impériale Shi'ar…). « Indépendant » si aucun. Orange si une affiliation est commune. Sans spoiler : une nouvelle affiliation n'apparaît qu'une fois l'épisode coché dans ta progression (ex. Magnéto et les X-Men).",
  },
  powerType: {
    header: "Type de pouvoir",
    fonction: "Multivalue",
    description:
      "Grandes familles de pouvoirs (Télépathie, Force surhumaine, Régénération, Vol, Projection d'énergie, Métamorphose…). « Aucun » pour les humains ordinaires. Orange si un type est commun.",
  },
  origin: {
    header: "Origine",
    fonction: "Classique",
    description: "Pays ou monde d'origine (États-Unis, Canada, Japon, Futur, Empire Shi'ar, Mojoverse, Terre sauvage…).",
  },
  firstAppearance: {
    header: "1ᵉʳ épisode",
    fonction: "Comparaison",
    columnWidth: "medium",
    order,
    description:
      "Épisode de la 1ʳᵉ vraie apparition (pas les caméos ni les simples mentions), d'après les pages d'épisodes du wiki Marvel. Flèche : avant / après. Sert aussi au filtre « Qu'as-tu déjà vu ? ».",
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description:
      "Vivant ou Mort. Sans spoiler : le statut affiché est celui connu au dernier épisode coché dans ta progression (ex. Gambit reste « Vivant » tant que l'épisode 5 de X-Men '97 n'est pas coché).",
  },
  powers: {
    header: "Pouvoirs",
    fonction: "Indice",
    description: "Indice 1 : pouvoirs en détail.",
    hint: { prompt: "Pouvoirs", icon: "FaBolt", order: 1 },
  },
  role: {
    header: "Rôle",
    fonction: "Indice",
    description: "Indice 2 : rôle dans la série (métier, place dans son équipe, lien avec un autre perso), sans jamais son nom.",
    hint: { prompt: "Rôle", icon: "FaUserTag", order: 2 },
  },
  work: {
    header: "Œuvre",
    fonction: "Indice",
    description: "Indice 3 : série et saison de la 1ʳᵉ apparition.",
    hint: { prompt: "Œuvre", icon: "FaTv", order: 3 },
    order: workOrder,
  },
  importance: {
    header: "Importance",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Principal", "Récurrent", "Secondaire", "Figurant"],
    description:
      "Principal (équipe principale et grands méchants), Récurrent (10 épisodes ou plus), Secondaire (4 à 9), Figurant (3 ou moins).",
  },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
    description: "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible.",
  },
  aliases: {
    header: "Alias",
    fonction: "Recherche",
    description: "Nom anglais, vrai nom et surnoms (recherche uniquement).",
  },
};

const prevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => {
    const v = c[key];
    return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== "" && v !== "Inconnu" && v !== "Aucun";
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const data = {
  id: "xmen",
  name: "X-Men (série animée)",
  silhouetteHint: true,
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters,
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${characters.length} personnages → ${path.relative(ROOT, OUT)}`);
