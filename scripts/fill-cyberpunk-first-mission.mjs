/**
 * Cyberpunk : « 1ʳᵉ apparition » = mission (jeu / Phantom Liberty) ou épisode (Edgerunners)
 * où le perso apparaît pour la première fois. C'est ce champ qui pilote le filtre
 * « Qu'as-tu déjà vu ? » : le joueur coche les missions faites / épisodes vus.
 *
 * - L'ancien firstAppearance (Jeu vidéo / Phantom Liberty / Edgerunners Saison N) devient
 *   le champ `work`, colonne « Œuvre ».
 * - firstAppearance = valeur lue dans scripts/cyberpunk-first-mission.txt (wiki Cyberpunk EN,
 *   12-02). Nom FR quand le wiki FR le donne, sinon nom anglais.
 * - « Aucune mission (…) » : suffixe « , Phantom Liberty » pour les persos de l'extension, pour
 *   que chaque case du filtre reste dans la bonne œuvre.
 * - order groupé : Œuvre → partie (Prologue, Acte 1…, Quêtes secondaires, Contrats…) → valeurs.
 *   Jeu de base : quêtes secondaires par arc (Judy, Kerry, River…), contrats par fixer,
 *   activités NCPD par type.
 *
 *   node scripts/fill-cyberpunk-first-mission.mjs [--csv fichier.csv]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const SRC = path.join(ROOT, "scripts", "cyberpunk-first-mission.txt");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

const JV = "Jeu vidéo";
const PL = "Phantom Liberty";
const ER1 = "Edgerunners Saison 1";
const ER2 = "Edgerunners Saison 2";

/**
 * Œuvre corrigée : seule apparition documentée sur le wiki = You Know My Name (Phantom Liberty).
 * Jerry Fawlter est « mentioned » dans 2077 ; les 4 autres n'ont aucune mission du jeu de base.
 */
const WORK_FIX = {
  "Jerry Fawlter": PL, "Josh Kavorkin": PL, "Marcus Ichida": PL, "Ruth Dzeng": PL, "Stanley Media": PL,
};

/** Missions principales, dans l'ordre du jeu (baseid du wiki : q000…, q001…, q1xx, q2xx, q30x). */
const MAIN_JV = {
  Prologue: ["Le Gosse des rues", "The Corpo-Rat", "The Nomad", "Prologue (toutes les voies)", "C'est en forgeant..."],
  "Acte 1": ["Le sauvetage", "Le charcudoc", "Le rendez-vous", "La collecte", "The Information", "Le casse"],
  "Acte 2": [
    "Playing for Time", "Love Like Fire", "Ghost Town", "Life During Wartime", "Automatic Love",
    "The Space in Between", "Disasterpiece", "Double Life", "Never Fade Away", "M'ap Tann Pèlen", "I Walk the Line",
    "Down on the Street", "Play It Safe", "We Gotta Live Together",
  ],
  Fins: ["Where is My Mind?", "Path of Glory", "New Dawn Fades"],
};
const MAIN_PL = [
  "Dog Eat Dog", "Hole in the Sky", "Lucretia My Reflection", "The Damned", "You Know My Name",
  "Birds with Broken Wings", "I've Seen That Face Before", "Firestarter",
  "Black Steel In The Hour of Chaos", "Somewhat Damaged", "The Killing Moon", "Things Done Changed",
];

const GIG_TYPES = new Set([
  "Thievery", "Gun for Hire", "SOS: Merc Needed", "Search and Recover", "Agent Saboteur", "Special Delivery",
]);
const NCPD_TYPES = new Set([
  "Cyberpsycho Sighting", "Assault in Progress", "Suspected Organized Crime Activity",
  "Reported Crime", "Increased Criminal Activity",
]);

