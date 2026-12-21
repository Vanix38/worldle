// Construit data/acteurs-francais.json à partir de :
//  - scripts/acteurs-francais/acteurs.tsv  (liste, difficulté, genres, autres casquettes, indices — écrits à la main)
//  - scripts/acteurs-francais/wikidata.tsv (genre, naissance, décès, lieu de naissance, photo Commons — Wikidata, 2026-12-19)
//  - scripts/acteurs-francais/cesar.json   (César gagnés — palmarès fr.wikipedia, 2026-12-19)
// Photos : public/universes/acteurs-francais/characters/<id>.webp (Wikimedia Commons, 320×400).
// Usage : node scripts/acteurs-francais/build-acteurs-francais.mjs
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const dir = path.join(root, "scripts/acteurs-francais");
const readTsv = (f) =>
  fs
    .readFileSync(path.join(dir, f), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => l.split("\t").map((s) => s.trim()));

const slug = (s) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Lieu de naissance → région actuelle (France) ou pays.
const IDF = "Île-de-France (hors Paris)";
const PLACE = {
  Paris: "Paris", "Boulogne-Billancourt": IDF, "Neuilly-sur-Seine": IDF, Courbevoie: IDF, Villecresnes: IDF,
  Trappes: IDF, Suresnes: IDF, Sceaux: IDF, "Savigny-sur-Orge": IDF, "Saint-Maur-des-Fossés": IDF,
  "Saint-Mandé": IDF, "Saint-Germain-en-Laye": IDF, "Rueil-Malmaison": IDF, Puteaux: IDF, "Le Pecq": IDF,
  "La Celle-Saint-Cloud": IDF, "L'Haÿ-les-Roses": IDF, "Issy-les-Moulineaux": IDF, Gennevilliers: IDF,
  Fresnes: IDF, "Fontenay-sous-Bois": IDF, Brunoy: IDF, Bondy: IDF, Antony: IDF,
  Valenciennes: "Hauts-de-France", Lille: "Hauts-de-France", Armentières: "Hauts-de-France",
  Dunkerque: "Hauts-de-France", "Pont-Sainte-Maxence": "Hauts-de-France",
  Rouen: "Normandie", Dieppe: "Normandie", Cherbourg: "Normandie", "Pont-Audemer": "Normandie",
  "Prétot-Vicquemare": "Normandie", Mainneville: "Normandie", "Le Petit-Quevilly": "Normandie",
  Marseille: "Provence-Alpes-Côte d'Azur", Nice: "Provence-Alpes-Côte d'Azur", Gap: "Provence-Alpes-Côte d'Azur",
  Gassin: "Provence-Alpes-Côte d'Azur", Piolenc: "Provence-Alpes-Côte d'Azur",
  Lyon: "Auvergne-Rhône-Alpes", "La Tronche": "Auvergne-Rhône-Alpes", "Beaumont (Puy-de-Dôme)": "Auvergne-Rhône-Alpes",
  Tours: "Centre-Val de Loire", Châteauroux: "Centre-Val de Loire",
  Nantes: "Pays de la Loire", Saumur: "Pays de la Loire",
  Strasbourg: "Grand Est", Belfort: "Bourgogne-Franche-Comté", "Saint-Brieuc": "Bretagne", Thouars: "Nouvelle-Aquitaine",
  Alger: "Algérie", Oran: "Algérie", Tlemcen: "Algérie", "Sidi Bel Abbès": "Algérie", "Bou Ismaïl": "Algérie",
  Casablanca: "Maroc", Safi: "Maroc", "Buenos Aires": "Argentine", Parme: "Italie", "Monsummano Terme": "Italie",
  Wiesbaden: "Allemagne", Londres: "Royaume-Uni", "New York": "États-Unis",
};

// Autres casquettes : libellés neutres (même valeur pour un homme et une femme).
const JOB = {
  Réalisateur: "Réalisation", Réalisatrice: "Réalisation", Scénariste: "Scénario", Producteur: "Production",
  Humoriste: "Humour", Chanteur: "Chanson", Chanteuse: "Chanson", Mannequin: "Mannequinat",
  Écrivain: "Écriture", Écrivaine: "Écriture", Animateur: "Animation TV/radio", Aucun: "Aucune",
};

// Noms de naissance / surnoms (recherche uniquement).
const ALIASES = {
  Bourvil: ["André Raimbourg"], Fernandel: ["Fernand Contandin"], Coluche: ["Michel Colucci"],
  "Miou-Miou": ["Sylvette Herry"], Anémone: ["Anne Bourguignon"], "Dany Boon": ["Daniel Hamidou"],
  "Jean Reno": ["Juan Moreno"], "Kev Adams": ["Kevin Smadja"], "Kad Merad": ["Kaddour Merad"],
  "Yves Montand": ["Ivo Livi"], "Lino Ventura": ["Angiolino Ventura"], "Michaël Youn": ["Michaël Benayoun", "Michael Youn"],
  "Jean Gabin": ["Jean-Alexis Moncorgé"], "Simone Signoret": ["Simone Kaminker"], "Jacques Tati": ["Jacques Tatischeff"],
  "Brigitte Bardot": ["BB"], "Gérard Depardieu": ["Gégé"], "Samy Naceri": ["Saïd Naceri"],
  "Jean Marais": ["Jean Villain-Marais"], "Patrick Bruel": ["Patrick Benguigui"], "Pierre Richard": ["Pierre Defays"],
  "Patrick Dewaere": ["Patrick Bourdeaux"], "Alain Chabat": ["Chabat"], "Michel Galabru": ["Galabru"],
};

