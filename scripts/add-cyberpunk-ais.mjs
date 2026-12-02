/**
 * Ajoute les IA de Cyberpunk 2077 absentes de data/cyberpunk.json
 * (liste « Notable Artificial Intelligences » du wiki, page Artificial Intelligence).
 *
 *   node scripts/add-cyberpunk-ais.mjs
 *
 * Idempotent : un perso déjà présent (même id) n'est pas modifié.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");

const base = {
  type: "IA",
  role: "IA",
  cyberware: "",
  district: "",
};

const AIS = [
  {
    // Pistolet intelligent HJKE-11 Yukimura doté d'une IA (quête Machine Gun).
    id: "skippy",
    name: "Skippy",
    aliases: ["Daisy", "Stone Cold Killer", "Puppy-Loving Pacifist"],
    gender: "Homme",
    status: "Selon les choix", // V peut le garder ou le rendre à Regina (sans l'IA).
    occupation: "Arme intelligente",
    affiliation: "Arasaka",
    affiliationType: "Corpo",
    district: "Watson",
    region: "Night City",
    firstAppearance: "Jeu vidéo",
    hint1: "Alec Newman",
    difficulty: "Moyen",
    importance: "Secondaire",
  },
  {
    // IA rebelle invoquée par le Maelstrom (récit de Garry le Prophète).
    id: "lilith",
    name: "Lilith",
    aliases: ["Queen Lilith", "Reine Lilith"],
    gender: "Femme",
    status: "Inconnu",
    occupation: "Inconnu",
    affiliation: "Maelstrom",
    affiliationType: "Gang",
    region: "Net",
    firstAppearance: "Jeu vidéo",
    hint1: "",
    difficulty: "Impossible",
    importance: "Figurant",
  },
  {
    // Le « pare-feu » de NetWatch, en réalité une IA (wiki).
    id: "blackwall",
    name: "Blackwall",
    aliases: ["Black Wall", "Mur Noir"],
    gender: "",
    status: "Vivant",
    occupation: "Pare-feu",
    affiliation: "NetWatch",
    affiliationType: "Forces de l'ordre",
    region: "Net",
    firstAppearance: "Jeu vidéo",
    hint1: "",
    difficulty: "Moyen",
    importance: "Secondaire",
  },
  {
    // IA sans nom du Cynosure (Somewhat Damaged) : d'abord dans le Cerberus,
    // puis dans le cyberdeck Militech Canto Mk.6 ou le SMG Erebus selon le choix de V.
    id: "ia-de-cerberus",
    name: "IA de Cerberus",
    aliases: ["Erebus", "Canto", "Militech Canto Mk.6", "Cerberus", "IA du Cynosure"],
    gender: "",
    status: "Selon les choix",
    occupation: "Inconnu",
    affiliation: "Militech",
    affiliationType: "Corpo",
    district: "Dogtown",
    region: "Night City",
    firstAppearance: "Phantom Liberty",
    hint1: "",
    difficulty: "Difficile",
    importance: "Secondaire",
  },
];

const ORDER = ["id", "name", "aliases", "gender", "type", "status", "role", "cyberware", "occupation", "affiliation",
  "affiliationType", "district", "region", "firstAppearance", "hint1", "difficulty", "importance"];

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const chars = data.characters;
let added = 0;
for (const ai of AIS) {
  if (chars.some((c) => c.id === ai.id)) continue;
  const full = { ...base, ...ai };
  const entry = Object.fromEntries(ORDER.map((k) => [k, full[k]]));
  const at = chars.findIndex((c) => c.id.localeCompare(ai.id) > 0);
  chars.splice(at === -1 ? chars.length : at, 0, entry);
  added++;
}
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");
console.log(`${added} IA ajoutée(s), ${chars.length} persos.`);