/** Sous-groupes des quêtes secondaires du jeu de base (arc / personnage), par titre anglais. */
const SIDE_ARCS = {
  "Quêtes de Panam (Aldecaldos)": ["Queen of the Highway", "I'll Fly Away"],
  "Quêtes de Judy": ["Ex-Factor", "Talkin' 'bout a Revolution", "Pisces"],
  "Quêtes de Kerry": ["Holdin' On", "A Like Supreme", "Rebel! Rebel!", "Off the Leash"],
  "Quêtes de River": ["I Fought the Law", "The Hunt"],
  "Quêtes de Johnny et Rogue": ["Chippin' In", "A Cool Metal Fire"],
  "Quêtes de Joshua": ["Sinnerman", "There Is A Light That Never Goes Out"],
  "Quêtes de Peralez": ["Dream On"],
  "Courses de Claire": ["The Beast in Me: City Center"],
  "Beat on the Brat (combats)": ["Beat on the Brat", "Beat on the Brat: Kabuki", "Beat on the Brat: The Glen"],
};
/** Contrats du jeu de base par fixer (quartier tiré du baseid du wiki : sts_wat_…, sts_wbr_…). */
const FIXERS = {
  "Regina Jones (Watson)": [
    "Monster Hunt",
    "Backs Against the Wall", "Bloodsport", "Catch a Tyger's Toe", "Concrete Cage Trap", "Dirty Biz",
    "Flight of the Cheetah", "Freedom of the Press", "Hippocratic Oath", "Last Login", "Occupational Hazard",
    "Playing for Keeps", "Rite of Passage", "Scrolls before Swine", "Shark in the Water", "Small Man, Big Evil",
    "Troublesome Neighbors",
  ],
  "Wakako Okada (Westbrook)": ["Family Heirloom", "Olive Branch", "Wakako's Favorite", "We Have Your Wife"],
  "Dino Dinovic (City Center)": ["A Lack of Empathy", "An Inconvenient Killer", "Guinea Pigs"],
  "Padre (Heywood)": ["Eye for an Eye", "Getting Warmer...", "Going Up or Down?", "Hot Merchandise", "Life's Work", "Old Friends", "On a Tight Leash"],
  "El Capitán (Santo Domingo)": ["Breaking News", "Cuckoo's Nest", "Desperate Measures", "Family Matters", "Going-away Party", "Hacking the Hacker", "The Union Strikes Back"],
  "Mr. Hands (Pacifica)": ["For My Son"],
  "Dakota Smith (Badlands)": ["Goodbye, Night City", "MIA", "No Fixers"],
};
const NCPD_GROUPS = {
  Cyberpsychos: "Cyberpsycho Sighting",
  "Assauts en cours": "Assault in Progress",
  "Crime organisé": "Suspected Organized Crime Activity",
  "Crimes signalés": "Reported Crime",
  "Activité criminelle": "Increased Criminal Activity",
};

/** Range une liste en sous-groupes { label: valeurs } ; le reste va dans `other`. */
function split(list, groups, keyOf, other) {
  const out = {};
  const done = new Set();
  for (const [label, keys] of Object.entries(groups)) {
    const l = list.filter((v) => keys.includes(keyOf(v)));
    if (!l.length) continue;
    l.forEach((v) => done.add(v));
    out[label] = l.sort((a, b) => keys.indexOf(keyOf(a)) - keys.indexOf(keyOf(b)));
  }
  const left = list.filter((v) => !done.has(v));
  if (left.length) {
    if (!other) throw new Error(`non classés : ${left.join(", ")}`);
    out[other] = left;
  }
  return out;
}

const map = new Map();
for (const line of fs.readFileSync(SRC, "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const [name, en, fr, type] = line.split("|");
  map.set(name, { en, fr, type });
}

const rows = [["id", "nom", "œuvre", "1re apparition", "nom anglais", "type"]];
const info = new Map(); // valeur → { work:Set, type }
data.characters = data.characters.map((c) => {
  const work = WORK_FIX[c.name] ?? ("work" in c ? c.work : c.firstAppearance);
  const m = map.get(c.name);
  if (!m) throw new Error(`pas de 1re apparition pour ${c.name}`);
  map.delete(c.name);
  // Titre FR quand il existe ; sinon titre anglais avec le préfixe de la VF (« Contrat : », « Cyberpsycho repéré : »).
  let value = (m.fr || m.en).replace(/^Gig: /, "Contrat : ").replace(/^Cyberpsycho Sighting: /, "Cyberpsycho repéré : ");
  if (value.startsWith("Aucune mission (") && work === PL) value = value.replace(/\)$/, `, ${PL})`);
  const i = info.get(value) ?? { works: new Set(), type: m.type, en: m.en };
  i.works.add(work);
  info.set(value, i);
  rows.push([c.id, c.name, work, value, m.en, m.type]);
  const out = {};
  for (const [k, v] of Object.entries(c)) {
    if (k === "firstMission" || k === "work") continue;
    if (k === "firstAppearance") {
      out.work = work;
      out.firstAppearance = value;
    } else out[k] = v;
  }
  return out;
});
if (map.size) throw new Error(`noms introuvables : ${[...map.keys()].join(", ")}`);

