#!/usr/bin/env node
/**
 * Construit data/my-hero-academia.json (anime My Hero Academia, saisons 1 à 8 + 4 films).
 *
 * Sources (dans scripts/mha/) :
 *  - roster.txt      : une ligne par perso, écrite à la main (nom affiché, rôle, affiliation, indices, difficulté)
 *  - wiki-dump.json  : infobox du wiki EN (myheroacademia.fandom.com) + apparitions réelles (listes
 *                      « Characters in Order of Appearance » des épisodes, sans les simples mentions)
 *  - wiki-fr.json    : nom de l'Alter sur le wiki FR (myheroacademia.fandom.com/fr)
 *  - episodes.json   : saison et arc de chaque épisode (wiki EN)
 *
 * Usage : node scripts/mha/build-mha.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "my-hero-academia.json");
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const wiki = Object.fromEntries(read("wiki-dump.json").map((x) => [x.title, x]));
const wikiFr = read("wiki-fr.json");
const episodes = read("episodes.json");

// --- Épisodes : Saison → Arc → « Épisode N » ; films à part ----------------------------------
const ARCS = {
  "Entrance Exam": "Examen d'entrée",
  "Quirk Apprehension Test": "Test d'évaluation des Alters",
  "Battle Trial": "Combat d'entraînement",
  "U.S.J.": "Attaque de l'USJ",
  "U.A. Sports Festival": "Festival sportif",
  "Vs. Hero Killer": "Tueur de héros",
  "Final Exams": "Examens de fin de semestre",
  "Forest Training Camp": "Camp d'entraînement",
  "Hideout Raid": "Raid contre l'Alliance",
  "Provisional Hero License Exam": "Examen de licence provisoire",
  "Shie Hassaikai": "Huit Préceptes de la Mort",
  "Remedial Course": "Cours de rattrapage",
  "U.A. School Festival": "Festival de Yuei",
  "Pro Hero": "Héros pro",
  "Joint Training": "Entraînement commun",
  "Endeavor Agency": "Agence Endeavor",
  "Meta Liberation Army": "Armée de Libération des super-pouvoirs",
  "Paranormal Liberation War": "Guerre de Libération du Paranormal",
  "Dark Hero": "Héros sombre",
  "Star and Stripe": "Star and Stripe",
  "U.A. Traitor": "Traître de Yuei",
  "Final War": "Guerre finale",
  Epilogue: "Épilogue",
};
const FILMS = {
  "Two Heroes": "Film 1 : Two Heroes",
  "Heroes: Rising": "Film 2 : Heroes Rising",
  "World Heroes' Mission": "Film 3 : World Heroes' Mission",
  "You're Next": "Film 4 : You're Next",
};
const epLabel = (n) => `Épisode ${n}`;
const order = {};
let lastArc = null;
for (const n of Object.keys(episodes).map(Number).sort((a, b) => a - b)) {
  const e = episodes[n];
  let arc = e.arc.split(/<br\s*\/?>/)[0].trim();
  if (n === 107) arc = "Endeavor Agency"; // épisode Kurogiri, avant l'arc de l'Armée de libération
  const arcFr = ARCS[arc] ?? lastArc;
  if (!ARCS[arc]) console.warn(`Arc inconnu pour l'épisode ${n} : ${arc}`);
  lastArc = arcFr;
  const season = `Saison ${e.season}`;
  order[season] ??= {};
  (order[season][arcFr] ??= []).push(epLabel(n));
}
order.Films = Object.values(FILMS);

// --- Morts (épisode où la mort a lieu ou est révélée) -----------------------------------------
// Les persos morts avant leur 1ʳᵉ apparition (anciens détenteurs du One For All, famille Shimura…) restent « Mort ».
// Épisode de la mort À L'ÉCRAN dans l'anime (vérifié 12-08 sur les tableaux « Anime Appearances » du wiki,
// marque d = mort, et les {{Ref|ep=…}} des pages persos / résumés d'épisodes).
const DEATHS = {
  "Kenji Hikiishi": 65,
  "Mirai Sasaki": 77,
  "Sajin Higawara": 77,
  Hood: 88,
  "Chitose Kizuki": 109,
  Johnny: 114,
  Mocha: 115, Robot: 115,
  "Jin Bubaigawara": 116,
  "Eel Boy": 116,
  Crust: 118, Ribby: 118, Woman: 118, Chubs: 118, Eleph: 118, "X-Less": 118,
  "Nemuri Kayama": 120,
  Native: 122, "Enma Kannagi": 122,
  "Master Driller": 126,
  "Madam President": 127,
  Briareos: 128, Gyges: 128,
  "Cathleen Bate": 140, "Kashiko Kashi": 140,
  "Himiko Toga": 159,
  "Chizome Akaguro": 161,
  "All For One": 163,
  "Tomura Shigaraki": 167,
  Kurogiri: 167,
  Dabi: 171, // vivant à l'hôpital ép. 168 et 170, autel de Toya à l'ép. 171
};
// Funkman : vu seulement mort (ép. 127) → « Mort » simple.
// Morts sur le wiki mais jamais montrées dans l'anime → statut vu dans l'anime.
const STATUS_OVERRIDES = {
  Gigantomachia: "Vivant", // mort seulement dans le manga (chap. 385), toujours en vie dans l'anime
};
// Valeurs qui changent en cours de série (sans spoiler) : [valeur de départ, [épisode, valeur]…]
const VALUE_TIMELINES = {
  "Yuga Aoyama": { affiliation: [["Lycée Yuei", "Seconde A"], [141, ["Lycée Yuei", "Seconde A", "Alliance des super-vilains"]]] },
};

const AFFILIATIONS = {
  Yuei: "Lycée Yuei",
  "Classe 1-A": "Seconde A",
  "Classe 1-B": "Seconde B",
  "Les Trois Grands": "Les Big 3",
  "Ligue des super-vilains": "Alliance des super-vilains",
  "Front de libération du paranormal": "Front de Libération du Paranormal",
  "Armée de libération de l'Alter": "Armée de Libération des super-pouvoirs",
  "Commission de sécurité publique des héros": "Commission de Sécurité Publique Héroïque",
  "Agence d'Endeavor": "Agence Endeavor",
  "Agence de Sir Nighteye": "Bureau de Sir Nighteye",
  Shiketsu: "Lycée Shiketsu",
  Ketsubutsu: "Lycée Ketsubutsu",
  "Équipage de Selkie": "Oki Mariner",
};
const DIFFICULTY = { TF: "Très facile", F: "Facile", M: "Moyen", D: "Difficile", I: "Impossible" };
const GENDER = { Male: "Homme", Female: "Femme" };

const slug = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const split = (s) => s.split("/").map((x) => x.trim()).filter(Boolean);
const one = (a) => (a.length === 1 ? a[0] : a);

/** « 15 (First appearance…) / 16 (Pre-timeskip) » → 1er âge ≥ 10 ans du récit ; « 53+ » → « ~53 ». */
function parseAge(raw) {
  const vals = [...raw.matchAll(/(\d+)\s*(\+)?(?:\s*[–-]\s*\d+)?/g)].filter((m) => !/^\d+\s*(?:cm|')/.test(m[0]));
  const parts = raw.split(/\s*\/\s*/).filter((p) => /^\s*\d/.test(p));
  for (const p of parts) {
    const m = p.match(/^\s*(\d+)(\+)?/);
    if (Number(m[1]) >= 10 || parts.length === 1) return m[2] ? `~${m[1]}` : Number(m[1]);
  }
  return vals.length ? Number(vals[0][1]) : "?";
}
function parseHeight(raw) {
  const m = raw.match(/(\d+(?:\.\d+)?)\s*cm/);
  return m ? Math.round(Number(m[1])) : "?";
}
function quirkType(cats) {
  const c = cats.split(",");
  const t = [];
  if (c.includes("Emitters")) t.push("Émission");
  if (c.includes("Transformers")) t.push("Transformation");
  if (c.includes("Mutants")) t.push("Mutation");
  if (t.length) return t;
  if (c.includes("Quirkless")) return ["Sans Alter"];
  return ["Aucun"];
}
function cleanQuirk(s, quirkless) {
  return s
    .replace(/\[\[|\]\]|\}\}.*$|\*/g, "")
    .replace(/\(.*?\)/g, "")
    .split(/ \/ |, /)
    .map((x) => x.replace(/\(.*?\)|« .*? »/g, "").replace(/\s+/g, " ").trim())
    .filter((x) => x && !quirkless.test(x) && !/^inconnu/i.test(x) && !/^Unknown/.test(x) && !/^Unnamed/.test(x) && !/^Nom Inconnu/i.test(x) && !/^Alter (de|lui)/i.test(x) && !/nom non/.test(x));
}
// Nom d'Alter faux ou absent sur les deux wikis.
const QUIRK_OVERRIDES = { "All For One": "Alter qui porte le même nom que lui", "Naomasa Tsukauchi": "Détecteur de mensonges", "Kaina Tsutsumi": "Fusil" };
function quirkName(en, fr) {
  if (QUIRK_OVERRIDES[en.title]) return QUIRK_OVERRIDES[en.title];
  const f = cleanQuirk(fr?.alter ?? "", /^sans[- ]alter/i);
  if (f.length) return f[0];
  const e = cleanQuirk(en.quirk, /^Quirkless/i);
  if (e.length) return e[0];
  if (/Quirkless/.test(en.quirk) || /sans[- ]alter/i.test(fr?.alter ?? "")) return "Sans Alter";
  return "Alter sans nom connu";
}
function status(en) {
  if (/Deceased/.test(en.status)) return "Mort";
  if (/Alive|Imprisoned|Arrested|Apprehended/.test(en.status)) return "Vivant";
  return "Inconnu";
}
function firstAppearance(en) {
  if (en.first) return epLabel(en.first);
  const films = en.movies.split("/").filter(Boolean);
  const labels = Object.keys(FILMS).filter((f) => films.includes(f)).map((f) => FILMS[f]);
  if (!labels.length) throw new Error(`Aucune apparition pour ${en.title}`);
  return labels[0];
}

