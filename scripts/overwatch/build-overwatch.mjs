// Construit data/overwatch.json à partir de scripts/overwatch/heroes.tsv.
// Usage : node scripts/overwatch/build-overwatch.mjs [chemin.csv]  (CSV de relecture optionnel, séparateur ;)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const tsv = fs.readFileSync(path.join(root, "scripts/overwatch/heroes.tsv"), "utf8").trim().split("\n");
const header = tsv.shift().split("\t");
const rows = tsv.map((line) => Object.fromEntries(line.split("\t").map((v, i) => [header[i], v.trim()])));

const list = (v) => (v ? v.split("|").map((s) => s.trim()).filter(Boolean) : []);
const one = (arr) => (arr.length === 1 ? arr[0] : arr);

const characters = rows.map((r) => ({
  id: r.id,
  name: r.name,
  aliases: list(r.aliases),
  gender: r.gender,
  role: r.role,
  subRole: r.subRole,
  species: r.species,
  origin: r.origin,
  affiliation: one(list(r.affiliation)),
  age: r.age === "?" ? "?" : Number(r.age),
  releaseYear: Number(r.releaseYear),
  occupation: r.occupation,
  weapon: r.weapon,
  ultimate: r.ultimate,
}));

const universe = {
  id: "overwatch",
  name: "Overwatch",
  category: "jeux-video",
  hintInterval: 5,
  fieldMapping: {
    gender: {
      header: "Genre",
      fonction: "Classique",
      columnWidth: "small",
      description: "Homme, Femme, Non-binaire (Venture) ou Aucun (Bastion).",
    },
    role: {
      header: "Rôle",
      fonction: "Classique",
      columnWidth: "small",
      description: "Rôle dans Overwatch : Tank, Dégâts ou Soutien (Sombra est Soutien depuis octobre 2026).",
    },
    subRole: {
      header: "Sous-rôle",
      fonction: "Classique",
      description:
        "Sous-rôle officiel (2026). Tank : Indéfectible, Engagement, Colosse. Dégâts : Spécialiste en précision, Attaque par les flancs, Spécialiste, Reconnaissance. Soutien : Tactique, Secouriste, Survie.",
    },
    species: {
      header: "Espèce",
      fonction: "Classique",
      description: "Humain, Omniaque, Cyborg (Genji, Sojourn, Emre), IA (Écho) ou Animal (Winston, Bouldozer, Jetpack Cat).",
    },
    origin: {
      header: "Origine",
      fonction: "Classique",
      description: "Pays d'origine d'après la fiche officielle Blizzard (Lune pour Winston et Bouldozer, Mars pour Juno).",
    },
    affiliation: {
      header: "Affiliation",
      fonction: "Multivalue",
      description:
        "Organisations auxquelles le héros appartient ou a appartenu (Overwatch, Blackwatch, La Griffe, Junkers, Vishkar, Clan Shimada…). Orange si une affiliation est commune.",
    },
    age: {
      header: "Âge",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Âge officiel (fiche Blizzard) ; la flèche indique si le héros est plus vieux ou plus jeune. « ? » si inconnu.",
    },
    releaseYear: {
      header: "Sortie",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Année d'arrivée du héros dans le jeu ; la flèche indique s'il est sorti avant ou après.",
      progressFilter: {
        title: "Quelles années de sortie ?",
        description:
          "Coche les années de sortie des héros à deviner. Seuls les héros sortis ces années-là pourront être à deviner.",
        allLabel: "Toutes les années (sans limite)",
        allSelectedSummary: "Toutes les années",
      },
    },
    occupation: {
      header: "Métier",
      fonction: "Indice",
      description: "Indice 1 : métier ou fonction d'après la fiche officielle (sans le nom du héros).",
      hint: { prompt: "Métier", icon: "FaUserTag", order: 1 },
    },
    weapon: {
      header: "Arme",
      fonction: "Indice",
      description: "Indice 2 : nom français de l'arme principale.",
      hint: { prompt: "Arme", icon: "FaCrosshairs", order: 2 },
    },
    ultimate: {
      header: "Capacité ultime",
      fonction: "Indice",
      description: "Indice 3 : nom français de la capacité ultime.",
      hint: { prompt: "Capacité ultime", icon: "FaBolt", order: 3 },
    },
    aliases: {
      header: "Alias",
      fonction: "Recherche",
      description: "Nom anglais et vrai nom (recherche uniquement).",
    },
  },
  characters,
};

fs.writeFileSync(path.join(root, "data/overwatch.json"), JSON.stringify(universe, null, 2) + "\n");
console.log(`data/overwatch.json : ${characters.length} héros`);

const csvPath = process.argv[2];
if (csvPath) {
  const cols = ["name", "aliases", "gender", "role", "subRole", "species", "origin", "affiliation", "age", "releaseYear", "occupation", "weapon", "ultimate"];
  const esc = (v) => {
    const s = Array.isArray(v) ? v.join(", ") : String(v ?? "");
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["Nom", "Alias", "Genre", "Rôle", "Sous-rôle", "Espèce", "Origine", "Affiliation", "Âge", "Sortie", "Métier (indice 1)", "Arme (indice 2)", "Ultime (indice 3)"];
  const out = [head.join(";"), ...characters.map((c) => cols.map((k) => esc(c[k])).join(";"))].join("\n");
  fs.writeFileSync(csvPath, "﻿" + out + "\n");
  console.log(`CSV : ${csvPath}`);
}