/**
 * Missions où aucun perso n'apparaît pour la première fois, mais où un perso meurt :
 * elles servent au statut sans spoiler (statusTimeline, scripts/cyberpunk-status-timeline.mjs).
 */
const EXTRA = [
  { value: "Double Life", en: "Double Life", type: "Main Job" },
  { value: "Queen of the Highway", en: "Queen of the Highway", type: "Side Job" },
  { value: "I'll Fly Away", en: "I'll Fly Away", type: "Minor Job" },
  { value: "Contrat : Monster Hunt", en: "Gig: Monster Hunt", type: "Gun for Hire" },
];
for (const e of EXTRA) if (!info.has(e.value)) info.set(e.value, { works: new Set([JV]), type: e.type, en: e.en });

/** Tous les épisodes, même sans 1re apparition (morts, et pour que le filtre soit complet). */
const EPISODES = {
  1: ["Let You Down", "Like A Boy", "Smooth Criminal", "Lucky You", "All Eyez On Me", "Girl on Fire", "Stronger", "Stay", "Humanity", "My Moon My Man"],
  2: [
    "Last Chance for a Slow Dance", "Give Me Another Day", "0+2=1", "Someone That I Used To Know",
    "Fades (Pass the Distance)", "Everything Hate", "To the Depths With You", "Serce",
    "Strictly Reserved For You", "Then Everyone Went Home",
  ],
};
for (const [n, titles] of Object.entries(EPISODES)) {
  titles.forEach((t, i) => {
    const v = `Saison ${n}, épisode ${i + 1} : ${t}`;
    if (!info.has(v)) info.set(v, { works: new Set([n === "1" ? ER1 : ER2]), type: "Épisode", en: t });
  });
}

// ---- order groupé ----
const fr = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base" });
const episode = (v) => v.match(/^Saison (\d+), épisode (\d+)/).slice(1).map(Number);
const used = new Set(info.keys());
const placed = new Set();
const take = (list) => list.filter((v) => used.has(v) && !placed.has(v)).map((v) => (placed.add(v), v));
const rest = (pred) => take([...info.keys()].filter((v) => pred(v, info.get(v))).sort(fr));

const isPL = (v, i) => MAIN_PL.includes(v) || [...i.works].every((w) => w === PL);
const sideGroups = (pred) => {
  const g = {
    "Quêtes secondaires": rest((v, i) => pred(v, i) && !GIG_TYPES.has(i.type) && !NCPD_TYPES.has(i.type) && !/^(Contrat : |Aucune mission)/.test(v)),
    Contrats: rest((v, i) => pred(v, i) && (GIG_TYPES.has(i.type) || /^Contrat : /.test(v))),
    "Activités NCPD": rest((v, i) => pred(v, i) && NCPD_TYPES.has(i.type)),
    "Hors mission": rest((v) => pred(v, info.get(v)) && v.startsWith("Aucune mission")),
  };
  return Object.fromEntries(Object.entries(g).filter(([, l]) => l.length));
};
/** Jeu de base : quêtes secondaires par arc, contrats par fixer, activités NCPD par type. */
const subgroupJV = (g) => {
  const en = (v) => info.get(v).en.replace(/^Gig: /, "");
  if (g["Quêtes secondaires"]) g["Quêtes secondaires"] = split(g["Quêtes secondaires"], SIDE_ARCS, en, "Autres quêtes");
  if (g.Contrats) {
    g.Contrats = split(g.Contrats, FIXERS, en);
    for (const l of Object.values(g.Contrats)) l.sort(fr);
  }
  if (g["Activités NCPD"]) g["Activités NCPD"] = split(g["Activités NCPD"], Object.fromEntries(Object.entries(NCPD_GROUPS).map(([k, t]) => [k, [t]])), (v) => info.get(v).type);
  return g;
};

