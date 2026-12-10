/**
 * Univers Pokémon (les espèces) : data/pokemon.json depuis les CSV de PokeAPI
 * (github.com/PokeAPI/pokeapi, data/v2/csv), téléchargés dans scripts/pokemon/.cache/.
 *
 *   node scripts/pokemon/build-pokemon.mjs
 *
 * Images : scripts/pokemon/fetch-images.py (artworks officiels → webp 400 px).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const CACHE = path.join(ROOT, "scripts/pokemon/.cache");
const BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/";
const FR = "5";
const EN = "9";

const FILES = [
  "pokemon_species", "pokemon_species_names", "pokemon", "pokemon_types", "type_names",
  "pokemon_colors", "pokemon_color_names", "pokemon_egg_groups", "egg_group_prose",
  "pokemon_abilities", "ability_names", "pokemon_species_flavor_text",
];

function parseCsv(text) {
  const rows = [];
  let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n") { row.push(cur); rows.push(row); row = []; cur = ""; }
    else if (ch !== "\r") cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

async function load(name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `${name}.csv`);
  if (!fs.existsSync(file)) {
    const res = await fetch(BASE + name + ".csv");
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    fs.writeFileSync(file, await res.text());
  }
  return parseCsv(fs.readFileSync(file, "utf8"));
}

const T = {};
for (const f of FILES) T[f] = await load(f);

const byLang = (rows, idKey, lang, valKey = "name") =>
  new Map(rows.filter((r) => r.local_language_id === lang).map((r) => [r[idKey], r[valKey]]));

const typeFr = byLang(T.type_names, "type_id", FR);
const colorFr = byLang(T.pokemon_color_names, "pokemon_color_id", FR);
const eggFr = byLang(T.egg_group_prose, "egg_group_id", FR);
const abilityFr = byLang(T.ability_names, "ability_id", FR);
const nameFr = byLang(T.pokemon_species_names, "pokemon_species_id", FR);
const nameEn = byLang(T.pokemon_species_names, "pokemon_species_id", EN);
const genusFr = byLang(T.pokemon_species_names, "pokemon_species_id", FR, "genus");

const species = T.pokemon_species.filter((s) => Number(s.id) < 10000);
const speciesById = new Map(species.map((s) => [s.id, s]));
const defaultPokemon = new Map(
  T.pokemon.filter((p) => p.is_default === "1").map((p) => [p.species_id, p])
);

const typesOf = new Map();
for (const r of T.pokemon_types) {
  if (!typesOf.has(r.pokemon_id)) typesOf.set(r.pokemon_id, []);
  typesOf.get(r.pokemon_id)[Number(r.slot) - 1] = typeFr.get(r.type_id);
}
const abilitiesOf = new Map();
for (const r of T.pokemon_abilities) {
  if (r.is_hidden === "1") continue;
  if (!abilitiesOf.has(r.pokemon_id)) abilitiesOf.set(r.pokemon_id, []);
  abilitiesOf.get(r.pokemon_id).push([Number(r.slot), abilityFr.get(r.ability_id)]);
}
const eggsOf = new Map();
for (const r of T.pokemon_egg_groups) {
  if (!eggsOf.has(r.species_id)) eggsOf.set(r.species_id, []);
  eggsOf.get(r.species_id).push(r.egg_group_id === "15" ? "Aucun" : eggFr.get(r.egg_group_id));
}
// Dernière description française (version la plus récente).
const flavorOf = new Map();
for (const r of T.pokemon_species_flavor_text) {
  if (r.language_id !== FR) continue;
  const prev = flavorOf.get(r.species_id);
  if (!prev || Number(r.version_id) > prev.v) flavorOf.set(r.species_id, { v: Number(r.version_id), t: r.flavor_text });
}

function stageOf(s) {
  let n = 1, cur = s;
  while (cur.evolves_from_species_id) {
    n++;
    cur = speciesById.get(cur.evolves_from_species_id);
  }
  return n;
}

const slug = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[♀]/g, "-f").replace(/[♂]/g, "-m")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function maskName(text, names) {
  let t = text.replace(/[\n\f­]+/g, " ").replace(/\s+/g, " ").trim();
  for (const n of names) {
    if (!n) continue;
    const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    t = t.replace(new RegExp(esc, "gi"), "???");
  }
  return t;
}

function genusOf(id) {
  const g = (genusFr.get(id) || "").trim();
  if (!g) return "?";
  return /^Pokémon\b/i.test(g) ? g : `Pokémon ${g}`;
}

function category(s) {
  if (s.is_mythical === "1") return "Fabuleux";
  if (s.is_legendary === "1") return "Légendaire";
  if (s.is_baby === "1") return "Bébé";
  return "Normal";
}

const characters = [];
const missing = [];
for (const s of species.sort((a, b) => Number(a.id) - Number(b.id))) {
  const p = defaultPokemon.get(s.id);
  const types = typesOf.get(p.id).filter(Boolean);
  const fr = nameFr.get(s.id);
  const en = nameEn.get(s.id);
  const abilities = (abilitiesOf.get(p.id) ?? []).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const flavor = flavorOf.get(s.id);
  if (!flavor) missing.push(`${s.id} ${fr} (description)`);
  const c = {
    id: slug(fr),
    name: fr,
    number: Number(s.id),
    type1: types[0],
    type2: types[1] ?? "Aucun",
    generation: Number(s.generation_id),
    stage: stageOf(s),
    color: colorFr.get(s.color_id),
    eggGroups: eggsOf.get(s.id) ?? ["Aucun"],
    height: Number(p.height) / 10,
    weight: Number(p.weight) / 10,
    kind: category(s),
    abilities: abilities.join(" / "),
    genus: genusOf(s.id),
    pokedex: flavor ? maskName(flavor.t, [fr, en]) : "?",
  };
  const aliases = [en, `#${s.id}`, String(s.id).padStart(4, "0")].filter((a) => a && a !== fr);
  if (aliases.length) c.aliases = aliases;
  characters.push(c);
}

const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  type1: { header: "Type 1", fonction: "Classique", columnWidth: "small", description: "Premier type du Pokémon (forme de base, types actuels des jeux)." },
  type2: { header: "Type 2", fonction: "Classique", columnWidth: "small", description: "Second type, « Aucun » s'il n'en a qu'un." },
  generation: {
    header: "Gén.", fonction: "ComparaisonChiffre", columnWidth: "small",
    description: "Génération où le Pokémon est apparu (1 : Rouge/Bleu … 9 : Écarlate/Violet) ; la flèche indique s'il est plus récent ou plus ancien.",
    progressFilter: {
      title: "Quelles générations ?",
      description: "Coche les générations des Pokémon à deviner. Seuls les Pokémon apparus dans ces générations pourront être à deviner.",
      allLabel: "Toutes les générations (sans limite)",
      allSelectedSummary: "Toutes les générations",
    },
  },
  stage: { header: "Stade", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Stade d'évolution : 1 (forme de base, bébés compris), 2 (première évolution), 3 (seconde évolution). Pikachu est au stade 2 car Pichu évolue en Pikachu." },
  color: { header: "Couleur", fonction: "Classique", columnWidth: "small", description: "Couleur officielle du Pokédex (recherche par couleur des jeux)." },
  eggGroups: { header: "Groupes d'œufs", fonction: "Multivalue", description: "Groupes d'œufs (reproduction). « Aucun » pour les Pokémon qui ne peuvent pas se reproduire (groupe « Inconnu » des jeux : légendaires, bébés…)." },
  height: { header: "Taille (m)", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Taille en mètres d'après le Pokédex." },
  weight: { header: "Poids (kg)", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Poids en kilogrammes d'après le Pokédex." },
  kind: { header: "Statut", fonction: "Classique", description: "Légendaire, Fabuleux, Bébé ou Normal." },
  abilities: { header: "Talents", fonction: "Indice", description: "Indice 1 : talents du Pokémon (hors talent caché).", hint: { prompt: "Talents", icon: "FaStar", order: 1 } },
  genus: { header: "Catégorie", fonction: "Indice", description: "Indice 2 : catégorie du Pokédex (« Pokémon Graine », « Pokémon Souris »…).", hint: { prompt: "Catégorie Pokédex", icon: "FaTag", order: 2 } },
  pokedex: { header: "Pokédex", fonction: "Indice", description: "Indice 3 : description du Pokédex (jeux les plus récents), nom masqué par « ??? ».", hint: { prompt: "Pokédex", icon: "FaBook", order: 3 } },
  aliases: { header: "Alias", fonction: "Recherche", description: "Nom anglais et numéro du Pokédex national (recherche uniquement)." },
};

const prevalence = {};
for (const k of Object.keys(fieldMapping)) {
  prevalence[k] = Math.round((characters.filter((c) => c[k] !== undefined && c[k] !== "?").length / characters.length) * 1000) / 1000;
}

const out = {
  id: "pokemon",
  name: "Pokémon",
  hintInterval: 5,
  gridFields: ["type1", "type2", "generation", "stage", "color", "eggGroups", "kind"],
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.map(({ number, ...c }) => c),
};
fs.writeFileSync(path.join(ROOT, "data/pokemon.json"), JSON.stringify(out, null, 2) + "\n");
fs.writeFileSync(path.join(ROOT, "scripts/pokemon/numbers.json"), JSON.stringify(Object.fromEntries(characters.map((c) => [c.id, c.number]))) + "\n");
console.log(`${characters.length} Pokémon écrits dans data/pokemon.json`);
if (missing.length) console.log(`Sans description FR (${missing.length}) :\n` + missing.join("\n"));
