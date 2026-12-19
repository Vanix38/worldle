#!/usr/bin/env node
/**
 * Génère data/acteurs-americains.json à partir de :
 *  - scripts/acteurs-americains/acteurs.tsv : données écrites à la main
 *    (difficulté, genres de films, franchises, autres activités, rôle culte, film culte) ;
 *  - scripts/acteurs-americains/wikidata.json : extrait Wikidata (genre, naissance, décès,
 *    lieu de naissance, Oscars reçus), récupéré le 2026-12-19.
 * Photos : public/universes/acteurs-americains/characters/<id>.webp (Wikimedia Commons, image P18).
 *
 * Usage : node scripts/acteurs-americains/build.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const list = (s) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

/** Surnoms et noms de naissance utiles à la recherche. */
const ALIASES = {
  "Dwayne Johnson": ["The Rock"],
  "Robert Downey Jr.": ["RDJ", "Robert Downey Junior"],
  "Arnold Schwarzenegger": ["Schwarzy"],
  "Sylvester Stallone": ["Sly"],
  "Marilyn Monroe": ["Norma Jeane Baker"],
  "John Wayne": ["Marion Morrison", "The Duke"],
  "Cary Grant": ["Archibald Leach"],
  "Vin Diesel": ["Mark Sinclair"],
  "Whoopi Goldberg": ["Caryn Johnson"],
  "Jamie Foxx": ["Eric Bishop"],
  "Natalie Portman": ["Natalie Hershlag"],
  "Nicolas Cage": ["Nicolas Coppola"],
  "Charlie Sheen": ["Carlos Estévez"],
  "Bruce Lee": ["Lee Jun-fan"],
  "Lucille Ball": ["Lucy"],
  "Zoe Saldaña": ["Zoe Saldana", "Zoë Saldaña"],
  "Sofía Vergara": ["Sofia Vergara"],
  "Renée Zellweger": ["Renee Zellweger"],
  "Timothée Chalamet": ["Timothee Chalamet"],
  "Joaquin Phoenix": ["Joaquín Phoenix"],
  "Michelle Rodriguez": ["Michelle Rodríguez"],
  "Kristen Stewart": ["KStew"],
  "Leonardo DiCaprio": ["Leo DiCaprio"],
  "Jennifer Lopez": ["J.Lo", "JLo"],
  "Samuel L. Jackson": ["Samuel Jackson"],
  "Michael J. Fox": ["Michael Fox"],
  
  "Mahershala Ali": ["Mahershalalhashbaz Ali"],
  "Sarah Jessica Parker": ["SJP"],
  "Neil Patrick Harris": ["NPH"],
  "Joseph Gordon-Levitt": ["JGL"],
};

const wd = JSON.parse(fs.readFileSync(path.join(here, "wikidata.json"), "utf8"));
const tsv = fs.readFileSync(path.join(here, "acteurs.tsv"), "utf8");

const characters = [];
for (const line of tsv.split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [name, difficulty, genres, franchises, otherJobs, role, film] = line.split("\t");
  const w = wd[name];
  if (!w) throw new Error(`Pas de données Wikidata pour ${name}`);
  const id = slug(name);
  const birthPlace = w.birthState || w.birthCountry;
  if (!birthPlace) throw new Error(`Lieu de naissance manquant pour ${name}`);
  characters.push({
    id,
    name,
    aliases: ALIASES[name] ?? [],
    gender: w.gender === "féminin" ? "Femme" : "Homme",
    birthYear: Number(w.birth.slice(0, 4)),
    birthPlace,
    genres: list(genres),
    franchises: list(franchises),
    awards: w.oscars.length,
    otherJobs: list(otherJobs),
    status: w.death ? "Décédé" : "Vivant",
    difficulty,
    hint1: role,
    hint2: film,
  });
}

characters.sort((a, b) => a.name.localeCompare(b.name, "fr"));

const imgDir = path.join(root, "public/universes/acteurs-americains/characters");
const missing = characters.filter((c) => !fs.existsSync(path.join(imgDir, `${c.id}.webp`)));
if (missing.length) console.warn("Sans photo :", missing.map((c) => c.id).join(", "));

const fieldMapping = {
  gender: {
    header: "Genre",
    fonction: "Classique",
    columnWidth: "small",
    description: "Homme ou Femme.",
  },
  birthYear: {
    header: "Naissance",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Année de naissance. La flèche indique si la personne est née plus tôt ou plus tard.",
  },
  birthPlace: {
    header: "Lieu de naissance",
    fonction: "Classique",
    description:
      "État américain de naissance (Californie, New York, Texas…), ou pays pour les acteurs nés hors des États-Unis (Canada, Royaume-Uni, Autriche…).",
  },
  genres: {
    header: "Genres",
    fonction: "Multivalue",
    description:
      "Genres de films qui ont fait sa carrière (Action, Comédie, Drame, Science-fiction…). Orange si au moins un genre est commun.",
  },
  franchises: {
    header: "Franchises",
    fonction: "Multivalue",
    description:
      "Sagas de films où il ou elle a joué (Marvel (MCU), Star Wars, Fast & Furious, Le Parrain…). « Aucune » sinon. Orange si au moins une franchise est commune.",
  },
  awards: {
    header: "Oscars",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description:
      "Nombre d'Oscars reçus, toutes catégories (y compris réalisation, production et Oscars d'honneur). La flèche indique s'il en faut plus ou moins.",
  },
  otherJobs: {
    header: "Autres activités",
    fonction: "Multivalue",
    description:
      "Activités connues en dehors du jeu d'acteur : Réalisation, Chant, Humour, Écriture, Danse, Mannequinat, Catch, Arts martiaux, Politique, Animation TV. « Aucune » sinon.",
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Décédé.",
  },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
    description:
      "Notoriété auprès du public français. Ordre : Très facile → Facile → Moyen → Difficile → Impossible.",
  },
  aliases: {
    header: "Alias",
    fonction: "Recherche",
    description: "Surnoms et noms de naissance, utilisés pour la recherche.",
  },
  hint1: {
    header: "Indice 1",
    fonction: "Indice",
    hint: { prompt: "Rôle culte", icon: "FaTheaterMasks" },
    description: "Personnage le plus célèbre qu'il ou elle a joué.",
  },
  hint2: {
    header: "Indice 2",
    fonction: "Indice",
    hint: { prompt: "Film culte", icon: "FaFilm" },
    description: "Film (ou série) le plus connu de sa carrière, titre français.",
  },
};

const prevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => {
    const v = c[key];
    return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== "";
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const universe = {
  id: "acteurs-americains",
  name: "Acteurs américains",
  category: "personnalites",
  fieldMapping,
  fieldPrevalence: prevalence,
  characters,
};

fs.writeFileSync(path.join(root, "data/acteurs-americains.json"), JSON.stringify(universe, null, 2) + "\n");
console.log(`${characters.length} acteurs écrits dans data/acteurs-americains.json`);