const seasonEps = (n) =>
  take([...used].filter((v) => v.startsWith(`Saison ${n},`)).sort((a, b) => episode(a)[1] - episode(b)[1]));

const order = {};
order[ER1] = seasonEps(1);
const er2 = seasonEps(2);
const jv = {};
for (const [part, list] of Object.entries(MAIN_JV)) {
  const l = take(list);
  if (l.length) jv[part] = l;
}
const pl = { "Missions principales": take(MAIN_PL) };
Object.assign(pl, sideGroups((v, i) => isPL(v, i)));
Object.assign(jv, subgroupJV(sideGroups((v, i) => !isPL(v, i))));
order[JV] = jv;
order[PL] = pl;
order[ER2] = er2;

const missing = [...used].filter((v) => !placed.has(v));
if (missing.length) throw new Error(`valeurs non classées : ${missing.join(", ")}`);
// cohérence œuvre ↔ groupe
function flat(o) {
  return Array.isArray(o) ? o : Object.values(o).flatMap(flat);
}
const groupOf = new Map();
for (const [w, g] of Object.entries(order)) for (const v of flat(g)) groupOf.set(v, w);
const mismatch = data.characters.filter((c) => groupOf.get(c.firstAppearance) !== c.work);

// ---- fieldMapping / fieldPrevalence ----
// Si le champ est déjà un indice (scripts/cyberpunk-hints.mjs), on garde son rôle d'indice et on ne refait que l'order.
const oldFa = data.fieldMapping.work ? data.fieldMapping.firstAppearance : null;
const workEntry = {
  header: "Œuvre",
  fonction: "Comparaison",
  columnWidth: "medium",
  order: [ER1, JV, PL, ER2],
  description:
    "Œuvre où le perso apparaît pour la première fois. Chronologie : Edgerunners Saison 1 → Jeu vidéo → Phantom Liberty → Edgerunners Saison 2.",
};
const faEntry = {
  header: "1ʳᵉ apparition",
  fonction: "Comparaison",
  columnWidth: "large",
  order,
  nonChronologicalGroups: ["Quêtes secondaires", "Contrats", "Activités NCPD", "Hors mission"],
  description:
    "Mission (jeu / Phantom Liberty) ou épisode (Edgerunners) où le perso apparaît pour la première fois, d'après le wiki. Sert au filtre « Qu'as-tu déjà vu ? » : le joueur coche les missions faites et les épisodes vus. « Aucune mission (…) » = perso croisé hors mission (marchand, exploration…).",
};
if (oldFa?.fonction === "Indice") {
  const { columnWidth, ...rest } = faEntry;
  void columnWidth;
  Object.assign(faEntry, { ...rest, header: oldFa.header, fonction: "Indice", hint: oldFa.hint, description: oldFa.description });
  delete faEntry.columnWidth;
}
const fm = {};
for (const [k, v] of Object.entries(data.fieldMapping)) {
  if (k === "firstMission" || k === "work") continue;
  if (k === "firstAppearance") {
    fm.work = workEntry;
    fm.firstAppearance = faEntry;
  } else fm[k] = v;
}
data.fieldMapping = fm;
const fp = {};
for (const [k, v] of Object.entries(data.fieldPrevalence)) {
  if (k === "firstMission" || k === "work") continue;
  if (k === "firstAppearance") fp.work = 1;
  fp[k] = v;
}
data.fieldPrevalence = fp;

fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const ci = process.argv.indexOf("--csv");
if (ci !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[ci + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
const count = (g) => flat(g).length;
console.log(`${data.characters.length} persos, ${used.size} cases dans le filtre :`);
for (const [w, g] of Object.entries(order)) {
  console.log(`  ${w} (${count(g)})` + (Array.isArray(g) ? "" : " : " + Object.entries(g).map(([k, l]) => `${k} ${count(l)}`).join(", ")));
}
if (mismatch.length) console.log("œuvre ≠ groupe :", mismatch.map((c) => `${c.name} (${c.work} / ${c.firstAppearance})`).join(" ; "));