const characters = [];
const seen = new Set();
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [title, name, aliases, role, affiliation, hintRole, hintEffect, diff] = line.split("|");
  const en = wiki[title];
  if (!en) throw new Error(`Pas de données wiki pour ${title}`);
  const id = slug(name);
  if (seen.has(id)) throw new Error(`id en double : ${id}`);
  seen.add(id);
  if (!fs.existsSync(path.join(ROOT, "public/universes/my-hero-academia/characters", `${id}.webp`))) continue; // perso sans image : retiré
  const fr = wikiFr[title];
  const aliasSet = new Set(aliases.split(",").map((a) => a.trim()).filter(Boolean));
  for (const a of [title, fr?.fr]) if (a && !/\(/.test(a)) aliasSet.add(a);
  aliasSet.delete(name);
  const c = {
    id,
    name,
    ...(aliasSet.size && { aliases: [...aliasSet] }),
    gender: GENDER[en.gender] ?? "Inconnu",
    role: one(split(role)),
    affiliation: one(split(affiliation).map((a) => AFFILIATIONS[a] ?? a)),
    quirkType: one(quirkType(en.cats)),
    age: parseAge(en.age),
    height: parseHeight(en.height),
    firstAppearance: firstAppearance(en),
    status: STATUS_OVERRIDES[title] ?? status(en),
    hint1: hintRole,
    hint2: hintEffect === "Inconnu" ? "Effet de l'Alter inconnu" : hintEffect,
    hint3: quirkName(en, fr),
    difficulty: DIFFICULTY[diff],
  };
  if (!c.difficulty) throw new Error(`Difficulté invalide pour ${title} : ${diff}`);
  if (DEATHS[title]) {
    if (c.status !== "Mort") throw new Error(`${title} n'est pas mort sur le wiki`);
    if (en.first && DEATHS[title] < en.first) throw new Error(`${title} : mort avant sa 1re apparition`);
    c.statusTimeline = [{ value: "Vivant" }, { value: "Mort", from: epLabel(DEATHS[title]) }];
  }
  for (const [field, [start, ...steps]] of Object.entries(VALUE_TIMELINES[title] ?? {})) {
    c[`${field}Timeline`] = [{ value: start }, ...steps.map(([n, v]) => ({ value: v, from: epLabel(n) }))];
    c[field] = steps.at(-1)[1];
  }
  characters.push(c);
}

