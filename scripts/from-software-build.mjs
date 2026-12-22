#!/usr/bin/env node
/**
 * Génère data/from-software.json (univers combiné « From Software ») à partir des 7 univers
 * FromSoftware : Demon's Souls, Dark Souls, Dark Souls II, Bloodborne, Dark Souls III, Sekiro,
 * Elden Ring. Corriger les persos dans le JSON du jeu puis relancer : `npm run from-software:build`.
 *
 * - Ids des persos : `<univers source>--<id>` ; l'image est lue dans le dossier du jeu source
 *   (lib/character-image.ts COMPOSITE_CHARACTER_IMAGES), rien n'est copié.
 * - Colonne « Jeu » (Multivalue, ordre de sortie) ; « Œuvre » (jeu de base / DLC) disparaît, le DLC
 *   se voit dans la 1ʳᵉ apparition.
 * - « 1ʳᵉ apparition » = jeu → (jeu de base / DLC) → zone : l'écran de réglages permet de cocher
 *   des jeux entiers ou seulement les zones déjà faites.
 * - Modes « Arène » et « Armes » : data/arenas/from-software.json et data/weapons/from-software.json
 *   regroupent ceux des 7 jeux (images lues dans le dossier du jeu, champ `image`) ; armes de même
 *   nom VF fusionnées (icône du premier jeu sorti). Relancer après tout changement de ces fichiers.
 * - Persos récurrents (même personnage d'un jeu à l'autre, voir RECURRING) : UNE seule entrée.
 *   Nom, image et indices = entrée `main` ; Jeu = tous ses jeux ; Espèce / Affiliation / Affinité = union ;
 *   Zone = celles du jeu principal + la 1ʳᵉ zone de chaque autre jeu ;
 *   Type = « PNJ et boss » si PNJ dans un jeu et boss dans un autre ; difficulté = la plus facile ;
 *   1ʳᵉ apparition = son premier jeu, et `progressAlso` = sa 1ʳᵉ zone dans les autres jeux, pour qu'il
 *   reste jouable si le joueur n'a coché qu'un de ses jeux. Les homonymes / clins d'œil (Guerriers
 *   désabusés, Yuria, Gardiennes du feu, Pate, Siegward…) restent des persos distincts.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

/** Ordre de sortie (2009 → 2022). */
const GAMES = [
  { id: "demons-souls", label: "Demon's Souls" },
  { id: "dark-souls", label: "Dark Souls" },
  { id: "dark-souls-2", label: "Dark Souls II" },
  { id: "bloodborne", label: "Bloodborne" },
  { id: "dark-souls-3", label: "Dark Souls III" },
  { id: "sekiro", label: "Sekiro" },
  { id: "elden-ring", label: "Elden Ring" },
];

/** Même personnage dans plusieurs jeux : `main` = entrée dont on garde nom, image et indices. */
const RECURRING = [
  {
    main: "dark-souls:patches",
    others: [
      "demons-souls:pat-la-hyene",
      "bloodborne:patches-l-araignee",
      "dark-souls-3:patches-l-incassable",
      "elden-ring:pat",
    ],
  },
  { main: "dark-souls:andre-d-astora", others: ["dark-souls-3:andre-le-forgeron"] },
  { main: "dark-souls:kirk-chevalier-des-epines", others: ["dark-souls-3:kirk-le-long-doigt"] },
  { main: "dark-souls-2:creighton-l-aventurier", others: ["dark-souls-3:creighton-le-vagabond"] },
];

