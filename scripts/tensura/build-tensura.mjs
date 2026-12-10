#!/usr/bin/env node
/**
 * Construit data/tensura.json (« Moi, quand je me réincarne en Slime », anime seulement :
 * saisons 1 à 4 (ép. 1-96 + épisodes spéciaux 24,5 / 36,5 / 48,5) + films Scarlet Bond et
 * Tears of the Azure Sea ; règle de Vanix : persos vus à l'écran, pas les simples mentions,
 * pas de perso sans image).
 *
 * Source : scripts/tensura/roster.txt, écrit à la main d'après tensura.fandom.com
 * (champ « anime » des infobox, listes « Appearances » des épisodes 1-49, résumés des épisodes).
 * Images : galeries « Anime » du wiki, recadrées en carré 256 px (crop-overrides.json = recadrages manuels).
 *
 * Champs à chronologie (affiliation) : « A>B@48 » = A puis B à partir de l'épisode 48 ; « / » sépare
 * plusieurs valeurs. Statut : vide = Vivant, « Mort » = déjà mort à sa 1re apparition,
 * « M@14 » = meurt à l'épisode 14 (sans spoiler).
 * Usage : node scripts/tensura/build-tensura.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "tensura.json");
const IMG = path.join(ROOT, "public", "universes", "tensura", "characters");

const SB = "Film : Scarlet Bond";
const TA = "Film : Tears of the Azure Sea";
const ep = (n) => `Épisode ${String(n).replace(".", ",")}`;
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const order = {
  "Saison 1": [...range(1, 24), 24.5].map(ep),
  "Saison 2": [...range(25, 36), 36.5, ...range(37, 48)].map(ep),
  "Film 1": [SB],
  "Saison 3": [48.5, ...range(49, 72)].map(ep),
  "Film 2": [TA],
  "Saison 4": range(73, 96).map(ep),
};
const flat = Object.values(order).flat();
const idx = (lab) => {
  const i = flat.indexOf(lab);
  if (i < 0) throw new Error(`Épisode inconnu : ${lab}`);
  return i;
};
const label = (raw) => (raw === "SB" ? SB : raw === "TA" ? TA : ep(Number(raw)));

/** Arcs : [nom, premier label, dernier label] dans l'ordre de diffusion. */
const ARCS = [
  ["Réincarnation", ep(1), ep(2)],
  ["Village gobelin et royaume des nains", ep(3), ep(5)],
  ["Shizu", ep(6), ep(8)],
  ["Seigneur orc", ep(9), ep(15)],
  ["Milim et Charybdis", ep(16), ep(19)],
  ["Les enfants de Shizu", ep(20), ep(24.5)],
  ["Ouverture au monde", ep(25), ep(29)],
  ["Naissance d'un seigneur démon", ep(30), ep(36.5)],
  ["Walpurgis", ep(37), ep(48)],
  ["Scarlet Bond (film)", SB, SB],
  ["Hinata et l'Église occidentale", ep(48.5), ep(59)],
  ["Fête de fondation", ep(60), ep(72)],
  ["Tears of the Azure Sea (film)", TA, TA],
  ["Conseil de l'Ouest et famille Rosso", ep(73), ep(84)],
  ["Éveil du héros", ep(85), ep(96)],
];
const arcOf = (lab) => {
  const i = idx(lab);
  const a = ARCS.find(([, s, e]) => idx(s) <= i && i <= idx(e));
  if (!a) throw new Error(`Pas d'arc pour ${lab}`);
  return a[0];
};

const one = (v) => {
  const a = v.split("/").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};
function timed(raw, id, firstLab) {
  const parts = raw.split(">");
  const steps = parts.map((p, i) => {
    if (i === 0) return { value: one(p) };
    const [v, n] = p.split("@");
    const from = ep(Number(n));
    if (!n || idx(from) <= idx(firstLab)) throw new Error(`${id} : étape « ${p} » invalide`);
    return { value: one(v), from };
  });
  return { value: steps[0].value, timeline: steps.length > 1 ? steps : null };
}

const DIFF = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"];
const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 13) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, race, nation, affiliation, origin, firstRaw, status, role, ability, difficulty] = f;
  const first = label(firstRaw);
  idx(first);
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  if (!DIFF.includes(difficulty)) throw new Error(`${id} : difficulté ${difficulty}`);
  const c = {
    id,
    name,
    aliases: aliases
      .split(",")
      .map((s) => s.trim())
      .filter((a) => a && a !== "—" && a !== name),
    gender,
    race,
    nation,
  };
  const a = timed(affiliation, id, first);
  c.affiliation = a.value;
  c.origin = origin;
  c.firstAppearance = first;
  let st = "Vivant";
  let stl = null;
  if (status === "Mort") st = "Mort";
  else if (status) {
    const m = status.match(/^M@([\d.]+)$/);
    if (!m) throw new Error(`${id} : statut ${status}`);
    const from = ep(Number(m[1]));
    if (idx(from) < idx(first)) throw new Error(`${id} : mort avant sa 1re apparition`);
    if (idx(from) === idx(first)) st = "Mort";
    else stl = [{ value: "Vivant" }, { value: "Mort", from }];
  }
  c.status = st;
  c.role = role;
  c.ability = ability;
  c.arc = arcOf(first);
  c.difficulty = difficulty;
  if (a.timeline) c.affiliationTimeline = a.timeline;
  if (stl) c.statusTimeline = stl;
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme, Asexué (Rimuru, Beretta) ou Inconnu." },
  race: {
    header: "Race",
    fonction: "Classique",
    columnWidth: "small",
    description: "Race telle qu'on la voit dans l'anime : Humain, Slime, Hobgobelin, Kijin, Homme-lézard, Nain, Elfe, Homme-bête, Démon, Dragon, Majin, Vampire, Dryade, Géant…",
  },
  nation: {
    header: "Nation",
    fonction: "Classique",
    columnWidth: "small",
    description: "Pays d'attache : Tempest, Dwargon, Blumund, Falmuth, Lubelius, Englassia, Eurazania, Farmenas, Empire de l'Est… « Aucune » pour les sans-pays.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Groupes : Tempest, Seigneurs démons, Croisés, Église occidentale, Alliance des Arlequins, Armée de Clayman, Guilde libre, Labyrinthe, Famille Rosso… Orange si une affiliation est commune. Sans spoiler : change avec ta progression.",
  },
  origin: {
    header: "Origine",
    fonction: "Classique",
    columnWidth: "small",
    description: "Natif du monde, Réincarné (comme Rimuru), Invoqué ou Égaré depuis notre monde, ou Terrien (resté au Japon).",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode (ou film) de l'anime où le perso apparaît à l'écran (flèche avant/après, dans l'ordre de diffusion).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant ou Mort. Sans spoiler : une mort n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  ability: { header: "Capacité", fonction: "Indice", hint: { prompt: "Capacité", icon: "FaBolt", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: ARCS.map((a) => a[0]) },
  difficulty: { header: "Difficulté", fonction: "Comparaison", columnWidth: "small", order: DIFF },
  aliases: { header: "Alias", fonction: "Recherche" },
};

const prevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => {
    const v = c[key];
    return v !== undefined && v !== "" && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const data = {
  id: "tensura",
  name: "Moi, quand je me réincarne en Slime",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