const prevalence = {};
const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme d'après le wiki My Hero Academia." },
  role: {
    header: "Rôle",
    fonction: "Multivalue",
    description: "Place dans l'histoire : Élève, Héros pro, Enseignant, Vilain, Yakuza, Police, Commission, Civil… Orange si un rôle est commun (ex. Héros pro + Enseignant).",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Lycée, classe et groupes (Lycée Yuei, Seconde A, Seconde B, Les Big 3, Alliance des super-vilains, Front de Libération du Paranormal, Huit Préceptes de la Mort…), noms du wiki français. « Aucune » si aucun groupe. Sans spoiler : une affiliation révélée tard n'apparaît qu'une fois l'épisode coché.",
  },
  quirkType: {
    header: "Type d'Alter",
    fonction: "Multivalue",
    description: "Catégorie officielle de l'Alter : Émission (projette un pouvoir), Transformation (change son corps un temps), Mutation (corps changé en permanence). « Sans Alter » pour ceux qui n'en ont pas, « Aucun » quand le wiki n'en dit rien.",
  },
  age: {
    header: "Âge",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Âge à sa 1ʳᵉ apparition dans l'histoire (avant l'ellipse de l'épilogue). « ~53 » = âge approximatif. Âge inconnu : « ? », sans flèche.",
  },
  height: {
    header: "Taille",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Taille en centimètres (forme normale). Taille inconnue : « ? », sans flèche.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode où on voit le perso (les simples mentions ne comptent pas), groupé par saison et arc. Sert à « Qu'as-tu déjà vu ? ». Les persos des films n'apparaissent que si tu coches le film.",
    nonChronologicalGroups: ["Films"],
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort. Sans spoiler : le statut affiché est celui connu au dernier épisode coché dans ta progression.",
  },
  hint1: { header: "Rôle dans l'histoire", fonction: "Indice", description: "Indice 1 : rôle dans l'histoire, sans jamais son nom.", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  hint2: { header: "Effet de l'Alter", fonction: "Indice", description: "Indice 2 : ce que fait son Alter, sans son nom.", hint: { prompt: "Effet de l'Alter", icon: "FaBolt", order: 2 } },
  hint3: { header: "Nom de l'Alter", fonction: "Indice", description: "Indice 3 : nom de l'Alter (wiki français, sinon anglais).", hint: { prompt: "Nom de l'Alter", icon: "FaTag", order: 3 } },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: Object.values(DIFFICULTY),
    description: "Facilité à deviner le personnage (notoriété). Ordre : Très facile → Facile → Moyen → Difficile → Impossible.",
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Vrai nom, nom de héros ou de vilain, nom anglais (recherche uniquement)." },
};
for (const k of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => c[k] !== undefined && c[k] !== "" && c[k] !== "?" && !(Array.isArray(c[k]) && !c[k].length)).length;
  prevalence[k] = Math.round((filled / characters.length) * 1000) / 1000;
}
const out = {
  id: "my-hero-academia",
  name: "My Hero Academia",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
