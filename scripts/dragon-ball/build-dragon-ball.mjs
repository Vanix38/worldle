#!/usr/bin/env node
/**
 * Construit data/dragon-ball.json (Dragon Ball, Z, GT, Super, Daima + films et téléfilms).
 *
 * Sources (dans scripts/dragon-ball/) :
 * - roster.txt : données écrites à la main (nom VF, race, affiliation, transformations, statut, indices,
 *   difficulté), avec les étapes sans spoiler « valeur@épisode » (codes DB12, Z5, GT3, S12, D4, F:SH…).
 * - wiki-data.json : 1ʳᵉ apparition (épisode ou film), genre et nombre d'épisodes lus sur dragonball.fandom.com
 *   (infobox « anime debut » / « movie debut », liens depuis les pages d'épisode).
 *
 * Usage : node scripts/dragon-ball/build-dragon-ball.mjs
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, "..", "..");
const OUT = join(ROOT, "data", "dragon-ball.json");
const wiki = JSON.parse(readFileSync(join(DIR, "wiki-data.json"), "utf8"));

// Séries (ordre de diffusion) et arcs (numérotation du wiki)
const SERIES = [
  ["DB", "Dragon Ball", "DB", [
    ["Pilaf", 1, 13],
    ["21ᵉ Championnat du monde", 14, 28],
    ["L'Armée du Ruban Rouge", 29, 67],
    ["Baba la voyante", 68, 83],
    ["22ᵉ Championnat du monde", 84, 101],
    ["Piccolo Daimao", 102, 122],
    ["23ᵉ Championnat du monde", 123, 153],
  ]],
  ["Z", "Dragon Ball Z", "DBZ", [
    ["Saga des Saiyans", 1, 35],
    ["Saga de Namek", 36, 74],
    ["Saga de Freezer", 75, 107],
    ["Garlic Jr. (filler)", 108, 117],
    ["Saga des cyborgs", 118, 139],
    ["Saga de Cell", 140, 194],
    ["L'Autre Monde (filler)", 195, 199],
    ["Great Saiyaman et 25ᵉ Championnat", 200, 219],
    ["Saga de Boo", 220, 291],
  ]],
  ["GT", "Dragon Ball GT", "DBGT", [
    ["Les Dragon Balls noires", 1, 16],
    ["Baby", 17, 40],
    ["Super C-17", 41, 47],
    ["Les dragons maléfiques", 48, 64],
  ]],
  ["S", "Dragon Ball Super", "DBS", [
    ["Le dieu de la destruction Beerus", 1, 14],
    ["La résurrection de Freezer", 15, 27],
    ["Le tournoi de Champa", 28, 46],
    ["Black Goku et Trunks du futur", 47, 76],
    ["Le Tournoi du Pouvoir", 77, 131],
  ]],
  ["D", "Dragon Ball Daima", "Daima", [["Daima", 1, 20]]],
];
const FILMS = "Films et téléfilms";
// clé wiki → [code court, titre FR], dans l'ordre de sortie
const MOVIES = [
  ["Dragon Ball: Curse of the Blood Rubies", "BR86", "La Légende de Shenron (1986)"],
  ["Dragon Ball: Sleeping Princess in Devil's Castle", "SP", "Le Château du démon (1987)"],
  ["Dragon Ball: Mystical Adventure", "MA", "L'Aventure mystique (1988)"],
  ["Dragon Ball Z: Dead Zone", "DZ", "À la poursuite de Garlic (1989)"],
  ["Dragon Ball Z: The World's Strongest", "WS", "Le Robot des glaces (1990)"],
  ["Dragon Ball Z: The Tree of Might", "TM", "Le Combat fratricide (1990)"],
  ["Dragon Ball Z: Bardock - The Father of Goku", "BA", "Baddack contre Freezer (téléfilm, 1990)"],
  ["Dragon Ball Z: Lord Slug", "LS", "La Menace de Namek (1991)"],
  ["Dragon Ball Z: Cooler's Revenge", "CR", "La Revanche de Cooler (1991)"],
  ["Dragon Ball Z: The Return of Cooler", "RC", "Cent Mille Guerriers de métal (1992)"],
  ["Dragon Ball Z: Super Android 13!", "A13", "L'Offensive des cyborgs (1992)"],
  ["Dragon Ball Z: The History of Trunks", "HT", "L'Histoire de Trunks (téléfilm, 1993)"],
  ["Dragon Ball Z: Broly - The Legendary Super Saiyan", "BLS", "Broly le super guerrier (1993)"],
  ["Dragon Ball Z: Bojack Unbound", "BU", "Les Mercenaires de l'espace (1993)"],
  ["Dragon Ball Z: Broly - Second Coming", "BSC", "Rivaux dangereux (1994)"],
  ["Dragon Ball Z: Bio-Broly", "BB", "Attaque Super Warrior ! (1994)"],
  ["Dragon Ball Z: Fusion Reborn", "FR", "Fusions (1995)"],
  ["Dragon Ball Z: Wrath of the Dragon", "WD", "L'Attaque du dragon (1995)"],
  ["Dragon Ball: The Path to Power", "PP", "Le Chemin vers la puissance (1996)"],
  ["Dragon Ball GT: A Hero's Legacy", "HL", "Cent ans après (téléfilm GT, 1997)"],
  ["Dragon Ball Z: Battle of Gods", "BG", "Battle of Gods (2013)"],
  ["Dragon Ball Z: Resurrection ‘F’", "RF", "La Résurrection de ‘F’ (2015)"],
  ["Dragon Ball Super: Broly", "DBSB", "Dragon Ball Super : Broly (2018)"],
  ["Dragon Ball Super: Super Hero", "SH", "Dragon Ball Super : Super Hero (2022)"],
];
const MOVIE_BY_WIKI = Object.fromEntries(MOVIES.map(([w, , fr]) => [w, fr]));
const MOVIE_BY_CODE = Object.fromEntries(MOVIES.map(([, c, fr]) => [c, fr]));

// Apparitions corrigées à la main (le wiki renvoie vers Dr. Slump)
const FIRST_OVERRIDES = { "Arale Norimaki": "DB55", "Senbei Norimaki": "DB55", Gatchan: "DB55" };
// Univers (par défaut : Univers 7, ou « Univers N » lu dans l'affiliation / le rôle)
const UNIVERSE_OVERRIDES = {
  Zeno: "Hors des univers",
  "Future Zeno": "Hors des univers",
  "Grand Minister": "Hors des univers",
  Zamasu: "Univers 10",
  "Goku Black": "Univers 10",
  "Fused Zamasu": "Univers 10",
  Gowasu: "Univers 10",
  "Duplicate Vegeta": "Univers 6",
  Potage: "Univers 6",
};

const ORDER_INDEX = new Map();
const order = {};
let idx = 0;
for (const [code, serie, short, arcs] of SERIES) {
  order[serie] = {};
  for (const [arc, a, b] of arcs) {
    order[serie][arc] = [];
    for (let n = a; n <= b; n++) {
      const label = `${short} ép. ${n}`;
      order[serie][arc].push(label);
      ORDER_INDEX.set(`${code}${n}`, { label, idx: idx++ });
    }
  }
}
order[FILMS] = MOVIES.map(([, , fr]) => fr);

/** Code (« Z5 », « F:SH ») → { label, idx } ; idx = Infinity pour un film (hors chronologie). */
function point(code) {
  if (code.startsWith("F:")) {
    const label = MOVIE_BY_CODE[code.slice(2)];
    if (!label) throw new Error(`Film inconnu : ${code}`);
    return { label, idx: Infinity, film: true };
  }
  const p = ORDER_INDEX.get(code);
  if (!p) throw new Error(`Épisode inconnu : ${code}`);
  return p;
}

