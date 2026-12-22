/**
 * Mode « Contre-type » : data/contretype/pokemon.json (table des types + attaques en français)
 * depuis les CSV de PokeAPI, téléchargés dans scripts/pokemon/.cache/.
 *
 *   node scripts/pokemon/build-contretype.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CACHE = path.join(ROOT, "scripts/pokemon/.cache");
const BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/";
const FR = "5";

/** Puissance des attaques proposées, assez proche pour que seul le type compte. */
const MIN_POWER = 60;
const MAX_POWER = 120;
/** Attaque apprise par au moins autant de Pokémon (évite les attaques signature peu connues). */
const MIN_LEARNERS = 10;

/** Type variable, efficacité à part ou condition qui fait souvent échouer l'attaque. */
const EXCLUDED_MOVES = new Set([
  "freeze-dry", "flying-press", "thousand-arrows", "weather-ball", "judgment", "multi-attack", "techno-blast",
  "natural-gift", "revelation-dance", "terrain-pulse", "raging-bull", "ivy-cudgel", "tera-blast", "tera-starstorm",
  "aura-wheel", "hidden-power", "dream-eater", "synchronoise", "last-resort", "sucker-punch", "thunderclap",
  "focus-punch", "belch", "snore", "burn-up", "double-shock", "steel-roller", "upper-hand", "poltergeist",
]);

/**
 * Talents qui changent l'effet d'un type reçu : ce type n'est jamais proposé contre un Pokémon
 * qui peut avoir le talent (l'efficacité « de la table » serait fausse en combat).
 */
const ABILITY_TYPES = {
  "Lévitation": ["Sol"],
  "Absorbe-Terre": ["Sol"],
  "Absorbe-Eau": ["Eau"],
  "Lavabo": ["Eau"],
  "Peau Sèche": ["Eau", "Feu"],
  "Absorbe-Volt": ["Électrik"],
  "Motorisé": ["Électrik"],
  "Paratonnerre": ["Électrik"],
  "Torche": ["Feu"],
  "Bien Cuit": ["Feu"],
  "Ignifugé": ["Feu"],
  "Aquabulle": ["Feu"],
  "Boule de Poils": ["Feu"],
  "Isograisse": ["Feu", "Glace"],
  "Herbivore": ["Plante"],
  "Sel Purificateur": ["Spectre"],
};

async function load(name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `${name}.csv`);
  if (!fs.existsSync(file)) {
    const res = await fetch(`${BASE}${name}.csv`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    fs.writeFileSync(file, await res.text());
  }
  // Aucun champ entre guillemets dans ces fichiers.
  const [head, ...rows] = fs.readFileSync(file, "utf8").trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const [typeNames, efficacy, moves, moveNames, pokemonMoves] = await Promise.all(
  ["type_names", "type_efficacy", "moves", "move_names", "pokemon_moves"].map(load)
);

// 1–18 : les types des Pokémon (pas « ??? », Obscur ni Stellaire).
const typeFr = new Map(
  typeNames.filter((r) => r.local_language_id === FR && Number(r.type_id) <= 18).map((r) => [r.type_id, r.name])
);
const chart = {};
for (const r of efficacy) {
  const attack = typeFr.get(r.damage_type_id);
  const target = typeFr.get(r.target_type_id);
  if (!attack || !target) continue;
  (chart[attack] ??= {})[target] = Number(r.damage_factor) / 100;
}

const moveFr = new Map(moveNames.filter((r) => r.local_language_id === FR).map((r) => [r.move_id, r.name]));
const learners = new Map();
for (const r of pokemonMoves) {
  if (Number(r.pokemon_id) >= 10000) continue;
  if (!learners.has(r.move_id)) learners.set(r.move_id, new Set());
  learners.get(r.move_id).add(r.pokemon_id);
}

const movesByType = Object.fromEntries([...typeFr.values()].map((t) => [t, []]));
for (const m of moves) {
  const power = Number(m.power);
  if (!typeFr.has(m.type_id) || !(power >= MIN_POWER && power <= MAX_POWER)) continue;
  if (EXCLUDED_MOVES.has(m.identifier) || (learners.get(m.id)?.size ?? 0) < MIN_LEARNERS) continue;
  const name = moveFr.get(m.id);
  if (!name) throw new Error(`Pas de nom français : ${m.identifier}`);
  movesByType[typeFr.get(m.type_id)].push(name);
}

const universe = JSON.parse(fs.readFileSync(path.join(ROOT, "data/pokemon.json"), "utf8"));
const abilities = new Set(universe.characters.flatMap((c) => c.abilities.split(" / ")));
for (const a of Object.keys(ABILITY_TYPES)) if (!abilities.has(a)) throw new Error(`Talent inconnu : ${a}`);
for (const c of universe.characters)
  for (const t of [c.type1, c.type2]) if (t !== "Aucun" && !chart[t]) throw new Error(`Type inconnu : ${t} (${c.name})`);

const out = {
  source: "PokeAPI (github.com/PokeAPI/pokeapi, data/v2/csv)",
  typeFields: ["type1", "type2"],
  abilityField: "abilities",
  chart,
  moves: movesByType,
  abilityTypes: ABILITY_TYPES,
};
const file = path.join(ROOT, "data/contretype/pokemon.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
for (const [t, list] of Object.entries(movesByType)) console.log(`${t} (${list.length}) : ${list.join(", ")}`);
