#!/usr/bin/env node
/**
 * VisionQuest (Disney+, 13 octobre – 10 novembre 2026) : ajoute la série à l'ordre des œuvres,
 * au champ « Films et œuvres » (hint3) des persos déjà présents, et ajoute les persos manquants
 * (distribution principale + invitée, wiki MCU, 19/12/2026). Idempotent.
 * Proto-One n'est pas ajouté : son image porte son nom. Puis : `npm run marvel-cineverse:split`.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const FILE = path.join(ROOT, "data/marvel-cineverse.json");
const SERIES = "VisionQuest (Saison 1)";
/** Ordre 2026 par date de sortie. */
const ORDER_2026 = ["Wonder Man (Saison 1)", "Spider-Man : Brand New Day", SERIES, "Avengers : Doomsday"];

const EXISTING = [
  "white_vision-mcu-616",
  "ultron-mcu-616",
  "tommy_maximoff-mcu-616",
  "billy_kaplan-mcu-616",
  "f_r_i_d_a_y-mcu-616",
];

const IM = ["Iron Man", "Iron Man 2", "Iron Man 3"];
// [id, nom, alias, espèce, genre, affiliation, statut, 1ʳᵉ apparition, œuvres avant la série, capacités, difficulté, alignement, acteur]
const NEW = [
  ["j_a_r_v_i_s-mcu-616", "J.A.R.V.I.S.", ["JARVIS", "Jarvis"], "Artificiel", "Homme", "Stark Industries", "Décédé", "Iron Man", ["Iron Man", "Iron Man 2", "Avengers", "Iron Man 3", "Avengers : L'ère d'Ultron"], ["Technologiques", "Intellectuelles"], "Facile", "gentil", "Paul Bettany, James D'Arcy"],
  ["dum_e-mcu-616", "D.U.M.-E.", ["Dum-E", "DUM-E", "Dummy"], "Artificiel", "Homme", "Stark Industries", "Inconnu", "Iron Man", [...IM, "Spider-Man : Homecoming", "Spider-Man : No Way Home"], ["Technologiques"], "Moyen", "gentil", "Henry Lewis"],
  ["u-mcu-616", "U", ["U."], "Artificiel", "Homme", "Stark Industries", "Inconnu", "Iron Man", [...IM, "Spider-Man : Homecoming"], ["Technologiques"], "Difficile", "gentil", "Jonathan Sayer"],
  ["e_d_i_t_h-mcu-616", "E.D.I.T.H.", ["EDITH", "Edith Marks"], "Artificiel", "Femme", "Stark Industries", "Inconnu", "Spider-Man : Far From Home", ["Spider-Man : Far From Home"], ["Technologiques"], "Moyen", "neutre", "Emily Hampshire"],
  ["jocasta-mcu-616", "Jocasta", ["Jo Carrington"], "Artificiel", "Femme", "Indépendant(e)", "Inconnu", "Avengers : L'ère d'Ultron", ["Avengers : L'ère d'Ultron"], ["Technologiques"], "Difficile", "neutre", "T'Nia Miller"],
  ["paladin-mcu-616", "Paladin", ["Paul Denning"], "Humain", "Homme", "Indépendant(e)", "Inconnu", SERIES, [], ["Militaires", "Technologiques"], "Moyen", "neutre", "Todd Stashwick"],
  ["lisa_molinari-mcu-616", "Lisa Molinari", [], "Humain", "Femme", "Indépendant(e)", "Inconnu", SERIES, [], ["Aucune"], "Moyen", "gentil", "Lauren Morais"],
  ["simon_moorhouse-mcu-616", "Simon Moorhouse", [], "Humain", "Homme", "Markridge Biotech", "Décédé", SERIES, [], ["Aucune"], "Impossible", "neutre", "Art Malik"],
  ["tactical_a_i-mcu-616", "IA tactique", ["Tactical A.I.", "Handler"], "Artificiel", "Femme", "Indépendant(e)", "Inconnu", SERIES, [], ["Technologiques"], "Difficile", "neutre", "Diane Morgan"],
  ["fiona_guthrie-mcu-616", "Fiona Guthrie", [], "Humain", "Femme", "Indépendant(e)", "Décédé", SERIES, [], ["Aucune"], "Impossible", "neutre", "Polly Frame"],
  ["clancy-mcu-616", "Clancy", [], "Humain", "Homme", "Indépendant(e)", "Décédé", SERIES, [], ["Aucune"], "Impossible", "neutre", "Ben Crompton"],
  ["katerina_wells-mcu-616", "Katerina Wells", [], "Humain", "Femme", "Markridge Biotech", "Décédé", SERIES, [], ["Intellectuelles"], "Difficile", "neutre", "Mary McDonnell"],
  ["phineas_horton-mcu-616", "Phineas Horton", [], "Humain", "Homme", "Indépendant(e)", "Décédé", SERIES, [], ["Sciences"], "Difficile", "neutre", "Paul Bettany"],
  ["virgil_horton-mcu-616", "Virgil Horton", [], "Humain", "Homme", "S.W.O.R.D.", "Décédé", SERIES, [], ["Sciences", "Intellectuelles"], "Difficile", "méchant", "James Spader"],
  ["synthetic_man-mcu-616", "Synthetic Man", ["J.I.M.", "Homme synthétique"], "Artificiel", "Homme", "Indépendant(e)", "Décédé", "Captain America : First Avenger", ["Captain America : First Avenger"], ["Technologiques"], "Difficile", "gentil", "Paul Bettany"],
];

const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const order = data.fieldMapping.firstAppearance.order;
order["2026"] = [...ORDER_2026, ...order["2026"].filter((l) => !ORDER_2026.includes(l))];
const yearOf = {};
for (const [y, list] of Object.entries(order)) for (const l of list) yearOf[l] = y;

const byId = new Map(data.characters.map((c) => [c.id, c]));
let changes = 0;
for (const id of EXISTING) {
  const c = byId.get(id);
  if (!c) throw new Error(`Perso introuvable : ${id}`);
  const works = (c.hint3 || "").split(", ").filter(Boolean);
  if (!works.includes(SERIES)) {
    c.hint3 = [...works, SERIES].join(", ");
    changes++;
  }
}
for (const [id, name, aliases, species, gender, affiliation, status, first, before, abilities, difficulty, alignment, actor] of NEW) {
  if (byId.has(id)) continue;
  if (!yearOf[first]) throw new Error(`Œuvre inconnue : ${first}`);
  data.characters.push({
    id,
    name,
    status,
    aliases: [...aliases, name],
    species,
    gender,
    affiliation,
    firstAppearance: first,
    hint1: yearOf[first],
    hint3: [...before, SERIES].join(", "),
    abilities,
    earth: 616,
    universe: "MCU",
    difficulty,
    hint4: /^[A-Z]\./.test(name) ? `${name[0]}.` : name.split(" ").map((w) => `${w[0].toUpperCase()}.`).join(""),
    alignment,
    actor,
  });
  changes++;
}
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log(`${SERIES} : ${changes} changements, ${data.characters.length} persos.`);