const list = (s) => s.split(",").map((x) => x.trim()).filter(Boolean);
/** "A,B@Z31" → étapes cumulatives (un film n'ajoute sa valeur qu'à sa propre étape) */
function cumulative(spec, empty) {
  const items = list(spec).map((s) => {
    const [v, at] = s.split("@");
    return { v: v.trim(), at: at ? point(at.trim()) : null };
  });
  const byLabel = new Map();
  for (const i of items) byLabel.set(i.at ? i.at.label : "", i.at);
  const ats = [...byLabel.values()].sort((a, b) => (a?.idx ?? -1) - (b?.idx ?? -1));
  const steps = ats.map((at) => ({
    at,
    value: [
      ...new Set(
        items
          .filter((i) => i.at === null || (at && !i.at.film && i.at.idx <= at.idx) || (at && i.at.label === at.label))
          .map((i) => i.v),
      ),
    ],
  }));
  if (!steps.length || steps[0].at !== null) steps.unshift({ at: null, value: [empty] });
  return steps;
}
/** "V>M@Z5>V@Z28" → étapes */
function sequence(spec, map) {
  return spec.split(">").map((p, i) => {
    const [v, at] = p.split("@");
    if (i > 0 && !at) throw new Error(`Étape sans épisode : ${spec}`);
    return { at: i === 0 ? null : point(at.trim()), value: map ? map(v.trim()) : v.trim() };
  });
}
/** Étapes → valeur finale + timeline (les étapes avant ou à la 1ʳᵉ apparition fusionnent). */
function toTimeline(steps, first) {
  const kept = [];
  for (const s of steps) {
    if (s.at === null || (!s.at.film && first !== null && s.at.idx <= first.idx)) kept[0] = { at: null, value: s.value };
    else kept.push(s);
  }
  const final = kept[kept.length - 1].value;
  const timeline = kept.length > 1 ? kept.map((s) => (s.at ? { value: s.value, from: s.at.label } : { value: s.value })) : null;
  return { final, timeline };
}

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const lines = readFileSync(join(DIR, "roster.txt"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"));

const imgDir = join(ROOT, "public", "universes", "dragon-ball", "characters");
const characters = [];
const ids = new Set();
const idByTitle = {};
for (const line of lines) {
  const c = line.split("|");
  if (c.length !== 12) throw new Error(`Ligne invalide (${c.length} colonnes) : ${c[0]}`);
  const [title, name, aliases, genre, race, aff, transfo, statut, role, tech, lien, diff] = c.map((x) => x.trim());
  const w = wiki[title];
  if (!w) throw new Error(`Absent du wiki : ${title}`);
  const id = slug(name);
  if (ids.has(id)) throw new Error(`id en double : ${id} (${title})`);
  ids.add(id);
  idByTitle[title] = id;

  const firstCode = FIRST_OVERRIDES[title] ?? w.first;
  const first = firstCode ? point(firstCode) : null;
  if (!first && !MOVIE_BY_WIKI[w.movie]) throw new Error(`Ni épisode ni film : ${title}`);

  const ch = { id, name };
  const al = [...new Set([title.replace(/ \((DBS|Future timeline|character|Gurumes Army|Other World fighter)\)$/, ""), ...aliases.split(";")].map((s) => s.trim()))].filter(
    (a) => a && a !== name,
  );
  if (al.length) ch.aliases = al;
  ch.gender = genre || ({ Male: "Homme", Female: "Femme" }[w.gender.split(";")[0].trim()] ?? "Homme");

  const set = (key, steps) => {
    const t = toTimeline(steps, first);
    ch[key] = t.final;
    if (t.timeline) ch[`${key}Timeline`] = t.timeline;
  };
  set("race", race.includes(">") ? sequence(race, list) : cumulative(race, "Inconnue"));
  set("affiliation", cumulative(aff, "Aucune"));

  const m = `${aff} ${role}`.match(/Univers (\d+)/);
  ch.universe = UNIVERSE_OVERRIDES[title] ?? (m ? `Univers ${m[1]}` : "Univers 7");

  set("transformation", cumulative(transfo === "Aucune" ? "" : transfo, "Aucune"));

  const st = { V: "Vivant", M: "Mort" };
  set("status", sequence(statut, (v) => {
    if (!st[v]) throw new Error(`Statut invalide ${statut} : ${title}`);
    return st[v];
  }));

  ch.firstAppearance = first ? first.label : MOVIE_BY_WIKI[w.movie];
  ch.role = role;
  ch.technique = tech || "Aucune";
  ch.link = lien || "Aucun";
  ch.difficulty = diff;
  ch._title = title;
  characters.push(ch);
}

// Liens d'indice : vérifie que les noms cités existent (sinon simple avertissement)
const names = new Set(characters.map((c) => c.name));
const badLinks = characters.filter((c) => !names.has(c.link.replace(/ \(.*\)$/, "")) && c.link !== "Aucun").map((c) => `${c.name} → ${c.link}`);

// Persos sans image retirés (règle de Vanix)
const withImage = characters.filter((ch) => existsSync(join(imgDir, `${ch.id}.webp`)));
const removed = characters.filter((ch) => !withImage.includes(ch)).map((c) => c.name);
for (const c of withImage) delete c._title;

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme d'après le wiki ; « Aucun » pour les robots, dragons et créatures sans genre." },
  race: {
    header: "Race",
    fonction: "Multivalue",
    columnWidth: "small",
    description:
      "Saiyan, Humain, Namek, Animal (Terriens animaux comme Oolong ou Plume), Cyborg, Androïde, Bio-androïde, Majin, Démon, Race de Freezer, Shinjin (Kaio et Kaioshin), Ange, Divinité, Dragon sacré, Mutant mécanique, Extraterrestre… Les hybrides cumulent (Gohan = Saiyan + Humain).",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description:
      "Guerriers Z, École de la Tortue, Armée du Ruban Rouge, Armée de Freezer, Commando Ginyu, Organisation de Babidi, Divinités, Équipe de l'Univers N (Tournoi du Pouvoir), Pride Troopers, Monde des démons… « Aucune » sinon. Sans spoiler : une affiliation s'ajoute seulement une fois l'épisode coché.",
  },
  universe: {
    header: "Univers",
    fonction: "Classique",
    columnWidth: "small",
    description: "Univers d'origine (le 7 est celui de Goku). « Hors des univers » pour Zeno et le Grand Prêtre.",
  },
  transformation: {
    header: "Transformations",
    fonction: "Multivalue",
    description:
      "Oozaru, Kaioken, Super Saiyan (1 à 3, légendaire…), Super Saiyan 4, Super Saiyan God / Blue, Ultra Instinct, Fusion, Géant, Formes successives (Freezer, Cell, Boo…), Golden / Black, Bête, Orange, Marque Majin… « Aucune » sinon. Sans spoiler : une transformation n'apparaît qu'une fois l'épisode (ou le film) coché.",
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description:
      "Vivant ou Mort d'après l'anime. Les morts et résurrections des personnages principaux suivent ta progression ; les morts de masse vite annulées (saga de Boo) ne sont pas comptées.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    nonChronologicalGroups: [FILMS],
    order,
    description:
      "Premier épisode où on voit le perso (flash-backs compris), dans l'ordre de diffusion : Dragon Ball, Z, GT, Super puis Daima. Sert à « Qu'as-tu déjà vu ? ». Les persos des films et téléfilms n'apparaissent que si tu coches le film.",
  },
  role: { header: "Rôle", fonction: "Indice", description: "Indice 1 : qui est le perso, tel qu'on le découvre.", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  technique: {
    header: "Technique",
    fonction: "Indice",
    description: "Indice 2 : sa technique ou son arme la plus connue (noms de la VF ou du manga Kana).",
    hint: { prompt: "Technique", icon: "FaMagic", order: 2 },
  },
  link: { header: "Lien", fonction: "Indice", description: "Indice 3 : un proche, un maître ou un rival du perso.", hint: { prompt: "Lien", icon: "FaUsers", order: 3 } },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
    description: "Facilité à deviner le personnage (nombre d'épisodes où il apparaît, ajusté à la main).",
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Noms du wiki anglais, du manga Kana et de l'ancienne VF (recherche uniquement)." },
};

const prevalence = {};
for (const k of Object.keys(fieldMapping)) {
  const n = withImage.filter((c) => {
    const v = c[k];
    return v !== undefined && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[k] = Math.round((n / withImage.length) * 1000) / 1000;
}

const data = {
  id: "dragon-ball",
  name: "Dragon Ball",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: withImage.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
writeFileSync(join(DIR, "ids.json"), JSON.stringify(idByTitle, null, 1) + "\n");
console.log(`${withImage.length} personnages écrits dans data/dragon-ball.json`);
if (removed.length) console.log(`${removed.length} sans image retirés : ${removed.join(", ")}`);
if (badLinks.length) console.log(`Liens d'indice sans perso correspondant (${badLinks.length}) : ${badLinks.join(" ; ")}`);