const wd = Object.fromEntries(readTsv("wikidata.tsv").map((c) => [c[0], c]));
const cesar = JSON.parse(fs.readFileSync(path.join(dir, "cesar.json"), "utf8"));
const list = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);

const imgDir = path.join(root, "public/universes/acteurs-francais/characters");
const characters = readTsv("acteurs.tsv").map(([name, difficulty, genres, jobs, film, role]) => {
  const w = wd[name];
  if (!w) throw new Error(`Pas de ligne Wikidata pour ${name}`);
  const [, g, birth, death, place] = w;
  const birthPlace = PLACE[place];
  if (!birthPlace) throw new Error(`Lieu inconnu pour ${name} : ${place}`);
  const id = slug(name);
  if (!fs.existsSync(path.join(imgDir, `${id}.webp`))) throw new Error(`Photo manquante : ${id}`);
  const otherJobs = [...new Set(list(jobs).map((j) => JOB[j] ?? (() => { throw new Error(`Casquette inconnue ${j}`); })()))];
  return {
    id,
    name,
    ...(ALIASES[name] ? { aliases: ALIASES[name] } : {}),
    gender: g === "F" ? "Femme" : "Homme",
    birthYear: Number(birth),
    birthPlace,
    genres: list(genres),
    awards: cesar[name] ?? 0,
    otherJobs,
    status: death ? "Mort" : "Vivant",
    difficulty,
    hint1: film,
    hint2: role,
  };
});

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  birthYear: {
    header: "Naissance",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Année de naissance (Wikidata) ; la flèche indique s'il ou elle est né(e) avant ou après.",
  },
  birthPlace: {
    header: "Lieu de naissance",
    fonction: "Classique",
    description: "Paris, ou région actuelle de la ville de naissance (Île-de-France hors Paris, Normandie…), ou pays pour les acteurs nés hors de France (Algérie, Maroc, Italie…).",
  },
  genres: {
    header: "Genres",
    fonction: "Multivalue",
    description: "Genres de films qui ont fait sa carrière (Comédie, Drame, Policier, Action, Thriller, Romance…). Orange si au moins un genre est commun.",
  },
  awards: {
    header: "César",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Nombre de César gagnés en compétition (interprétation, révélation, réalisation, scénario, premier film), d'après les palmarès de Wikipédia. César d'honneur non comptés.",
  },
  otherJobs: {
    header: "Autres casquettes",
    fonction: "Multivalue",
    description: "Autres métiers connus en plus d'acteur : Réalisation, Scénario, Production, Humour, Chanson, Mannequinat, Écriture… « Aucune » sinon. Orange si une casquette est commune.",
  },
  status: { header: "Statut", fonction: "Classique", columnWidth: "small", description: "Vivant ou Mort (décembre 2026)." },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile"],
    description: "Notoriété de l'acteur ou de l'actrice auprès du grand public. Ordre : Très facile → Facile → Moyen → Difficile.",
  },
  hint1: {
    header: "Indice 1",
    fonction: "Indice",
    hint: { prompt: "Film culte", icon: "FaFilm", order: 1 },
    description: "Un film culte de sa carrière.",
  },
  hint2: {
    header: "Indice 2",
    fonction: "Indice",
    hint: { prompt: "Rôle iconique", icon: "FaTheaterMasks", order: 2 },
    description: "Son rôle le plus connu (personnage, avec le film ou la série entre parenthèses s'il diffère de l'indice 1).",
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Nom de naissance et surnoms (recherche uniquement)." },
};

const keys = Object.keys(fieldMapping);
const fieldPrevalence = Object.fromEntries(
  keys.map((k) => [k, Math.round((characters.filter((c) => c[k] !== undefined).length / characters.length) * 1000) / 1000]),
);

const universe = {
  id: "acteurs-francais",
  name: "Acteurs français",
  category: "personnalites",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence,
  characters,
};

fs.writeFileSync(path.join(root, "data/acteurs-francais.json"), JSON.stringify(universe, null, 2) + "\n");
const count = (k) => characters.reduce((m, c) => [c[k]].flat().reduce((mm, v) => ((mm[v] = (mm[v] ?? 0) + 1), mm), m), {});
console.log(`${characters.length} acteurs`);
for (const k of ["difficulty", "birthPlace", "genres", "otherJobs", "awards", "status", "gender"]) console.log(k, count(k));

// Colonnes ajoutées (nominations César, percée, films, carrière internationale).
import { execFileSync } from "node:child_process";
execFileSync("python3", [path.join(root, "scripts/acteurs-francais/gen-extra-fields.py")], { stdio: "inherit" });
execFileSync("python3", [path.join(root, "scripts/extra-fields/apply.py"), "acteurs-francais"], { stdio: "inherit" });
