#!/usr/bin/env node
/**
 * Construit data/bungo-stray-dogs.json (Bungo Stray Dogs, anime : saisons 1 à 5, OVA Hitori Ayumu,
 * film Dead Apple). Règles de Vanix : persos vus à l'écran, pas les simples mentions, pas de perso
 * sans image (public/universes/bungo-stray-dogs/characters/<id>.webp).
 *
 * Source : scripts/bungo-stray-dogs/roster.txt, écrit à la main d'après bungostraydogs.fandom.com
 * (infobox « anime debut », statut, affiliation, namesake ; résumés d'épisodes pour les morts et
 * les vampires). Le wiki numérote l'OVA « épisode 25 » : la saison 3 y va de 26 à 37 ; on affiche
 * la numérotation officielle « Saison N, ép. X ».
 * Usage : node scripts/bungo-stray-dogs/build-bungo-stray-dogs.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "bungo-stray-dogs.json");
const IMG = path.join(ROOT, "public", "universes", "bungo-stray-dogs", "characters");

const OVA = "OVA : Hitori Ayumu";
const FILM = "Film : Dead Apple";
const SEASONS = [
  [1, 1, 12],
  [2, 13, 24],
  [3, 26, 37],
  [4, 38, 50],
  [5, 51, 61],
];
/** n° wiki → libellé ; 25 = OVA, « FILM » = Dead Apple */
function label(w) {
  if (w === "OVA" || w === 25) return OVA;
  if (w === "FILM") return FILM;
  const n = Number(w);
  const s = SEASONS.find(([, a, b]) => a <= n && n <= b);
  if (!s) throw new Error(`épisode ${w}`);
  return `Saison ${s[0]}, ép. ${n - s[1] + 1}`;
}
const order = {};
for (const [k, a, b] of SEASONS) {
  order[`Saison ${k}`] = Array.from({ length: b - a + 1 }, (_, i) => label(a + i));
  if (k === 2) order["OVA et film"] = [OVA, FILM]; // sortis entre la saison 2 (2016) et la saison 3 (2019)
}
const flat = Object.values(order).flat();
const rank = (w) => flat.indexOf(label(w));

const ARCS = [
  ["Arc de la Mafia portuaire", [1, 5], [8, 11]],
  ["Arc de l'Apôtre azur", [6, 7]],
  ["Arc de la Guilde", [12, 12], [17, 24]],
  ["Arc de l'Âge sombre", [13, 16]],
  ["OVA Hitori Ayumu", [25, 25]],
  ["Film Dead Apple", []],
  ["Arc des quinze ans", [26, 28]],
  ["Arc de l'après-Guilde", [29, 32]],
  ["Arc du Cannibalisme", [33, 37]],
  ["Arc des origines de l'Agence", [38, 40]],
  ["Arc du Crime parfait", [41, 42]],
  ["Arc des Hunting Dogs", [43, 47]],
  ["Arc du Casino céleste", [48, 50]],
  ["Arc de la révélation de Kamui", [51, 53]],
  ["Arc de l'invasion des vampires", [54, 61]],
];
function arcOf(w) {
  if (w === "FILM") return "Film Dead Apple";
  const n = w === "OVA" ? 25 : Number(w);
  return ARCS.find(([, ...r]) => r.some(([a, b]) => a <= n && n <= b))[0];
}

const one = (v) => {
  const a = v.split("/").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};
/** « A>B@18 » → valeur de départ + chronologie */
function timed(raw, id, first) {
  const steps = raw.split(">").map((p, i) => {
    if (i === 0) return { value: one(p) };
    const [v, n] = p.split("@");
    if (!n || rank(Number(n)) <= rank(first)) throw new Error(`${id} : étape « ${p} » invalide`);
    return { value: one(v), from: label(Number(n)) };
  });
  return { value: steps[0].value, timeline: steps.length > 1 ? steps : null };
}

