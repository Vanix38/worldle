#!/usr/bin/env node
/**
 * Construit data/league-of-legends.json (173 champions jouables).
 * Pas de difficulté ni de progression : la partie se lance sans écran de réglages (choix de Vanix).
 *
 * Sources (dans scripts/lol/) :
 *  - ddragon.csv : Data Dragon fr_FR (nom FR, titre, classes, ressource, nom de l'ultime)
 *  - roster.txt  : écrit à la main d'après le wiki LoL et le site Universe de Riot
 *                  (genre, espèce, origine, faction, postes, portée, année, dégâts, rôle, alias)
 *
 * Nouveau champion : ajouter une ligne dans les deux fichiers puis relancer.
 * Usage : node scripts/lol/build-lol.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "league-of-legends.json");

const lines = (f) =>
  fs
    .readFileSync(path.join(DIR, f), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"));

const CLASSES = {
  Fighter: "Combattant",
  Mage: "Mage",
  Assassin: "Assassin",
  Marksman: "Tireur",
  Tank: "Tank",
  Support: "Support",
};
const POSTES = { H: "Haut", J: "Jungle", M: "Milieu", B: "Bas", S: "Support" };
const POSTE_ORDER = ["Haut", "Jungle", "Milieu", "Bas", "Support"];

/** Ressource Data Dragon → famille (Mundo et Zac : la santé, d'après le wiki). */
function ressource(id, partype) {
  if (id === "DrMundo" || id === "Zac") return "Santé";
  if (partype === "Mana" || partype === "Énergie") return partype;
  if (!partype || partype === "Aucune") return "Aucune";
  if (partype === "Rage" || (partype === "Fureur" && id !== "Briar")) return "Fureur";
  return "Spéciale";
}

/** Indice 2 : l'ultime, sauf quand il contient le nom ou répète le titre. */
const ULT_OVERRIDE = {
  Amumu: "Toucher maudit (passif)",
  Gnar: "Rage génique (passif)",
  Jax: "Acharnement (passif)",
};

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const dd = {};
for (const l of lines("ddragon.csv")) {
  const [id, name, title, tags, partype, ult] = l.split(";");
  dd[id] = { name, title, tags: tags.split("+"), partype, ult };
}

const characters = [];
const problems = [];
for (const l of lines("roster.txt")) {
  const f = l.split("|");
  if (f.length !== 11) {
    problems.push(`${f[0]} : ${f.length} champs au lieu de 11`);
    continue;
  }
  const [id, gender, species, origin, faction, postes, range, year, dmg, role, aliases] = f;
  const d = dd[id];
  if (!d) {
    problems.push(`${id} absent de ddragon.csv`);
    continue;
  }
  const ult = ULT_OVERRIDE[id] ?? d.ult;
  const nameWords = norm(d.name)
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2);
  for (const [label, text] of [
    ["rôle", role],
    ["ultime", ult],
    ["titre", d.title],
  ]) {
    if (nameWords.some((w) => norm(text).split(/[^a-z]+/).includes(w)))
      problems.push(`${d.name} : le nom apparaît dans l'indice ${label} (« ${text} »)`);
  }
  const multi = (s) => (s.includes("/") ? s.split("/") : s);
  const alias = aliases ? aliases.split("/").filter(Boolean) : [];
  if (norm(id) !== norm(d.name).replace(/[^a-z0-9]/g, "") && !alias.includes(id)) alias.unshift(id);
  characters.push({
    id: slug(d.name),
    name: d.name,
    aliases: [...new Set(alias.filter((a) => a !== d.name))],
    gender: multi(gender),
    species: multi(species),
    origin,
    faction: multi(faction),
    class: multi(d.tags.map((t) => CLASSES[t]).join("/")),
    position: multi(
      postes
        .split("/")
        .map((p) => POSTES[p])
        .sort((a, b) => POSTE_ORDER.indexOf(a) - POSTE_ORDER.indexOf(b))
        .join("/")
    ),
    range: range === "M" ? "Mêlée" : "Distance",
    resource: ressource(id, d.partype),
    damage: dmg === "P" ? "Physiques" : "Magiques",
    releaseYear: Number(year),
    lore: role,
    ultimate: ult,
    title: d.title,
  });
  if (!POSTES[postes.split("/")[0]]) problems.push(`${id} : poste inconnu ${postes}`);
}
for (const id of Object.keys(dd))
  if (!characters.some((c) => c.name === dd[id].name)) problems.push(`${id} absent de roster.txt`);

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
characters.sort((a, b) => a.name.localeCompare(b.name, "fr"));

