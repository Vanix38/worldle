import { execFileSync } from "node:child_process";
// Construit data/apex-legends.json (+ data/abilities/apex-legends.json) à partir de scripts/apex-legends/legends.tsv.
// Sources : apexlegends.wiki.gg (fiches légendes, décembre 2026) et help.ea.com/fr (noms FR des classes et compétences).
// Usage : node scripts/apex-legends/build-apex-legends.mjs [chemin.csv]  (CSV de relecture optionnel, séparateur ;)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const tsv = fs.readFileSync(path.join(root, "scripts/apex-legends/legends.tsv"), "utf8").trim().split("\n");
const header = tsv.shift().split("\t");
const rows = tsv.map((line) => Object.fromEntries(line.split("\t").map((v, i) => [header[i], v.trim()])));
const list = (v) => (v ? v.split("|").map((s) => s.trim()).filter(Boolean) : []);

const seasonLabel = (n) => `Saison ${n}`;
// Ordre des saisons groupé par année de sortie (écran de réglages).
const order = {};
for (const r of [...rows].sort((a, b) => Number(a.season) - Number(b.season))) {
  const year = r.releaseDate.slice(0, 4);
  order[year] ??= [];
  if (!order[year].includes(seasonLabel(r.season))) order[year].push(seasonLabel(r.season));
}

const characters = rows.map((r) => ({
  id: r.id,
  name: r.name,
  aliases: list(r.realName),
  gender: r.gender,
  legendClass: r.class,
  species: r.species,
  homeworld: r.homeworld,
  age: r.age === "?" ? "?" : /^~/.test(r.age) ? r.age : Number(r.age),
  season: seasonLabel(r.season),
  passive: r.passive,
  tactical: r.tactical,
  ultimate: r.ultimate,
}));

const universe = {
  id: "apex-legends",
  name: "Apex Legends",
  category: "jeux-video",
  hintInterval: 5,
  fieldMapping: {
    gender: {
      header: "Genre",
      fonction: "Classique",
      columnWidth: "small",
      description: "Homme, Femme ou Non-binaire (Bloodhound).",
    },
    legendClass: {
      header: "Classe",
      fonction: "Classique",
      description: "Classe officielle de la légende : Assaut, Escarmouche, Reconnaissance, Soutien ou Contrôle.",
    },
    species: {
      header: "Espèce",
      fonction: "Classique",
      description: "Humain, Simulacre (Revenant, Ash) ou Robot (Pathfinder, un MRVN).",
    },
    homeworld: {
      header: "Planète d'origine",
      fonction: "Classique",
      description: "Planète natale d'après le wiki (Talos, Solace, Psamathe, Gaea, Salvo, Boreas…). « Inconnue » si le jeu ne la donne pas.",
    },
    age: {
      header: "Âge",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Âge officiel ; la flèche indique si la légende est plus vieille ou plus jeune. Revenant et Ash : âge total, corps de simulacre compris. « ? » si inconnu.",
    },
    season: {
      header: "Saison",
      fonction: "Comparaison",
      order,
      description: "Saison d'arrivée de la légende (Saison 0 = lancement, février 2019) ; la flèche indique si elle est arrivée avant ou après.",
      progressFilter: {
        title: "Quelles saisons ?",
        description: "Coche les saisons (ou les années) des légendes à deviner. Seules les légendes sorties à ces saisons-là pourront être à deviner.",
        allLabel: "Toutes les saisons (sans limite)",
        allSelectedSummary: "Toutes les saisons",
      },
    },
    passive: {
      header: "Passif",
      fonction: "Indice",
      description: "Indice 1 : nom français de la capacité passive.",
      hint: { prompt: "Passif", icon: "FaRunning", order: 1 },
    },
    tactical: {
      header: "Tactique",
      fonction: "Indice",
      description: "Indice 2 : nom français de la capacité tactique.",
      hint: { prompt: "Tactique", icon: "FaCrosshairs", order: 2 },
    },
    ultimate: {
      header: "Ultime",
      fonction: "Indice",
      description: "Indice 3 : nom français de la capacité ultime.",
      hint: { prompt: "Ultime", icon: "FaBolt", order: 3 },
    },
    aliases: {
      header: "Alias",
      fonction: "Recherche",
      description: "Vrai nom (recherche uniquement).",
    },
  },
  characters,
};

fs.writeFileSync(path.join(root, "data/apex-legends.json"), JSON.stringify(universe, null, 2) + "\n");
// Colonnes et indices ajoutés après coup (scripts/extra-fields/apex-legends.*)
execFileSync("python3", [path.join(root, "scripts/extra-fields/apply.py"), "apex-legends"], { stdio: "inherit" });
console.log(`data/apex-legends.json : ${characters.length} légendes`);

// Mode Compétence : écrit seulement les compétences dont l'icône existe.
const abDir = path.join(root, "public/universes/apex-legends/abilities");
if (fs.existsSync(abDir)) {
  const out = {};
  for (const r of rows) {
    const items = [
      { key: "P", name: r.passive, id: "passif" },
      { key: "Q", name: r.tactical, id: "tactique" },
      { key: "Z", name: r.ultimate, id: "ultime" },
    ].filter((a) => fs.existsSync(path.join(abDir, `${r.id}-${a.id}.webp`)));
    if (items.length) out[r.id] = items;
  }
  const data = {
    source: "apexlegends.wiki.gg (icônes) + help.ea.com/fr (noms), décembre 2026",
    noun: "légende",
    glyph: true,
    keys: [
      { key: "P", label: "Passif" },
      { key: "Q", label: "Tactique" },
      { key: "Z", label: "Ultime" },
    ],
    characters: out,
  };
  fs.writeFileSync(path.join(root, "data/abilities/apex-legends.json"), JSON.stringify(data, null, 2) + "\n");
  console.log(`data/abilities/apex-legends.json : ${Object.values(out).flat().length} icônes`);
}

const csvPath = process.argv[2];
if (csvPath) {
  const esc = (v) => {
    const s = Array.isArray(v) ? v.join(", ") : String(v ?? "");
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["Légende", "Vrai nom", "Genre", "Classe", "Espèce", "Planète d'origine", "Âge", "Saison", "Sortie", "Passif (indice 1)", "Tactique (indice 2)", "Ultime (indice 3)", "Passif EN", "Tactique EN", "Ultime EN"];
  const out = [
    head.join(";"),
    ...rows.map((r) =>
      [r.name, list(r.realName), r.gender, r.class, r.species, r.homeworld, r.age, seasonLabel(r.season), r.releaseDate, r.passive, r.tactical, r.ultimate, r.passiveEn, r.tacticalEn, r.ultimateEn]
        .map(esc)
        .join(";"),
    ),
  ].join("\n");
  fs.writeFileSync(csvPath, "﻿" + out + "\n");
  console.log(`CSV : ${csvPath}`);
}