const VALUES = {
  don: ["Oui", "Non", "Incarnation d'un don", "Inconnu"],
  inspiration: ["Écrivain", "Personnalité réelle", "Personnage de fiction", "Aucune"],
  difficulty: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
};

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 13) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, affiliation, don, country, inspiration, firstRaw, status, role, ability, difficulty] = f;
  const first = /^\d+$/.test(firstRaw) ? Number(firstRaw) : firstRaw;
  label(first);
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  if (!VALUES.don.includes(don)) throw new Error(`${id} : don ${don}`);
  if (!VALUES.inspiration.includes(inspiration)) throw new Error(`${id} : inspiration ${inspiration}`);
  if (!VALUES.difficulty.includes(difficulty)) throw new Error(`${id} : difficulté ${difficulty}`);
  const c = {
    id,
    name,
    aliases: aliases.split(",").map((s) => s.trim()).filter((a) => a && a !== name),
    gender,
  };
  const a = timed(affiliation, id, first);
  c.affiliation = a.value;
  c.ability = don;
  c.country = country;
  c.inspiration = inspiration;
  c.firstAppearance = label(first);

  // Statut
  let st = "Vivant";
  const stl = [];
  if (status === "Mort") st = "Mort";
  else if (status) {
    stl.push({ value: "Vivant" });
    for (const s of status.split(",")) {
      const [t, n] = s.split("@");
      const value = { M: "Mort", V: "Vampire", A: "Vivant" }[t];
      if (!value || rank(Number(n)) < rank(first)) throw new Error(`${id} : statut ${s}`);
      if (rank(Number(n)) === rank(first)) {
        stl.length = 0;
        stl.push({ value });
      } else stl.push({ value, from: label(Number(n)) });
    }
    st = stl[0].value;
  }
  c.status = st;
  c.role = role;
  c.abilityName = ability;
  c.arc = arcOf(first);
  c.difficulty = difficulty;
  if (a.timeline) c.affiliationTimeline = a.timeline;
  if (stl.length > 1) c.statusTimeline = stl;
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme ou Inconnu (Q)." },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Agence des détectives armés, Mafia portuaire, Lézard noir, La Guilde, Rats de la Maison des morts, Décadence de l'Ange, Hunting Dogs, Département des capacités spéciales, Mimic, Moutons, Police… « Aucune » sinon. Orange si une affiliation est commune. Sans spoiler : certaines affiliations changent avec ta progression.",
  },
  ability: {
    header: "Don",
    fonction: "Classique",
    columnWidth: "small",
    description: "Oui si le perso possède un don (capacité surnaturelle). Ranpo et Lovecraft : Non. Elise : Incarnation d'un don.",
  },
  country: {
    header: "Pays",
    fonction: "Classique",
    columnWidth: "small",
    description: "Pays d'origine du perso (celui de l'écrivain dont il porte le nom) : Japon, États-Unis, Russie, France, Royaume-Uni, Canada, Irlande, Ukraine… « Inconnu » sinon.",
  },
  inspiration: {
    header: "Inspiré de",
    fonction: "Classique",
    columnWidth: "medium",
    description: "Écrivain réel (Dazai, Poe…), personnalité réelle non écrivain (Fukuzawa…), personnage de fiction (Naomi, Elise…) ou Aucune.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode où le perso apparaît, même brièvement (flèche avant/après). L'OVA et le film Dead Apple se placent entre les saisons 2 et 3.",
    nonChronologicalGroups: ["OVA et film"],
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant, Mort ou Vampire. Sans spoiler : une mort ou une morsure n'apparaît qu'une fois l'épisode où elle arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  abilityName: { header: "Nom du don", fonction: "Indice", hint: { prompt: "Don", icon: "FaFeatherAlt", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: ARCS.map((x) => x[0]) },
  difficulty: { header: "Difficulté", fonction: "Comparaison", columnWidth: "small", order: VALUES.difficulty },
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
  id: "bungo-stray-dogs",
  name: "Bungo Stray Dogs",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 1) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