const fieldMapping = {
  gender: {
    header: "Genre",
    fonction: "Multivalue",
    columnWidth: "small",
    description: "Homme, Femme ou Aucun (créatures et démons sans genre). Kindred : Femme et Homme (l'Agneau et le Loup).",
  },
  species: {
    header: "Espèce",
    fonction: "Multivalue",
    description:
      "Grandes familles d'après le wiki LoL : Humain, Yordle, Vastaya, Darkin, Créature du Néant, Mort-vivant, Esprit, Ascendant, Démon, Golem, Dragon, Céleste… Hybrides : Humain + Aspect (hôtes d'un Aspect de Targon), Humain + Darkin (Kayn, Varus), Humain + Dragon (Shyvana). Orange si une espèce est commune.",
  },
  origin: {
    header: "Origine",
    fonction: "Classique",
    description:
      "Région de naissance d'après le wiki LoL (Demacia, Noxus, Ionia, Freljord, Piltover, Zaun, Bilgewater, Shurima, Targon, Îles obscures, Camavor, Ixtal, Bandle, Néant, Icathia, Royaume céleste, Royaume des esprits…).",
  },
  faction: {
    header: "Faction",
    fonction: "Multivalue",
    description:
      "Région ou groupe actuel : la faction officielle du site Universe de Riot, plus les grands groupes du lore (Ordre Kinkou, Ordre de l'Ombre, Rose noire, Sentinelles de la lumière, Darkin, Avarosans, Griffes d'hiver, Trifarix…). « Sans faction » pour les errants. Orange si une faction est commune.",
  },
  class: {
    header: "Classe",
    fonction: "Multivalue",
    description: "Classes officielles du jeu (Combattant, Mage, Assassin, Tireur, Tank, Support). Orange si une classe est commune.",
  },
  position: {
    header: "Poste",
    fonction: "Multivalue",
    description: "Postes où le champion est joué (Haut, Jungle, Milieu, Bas, Support), d'après le wiki LoL. Orange si un poste est commun.",
  },
  range: { header: "Portée", fonction: "Classique", columnWidth: "small", description: "Mêlée ou Distance (attaque de base)." },
  resource: {
    header: "Ressource",
    fonction: "Classique",
    columnWidth: "small",
    description:
      "Mana, Énergie, Fureur (Fureur ou Rage), Santé (Dr. Mundo, Zac), Aucune, ou Spéciale (ressource propre au champion : Puits de sang, Courage, Flux…).",
  },
  damage: {
    header: "Dégâts",
    fonction: "Classique",
    description: "Type de dégâts principal (adaptatif) : Physiques ou Magiques.",
  },
  releaseYear: {
    header: "Sortie",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Année de sortie du champion ; la flèche indique s'il est sorti avant ou après.",
    // Écran de réglages : le joueur choisit les années de sortie des champions à deviner.
    progressFilter: {
      title: "Quelles années de sortie ?",
      description:
        "Coche les années de sortie des champions à deviner. Seuls les champions sortis ces années-là pourront être à deviner.",
      allLabel: "Toutes les années (sans limite)",
      allSelectedSummary: "Toutes les années",
    },
  },
  lore: {
    header: "Rôle",
    fonction: "Indice",
    description: "Indice 1 : rôle dans le lore, écrit à la main, sans jamais le nom.",
    hint: { prompt: "Rôle dans le lore", icon: "FaUserTag", order: 1 },
  },
  ultimate: {
    header: "Ultime",
    fonction: "Indice",
    description: "Indice 2 : nom français du sort ultime (le passif quand l'ultime contient le nom).",
    hint: { prompt: "Ultime", icon: "FaBolt", order: 2 },
  },
  title: {
    header: "Titre",
    fonction: "Indice",
    description: "Indice 3 : titre officiel du champion.",
    hint: { prompt: "Titre", icon: "FaCrown", order: 3 },
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Nom anglais, orthographe sans apostrophe et surnoms de joueurs (recherche uniquement)." },
};

const keys = Object.keys(fieldMapping);
const fieldPrevalence = {};
for (const k of keys) {
  const filled = characters.filter((c) => {
    const v = c[k];
    return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== "";
  }).length;
  fieldPrevalence[k] = Math.round((filled / characters.length) * 1000) / 1000;
}

const out = {
  id: "league-of-legends",
  name: "League of Legends",
  hintInterval: 5,
  // Mode « Grille » : colonnes utilisées comme critères (pas Origine, trop proche de Faction)
  gridFields: ["faction", "species", "class", "position", "range", "resource", "damage", "gender", "releaseYear"],
  fieldMapping,
  fieldPrevalence,
  characters,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
console.log(`${characters.length} champions → ${path.relative(ROOT, OUT)}`);
