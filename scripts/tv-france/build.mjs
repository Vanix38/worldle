// Construit data/personnalites-tele.json depuis scripts/tv-france/roster.txt.
// Naissance, décès, ville/région de naissance : Wikidata (12-2026). Le reste : rédigé à la main.
// Usage : node scripts/tv-france/build.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const lines = fs
  .readFileSync(path.join(ROOT, "scripts/tv-france/roster.txt"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"));

const ALIASES = {
  arthur: ["Jacques Essebag"],
  nagui: ["Nagui Fam"],
  dorothee: ["Frédérique Hoschedé"],
  loana: ["Loana Petrucciani"],
  maite: ["Marie-Thérèse Ordonez"],
  "patrick-poivre-d-arvor": ["PPDA"],
  "karen-cheryl": ["Isabelle Morizet"],
  "mac-lesggy": ["Olivier Lesgourgues"],
  "sebastien-cauet": ["Cauet"],
  "nabilla-benattia": ["Nabilla"],
  "cristina-cordula": ["Cristina Córdula"],
  "genevieve-de-fontenay": ["Madame de Fontenay"],
  "jamy-gourmaud": ["Jamy"],
};

const DECADES = ["1950", "1960", "1970", "1980", "1990", "2000", "2010"];
const decade = (d) => `Années ${d}`;
const split = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);

const characters = lines.map((line) => {
  const [id, name, g, birth, death, city, region, jobs, channels, genres, debut, show, difficulty] = line.split("|");
  if (!DECADES.includes(debut)) throw new Error(`Décennie inconnue pour ${id}: ${debut}`);
  return {
    id,
    name,
    aliases: ALIASES[id] ?? [],
    gender: g === "F" ? "Femme" : "Homme",
    birthYear: Number(birth.slice(0, 4)),
    birthPlace: region,
    jobs: split(jobs),
    channels: split(channels),
    genres: split(genres),
    debut: decade(debut),
    status: death ? "Mort" : "Vivant",
    birthCity: city,
    show,
    difficulty,
  };
});

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  birthYear: {
    header: "Naissance",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Année de naissance (flèche plus tôt / plus tard).",
  },
  birthPlace: {
    header: "Lieu de naissance",
    fonction: "Classique",
    columnWidth: "medium",
    description: "Région française de naissance (régions actuelles, Guadeloupe comprise), ou pays si né à l'étranger.",
  },
  jobs: {
    header: "Métier",
    fonction: "Multivalue",
    description: "Animateur, Journaliste, Chroniqueur, Chef cuisinier, Miss France, Producteur… Orange si un métier est commun.",
  },
  channels: {
    header: "Chaînes",
    fonction: "Multivalue",
    description:
      "Chaînes où la personnalité est la plus connue (TF1, France 2 — Antenne 2 compris —, France 3, France 5, M6, Canal+, C8, CNews, BFM TV, ORTF…). Orange si une chaîne est commune.",
  },
  genres: {
    header: "Type d'émissions",
    fonction: "Multivalue",
    description: "Info, Jeu, Divertissement, Talk-show, Téléréalité, Cuisine, Sport, Magazine, Culture, Jeunesse… Orange si un type est commun.",
  },
  debut: {
    header: "Débuts à la télé",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Décennie des débuts à la télévision (flèche avant / après).",
    order: DECADES.map(decade),
  },
  status: { header: "Statut", fonction: "Classique", columnWidth: "small", description: "Vivant ou Mort." },
  birthCity: {
    header: "Ville natale",
    fonction: "Indice",
    hint: { prompt: "Ville natale", icon: "FaMapMarkerAlt", order: 1 },
  },
  show: {
    header: "Émission",
    fonction: "Indice",
    hint: { prompt: "Émission emblématique", icon: "FaTv", order: 2 },
  },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
  },
  aliases: { header: "Alias", fonction: "Recherche" },
};

const fieldPrevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => {
    const v = c[key];
    return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== "";
  }).length;
  fieldPrevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const universe = {
  id: "personnalites-tele",
  name: "Personnalités télé françaises",
  category: "personnalites",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};

fs.writeFileSync(path.join(ROOT, "data/personnalites-tele.json"), JSON.stringify(universe, null, 2) + "\n");
console.log(`${characters.length} personnalités écrites dans data/personnalites-tele.json`);
