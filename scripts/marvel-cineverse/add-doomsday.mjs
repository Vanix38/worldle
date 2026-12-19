#!/usr/bin/env node
/**
 * Avengers : Doomsday (18 décembre 2026) : ajoute le film au champ « Films et œuvres » (hint3)
 * des persos vus à l'écran, et ajoute les persos qui n'existaient pas encore.
 * Idempotent. Puis : `npm run marvel-cineverse:split`.
 *
 * Sources : distribution Wikipédia EN / IMDb + listes de caméos publiées après la sortie
 * (theholofiles.com, gamerant.com, thepinknews.com, 17–18/12/2026).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const FILE = path.join(ROOT, "data/marvel-cineverse.json");
const FILM = "Avengers : Doomsday";

/** Distribution principale + rôles secondaires crédités. */
const CAST = [
  "victor_von_doom-mcu-828",
  "steve_rogers-mcu-616",
  "thor-mcu-616",
  "reed_richards-mcu-828",
  "scott_lang-mcu-616",
  "sam_wilson-mcu-616",
  "yelena_belova-mcu-616",
  "sue_storm-mcu-828",
  "ben_grimm-mcu-828",
  "benjamin_j_ben_grimm-mcu-828",
  "john_walker-mcu-616",
  "shang_chi-mcu-616",
  "peggy_carter-mcu-616",
  "loki-mcu-616",
  "scott_summers-adult-fox_x_men-10005",
  "johnny_storm-mcu-828",
  "bucky_barnes-mcu-616",
  "alexei_shostakov-mcu-616",
  "shuri-mcu-616",
  "robert_reynolds-mcu-616",
  "reynolds-mcu-616",
  "hank_mccoy-adult-fox_x_men-10005",
  "cassie_lang-mcu-616",
  "joaquin_torres-mcu-616",
  "m_baku-mcu-616",
  "kurt_wagner-fox_x_men-10005",
  "ava_starr-mcu-616",
  "raven_darkholme-fox_x_men-10005",
  "kate_bishop-mcu-616",
  "namor-mcu-616",
  "namora-mcu-616",
  "attuma-mcu-616",
  "erik_lehnsherr-adult-fox_x_men-10005",
  "charles_xavier-adult-fox_x_men-10005",
  "love-mcu-616",
  "mobius-mcu-616",
  "kamala_khan-mcu-616",
  "franklin_richards-mcu-828",
  "humanoid_experimental_robot_b_type_integrated_electronics-mcu-828",
];

/** Caméos révélés à la sortie (ouverture, coffre de Fatalis, scènes post-générique). */
const CAMEOS = [
  "logan-mcu-trn1400",
  "wade_wilson-adult-fox_x_men-10005",
  "peter_parker-raimi_verse-96283",
  "odin_borson-mcu-616",
  "peter_parker-mcu-616",
  "wanda_maximoff-mcu-616",
  "bruce_banner-mcu-616",
  "stephen_strange-mcu-616",
  "wong-mcu-616",
  "carol_danvers-mcu-616",
  "monica_rambeau-mcu-616",
  "thaddeus_ross-mcu-616",
];

/** Persos absents des données. */
const NEW = [
  {
    id: "remy_lebeau-mcu-0",
    name: "Remy LeBeau (MCU)",
    status: "En Vie",
    aliases: ["Gambit", "Remy LeBeau"],
    species: "Mutant",
    gender: "Homme",
    affiliation: "Indépendant(e)",
    firstAppearance: "Deadpool & Wolverine",
    hint1: "2024",
    hint3: `Deadpool & Wolverine, ${FILM}`,
    abilities: ["Energétiques"],
    earth: 0,
    universe: "MCU",
    difficulty: "Moyen",
    hint4: "R.L.",
    alignment: "gentil",
    actor: "Channing Tatum",
  },
];

/** Difficulté revue : Fatalis est le méchant principal du film. */
const DIFFICULTY = { "victor_von_doom-mcu-828": "Facile" };

const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const byId = new Map(data.characters.map((c) => [c.id, c]));
let added = 0;
for (const id of [...CAST, ...CAMEOS]) {
  const c = byId.get(id);
  if (!c) throw new Error(`Perso introuvable : ${id}`);
  const works = (c.hint3 || "").split(", ").filter(Boolean);
  if (!works.includes(FILM)) {
    c.hint3 = [...works, FILM].join(", ");
    added++;
  }
}
for (const n of NEW) {
  if (byId.has(n.id)) continue;
  // Insère après le dernier perso du même film d'origine.
  let at = data.characters.length;
  data.characters.forEach((c, i) => {
    if (c.firstAppearance === n.firstAppearance) at = i + 1;
  });
  data.characters.splice(at, 0, n);
  added++;
}
for (const [id, diff] of Object.entries(DIFFICULTY)) byId.get(id).difficulty = diff;
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log(`${FILM} : ${added} changements, ${data.characters.length} persos.`);
