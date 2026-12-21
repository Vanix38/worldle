/**
 * Univers Valorant : agents.csv (colonnes écrites à la main) + api-agents.json (noms FR
 * des agents et des compétences, valorant-api.com) → data/valorant.json et
 * data/abilities/valorant.json (mode « Compétence »).
 *
 *   node scripts/valorant/build-valorant.mjs
 */
import fs from "fs";
import path from "path";

const dir = path.dirname(new URL(import.meta.url).pathname);
const root = path.join(dir, "..", "..");
const api = JSON.parse(fs.readFileSync(path.join(dir, "api-agents.json"), "utf8"));
const lines = fs.readFileSync(path.join(dir, "agents.csv"), "utf8").trim().split(/\r?\n/);
const head = lines.shift().split(";");
const rows = lines.map((l) => Object.fromEntries(l.split(";").map((v, i) => [head[i], v.trim()])));

/** Ultime qui contient le nom de l'agent → passif à la place (comme LoL). */
const ULT_OVERRIDE = { viper: "Passive" };
/** Alias de recherche en plus du vrai nom. */
const EXTRA_ALIASES = { "kay-o": ["KAYO", "KAY-O", "Kayo"] };

const byId = Object.fromEntries(api.agents.map((a) => [a.id, a]));
const characters = rows.map((r) => {
  const a = byId[r.id];
  if (!a) throw new Error(`Agent inconnu dans l'API : ${r.id}`);
  const slot = (s) => a.abilities.find((x) => x.slot === s)?.fr;
  const aliases = [...(EXTRA_ALIASES[r.id] ?? [])];
  if (r.realName) aliases.push(r.realName);
  return {
    id: r.id,
    name: a.name,
    aliases,
    gender: r.gender,
    role: r.role,
    origin: r.origin,
    continent: r.continent,
    nature: r.nature,
    releaseYear: Number(r.releaseDate.slice(0, 4)),
    mainType: r.mainType,
    element: r.element.split("|"),
    ultPoints: Number(r.ultPoints),
    basic: slot("Grenade"),
    signature: slot("Ability2"),
    ultimate: slot(ULT_OVERRIDE[r.id] ?? "Ultimate"),
  };
});
characters.sort((x, y) => x.name.localeCompare(y.name, "fr"));

const universe = {
  id: "valorant",
  name: "Valorant",
  hintInterval: 5,
  gridFields: ["role", "gender", "origin", "continent", "nature", "releaseYear", "mainType", "element", "ultPoints"],
  fieldMapping: {
    gender: {
      header: "Genre",
      fonction: "Classique",
      columnWidth: "small",
      description: "Homme, Femme, Non-binaire (Clove) ou Aucun (KAY/O, robot).",
    },
    role: {
      header: "Rôle",
      fonction: "Classique",
      description: "Rôle officiel dans le jeu : Duelliste, Initiateur, Contrôleur ou Sentinelle.",
    },
    origin: {
      header: "Origine",
      fonction: "Classique",
      description:
        "Pays d'origine d'après le site officiel et le Protocole VALORANT. « Inconnue » pour Omen et Vyse ; KAY/O vient d'un futur alternatif.",
    },
    continent: {
      header: "Continent",
      fonction: "Classique",
      description: "Continent du pays d'origine (le Mexique compte en Amérique du Nord, la Turquie et la Russie selon leur grande ville).",
    },
    nature: {
      header: "Nature",
      fonction: "Classique",
      description:
        "Radiant (pouvoirs nés de la radianite), Non-Radiant (humain qui se bat avec sa technologie) ou Robot (KAY/O).",
    },
    releaseYear: {
      header: "Sortie",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Année de sortie de l'agent ; la flèche indique s'il est sorti avant ou après.",
      progressFilter: {
        title: "Quelles années de sortie ?",
        description:
          "Coche les années de sortie des agents à deviner. Seuls les agents sortis ces années-là pourront être à deviner.",
        allLabel: "Toutes les années (sans limite)",
        allSelectedSummary: "Toutes les années",
      },
    },
    mainType: {
      header: "Type de sort",
      fonction: "Classique",
      description:
        "Type de sort principal de l'agent : Fumée, Soin, Dégâts, Mobilité, Pièges, Repérage, Aveuglement, Étourdissement, Neutralisation (coupe les capacités adverses) ou Protection.",
    },
    element: {
      header: "Élément",
      fonction: "Multivalue",
      description:
        "Élément ou thème de ses pouvoirs (Feu, Ombres, Eau, Son, Technologie…). Orange si au moins un élément est commun.",
    },
    ultPoints: {
      header: "Coût ultime",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Points d'ultime nécessaires (patch actuel, d'après le wiki Valorant). La flèche indique si l'ultime coûte plus ou moins.",
    },
    basic: {
      header: "Capacité C",
      fonction: "Indice",
      description: "Indice 1 : nom français de la capacité de la touche C.",
      hint: { prompt: "Capacité C", icon: "FaCube", order: 1 },
    },
    signature: {
      header: "Signature",
      fonction: "Indice",
      description: "Indice 2 : nom français de la capacité signature (touche E).",
      hint: { prompt: "Capacité signature", icon: "FaCrosshairs", order: 2 },
    },
    ultimate: {
      header: "Ultime",
      fonction: "Indice",
      description: "Indice 3 : nom français de l'ultime (Viper : son passif, l'ultime contient son nom).",
      hint: { prompt: "Ultime", icon: "FaBolt", order: 3 },
    },
    aliases: {
      header: "Alias",
      fonction: "Recherche",
      description: "Vrai nom de l'agent quand il est connu, et orthographes sans barre oblique (recherche uniquement).",
    },
  },
};
const fields = Object.keys(universe.fieldMapping);
universe.fieldPrevalence = Object.fromEntries(
  fields.map((f) => [
    f,
    Math.round((characters.filter((c) => (Array.isArray(c[f]) ? c[f].length : c[f] !== undefined && c[f] !== "")).length / characters.length) * 1000) / 1000,
  ])
);
universe.characters = characters;
fs.writeFileSync(path.join(root, "data", "valorant.json"), JSON.stringify(universe, null, 2) + "\n");

/** Mode Compétence : touches du jeu (C, Q, E, X) + passif quand il existe. */
const KEY_BY_SLOT = { Grenade: "C", Ability1: "Q", Ability2: "E", Ultimate: "X", Passive: "P" };
const abilities = {
  source: api.source,
  noun: "agent",
  glyph: true,
  keys: [
    { key: "C", label: "C" },
    { key: "Q", label: "Q" },
    { key: "E", label: "E" },
    { key: "X", label: "X (ultime)" },
    { key: "P", label: "Passif" },
  ],
  characters: Object.fromEntries(
    characters.map((c) => [
      c.id,
      byId[c.id].abilities
        .filter((x) => KEY_BY_SLOT[x.slot])
        // Passifs sans icône dans l'API : ignorés (l'icône doit exister).
        .filter((x) => fs.existsSync(path.join(root, "public", "universes", "valorant", "abilities", `${c.id}-${KEY_BY_SLOT[x.slot]}.webp`)))
        .map((x) => ({ key: KEY_BY_SLOT[x.slot], name: x.fr })),
    ])
  ),
};
fs.writeFileSync(path.join(root, "data", "abilities", "valorant.json"), JSON.stringify(abilities, null, 2) + "\n");
console.log(`${characters.length} agents`);