/** Harmonisation des espèces entre jeux (même notion, mots différents). */
const SPECIES_MAP = {
  Divinité: "Dieu",
  Empyréenne: "Empyréen",
  Chat: "Félin",
  Monstre: "Bête",
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const uniq = (a) => [...new Set(a)];
const flatten = (o) => (Array.isArray(o) ? [...o] : Object.values(o).flatMap(flatten));

const sources = Object.fromEntries(
  GAMES.map((g) => [g.id, JSON.parse(fs.readFileSync(path.join(ROOT, "data", `${g.id}.json`), "utf8"))]),
);

// ---------- 1ʳᵉ apparition : jeu → zones, libellés rendus uniques ----------
const labelCount = {};
for (const g of GAMES) {
  for (const l of flatten(sources[g.id].fieldMapping.firstAppearance.order)) labelCount[l] = (labelCount[l] ?? 0) + 1;
}
/** Libellé de zone dans l'univers combiné (suffixe du jeu si la même zone existe dans un autre jeu). */
const zoneLabel = (gameId, label) =>
  labelCount[label] > 1 ? `${label} (${GAMES.find((g) => g.id === gameId).label})` : label;

function renameOrder(order, gameId) {
  if (Array.isArray(order)) return order.map((l) => zoneLabel(gameId, l));
  return Object.fromEntries(Object.entries(order).map(([k, v]) => [k, renameOrder(v, gameId)]));
}

const faOrder = {};
const nonChrono = new Set();
for (const g of GAMES) {
  const fa = sources[g.id].fieldMapping.firstAppearance;
  faOrder[g.label] = renameOrder(fa.order, g.id);
  for (const n of fa.nonChronologicalGroups ?? []) nonChrono.add(n);
}

// ---------- Persos ----------
const gameOf = Object.fromEntries(GAMES.map((g) => [g.id, g.label]));
const rank = Object.fromEntries(GAMES.map((g, i) => [g.label, i]));
const DIFF = sources["elden-ring"].fieldMapping.difficulty.order;

function convert(gameId, c0) {
  const c = clone(c0);
  const out = {
    id: `${gameId}--${c.id}`,
    name: c.name,
    ...(c.aliases?.length ? { aliases: c.aliases } : {}),
    gender: c.gender,
    type: c.type,
    species: uniq(c.species.map((s) => SPECIES_MAP[s] ?? s)),
    affiliation: c.affiliation,
    game: [gameOf[gameId]],
    region: c.region,
    combat: c.combat,
    firstAppearance: zoneLabel(gameId, c.firstAppearance),
    role: c.role,
    place: c.place,
    item: c.item,
    difficulty: c.difficulty,
  };
  return out;
}

const byKey = new Map();
for (const g of GAMES) for (const c of sources[g.id].characters) byKey.set(`${g.id}:${c.id}`, convert(g.id, c));

const merged = new Set();
for (const r of RECURRING) {
  const keys = [r.main, ...r.others];
  for (const k of keys) if (!byKey.has(k)) throw new Error(`RECURRING : ${k} introuvable`);
  const entries = keys.map((k) => byKey.get(k));
  const main = clone(entries[0]);
  const all = [...entries].sort((a, b) => rank[a.game[0]] - rank[b.game[0]]);
  const first = all[0];
  main.aliases = uniq(entries.flatMap((e) => [e.name, ...(e.aliases ?? [])])).filter((n) => n !== main.name);
  main.game = all.map((e) => e.game[0]);
  // Zone : toutes celles du jeu principal + la 1ʳᵉ zone de chaque autre jeu (sinon la case déborde).
  main.region = uniq([...entries[0].region, ...entries.slice(1).map((e) => e.region[0])]);
  for (const f of ["species", "affiliation", "combat"]) {
    let vals = uniq(all.flatMap((e) => e[f]));
    const none = f === "affiliation" ? "Aucune" : "Aucun";
    if (vals.length > 1) vals = vals.filter((v) => v !== none);
    main[f] = vals;
  }
  const types = new Set(all.map((e) => e.type));
  if (types.size > 1) {
    const npc = [...types].some((t) => t === "PNJ" || t === "PNJ et boss");
    const boss = [...types].some((t) => t !== "PNJ");
    main.type = npc && boss ? "PNJ et boss" : main.type;
  }
  main.difficulty = DIFF[Math.min(...all.map((e) => DIFF.indexOf(e.difficulty)))];
  main.firstAppearance = first.firstAppearance;
  main.progressAlso = all.slice(1).map((e) => e.firstAppearance);
  byKey.set(r.main, main);
  for (const k of r.others) merged.add(k);
}

const characters = [...byKey.entries()].filter(([k]) => !merged.has(k)).map(([, c]) => c);
characters.sort((a, b) => a.name.localeCompare(b.name, "fr"));

// Contrôles : ids uniques, 1ʳᵉ apparition connue, noms en double signalés.
const allLabels = new Set(flatten(faOrder));
const ids = new Set();
const names = new Map();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
  for (const l of [c.firstAppearance, ...(c.progressAlso ?? [])])
    if (!allLabels.has(l)) throw new Error(`${c.name} : 1ʳᵉ apparition inconnue « ${l} »`);
  const k = c.name.toLowerCase();
  names.set(k, [...(names.get(k) ?? []), c.id]);
}
for (const [n, list] of names) if (list.length > 1) console.warn(`⚠ nom en double « ${n} » : ${list.join(", ")}`);

// ---------- Colonnes ----------
const er = sources["elden-ring"].fieldMapping;
const fieldMapping = {
  gender: {
    ...er.gender,
    description: "Homme, Femme, Aucun (créatures, dragons, entités) ou Variable (Anri, du sexe opposé au joueur).",
  },
  type: {
    ...er.type,
    description:
      "PNJ, Boss, PNJ et boss (PNJ qu'on peut aussi affronter : Patches, Eileen, Rennala…), Envahisseur (Dark Souls II) ou Protagoniste (le Loup de Sekiro).",
  },
  species: {
    ...er.species,
    description:
      "Humain, Mort-vivant, Dieu, Démon, Dragon, Géant, Grand, Démidieu, Bête, Félin… Orange si une espèce est commune.",
  },
  affiliation: {
    ...er.affiliation,
    description:
      "Factions et serments de chaque jeu (Guerrier solaire, Église du Remède, Clan Ashina, Table ronde…). « Aucune » sinon. Orange si une affiliation est commune.",
  },
  game: {
    header: "Jeu",
    fonction: "Multivalue",
    columnWidth: "medium",
    order: GAMES.map((g) => g.label),
    description:
      "Jeu(x) FromSoftware où on le croise (plusieurs pour les persos récurrents : Patches, Andre, Kirk, Creighton). Orange si un jeu est commun.",
  },
  region: {
    ...er.region,
    header: "Zone",
    description: "Zones (régions, mondes) où on le croise. Orange si une zone est commune (Anor Londo existe dans Dark Souls et Dark Souls III).",
  },
  combat: {
    ...er.combat,
    description:
      "Physique, Magie, Miracles, Pyromancie, Incantations, Arcane, Feu, Foudre, Givre, Ténèbres, Saignement, Folie… « Aucun » pour les PNJ qui ne se battent pas. Orange si une affinité est commune.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    nonChronologicalGroups: [...nonChrono],
    daily: null,
    description:
      "Jeu puis zone où on le croise pour la première fois (jeux dans l'ordre de sortie, zones dans l'ordre de progression : flèche avant/après). Sert aussi aux réglages « Qu'as-tu déjà vu ? » : coche des jeux entiers ou seulement les zones faites.",
    order: faOrder,
  },
  role: er.role,
  place: er.place,
  item: er.item,
  difficulty: er.difficulty,
  aliases: er.aliases,
};

const prevalence = {};
for (const k of Object.keys(fieldMapping)) {
  const n = characters.filter((c) => (Array.isArray(c[k]) ? c[k].length : c[k] != null && c[k] !== "")).length;
  prevalence[k] = Math.round((n / characters.length) * 1000) / 1000;
}

const out = {
  id: "from-software",
  name: "From Software",
  category: "melanges",
  hintInterval: 5,
  fieldPrevalence: prevalence,
  fieldMapping,
  characters,
};
fs.writeFileSync(path.join(ROOT, "data/from-software.json"), JSON.stringify(out, null, 2) + "\n");
const perGame = Object.fromEntries(GAMES.map((g) => [g.label, characters.filter((c) => c.game.includes(g.label)).length]));
console.log(`from-software : ${characters.length} persos`, perGame);

// ---------- Modes « Arène » et « Armes » ----------
/** Id dans l'univers combiné d'un perso d'un jeu (les persos récurrents pointent vers l'entrée principale). */
const mixId = (gameId, charId) => {
  const key = `${gameId}:${charId}`;
  const r = RECURRING.find((x) => x.others.includes(key));
  const k = r ? r.main : key;
  return k.replace(":", "--");
};
const readJson = (p) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null);
const charIds = new Set(characters.map((c) => c.id));

const arenas = [];
const arenaSeen = new Set();
const weapons = new Map();
for (const g of GAMES) {
  const a = readJson(path.join(ROOT, "data/arenas", `${g.id}.json`));
  for (const e of a?.arenas ?? []) {
    const id = mixId(g.id, e.characterId);
    if (!charIds.has(id)) throw new Error(`Arène : ${g.id}/${e.characterId} absent de From Software`);
    if (arenaSeen.has(id)) continue;
    arenaSeen.add(id);
    arenas.push({ characterId: id, place: `${e.place} (${g.label})`, image: `${g.id}/arenas/${e.characterId}.webp` });
  }
  const w = readJson(path.join(ROOT, "data/weapons", `${g.id}.json`));
  for (const it of w?.items ?? []) {
    const prev = weapons.get(it.name);
    if (prev) {
      prev.aliases = uniq([...(prev.aliases ?? []), ...(it.aliases ?? [])]);
      continue;
    }
    weapons.set(it.name, { ...clone(it), image: `${g.id}/weapons/${it.id}.webp` });
  }
}
const weaponIds = new Set();
for (const it of weapons.values()) {
  if (weaponIds.has(it.id)) throw new Error(`Arme : id en double ${it.id}`);
  weaponIds.add(it.id);
}
const writeJson = (p, data) => fs.writeFileSync(path.join(ROOT, p), JSON.stringify(data, null, 2) + "\n");
writeJson("data/arenas/from-software.json", {
  source: "Arènes des 7 jeux (voir chaque univers)",
  arenas,
});
writeJson("data/weapons/from-software.json", {
  source: "Armes des 7 jeux (voir chaque univers) ; même nom VF = une seule arme, icône du premier jeu sorti",
  items: [...weapons.values()].sort((a, b) => a.id.localeCompare(b.id)),
});
console.log(`from-software : ${arenas.length} arènes, ${weapons.size} armes`);
