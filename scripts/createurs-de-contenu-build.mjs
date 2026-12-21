#!/usr/bin/env node
/**
 * Génère data/createurs-de-contenu.json (univers mix « Créateurs de contenu ») à partir de :
 *   - data/youtubeurs-francais.json   (YouTube)
 *   - data/streamers-francais.json    (Twitch)
 *   - data/influenceurs-francais.json (TikTok / Instagram)
 * Corriger une personne dans le JSON de son univers (ou son build.py) puis relancer :
 * `npm run createurs-de-contenu:build`. Le script ne lit que les champs communs, il peut donc être
 * relancé après l'ajout de colonnes dans les univers sources.
 *
 * - Ids : `<univers source>--<id>` ; la photo est lue dans le dossier de l'univers source
 *   (lib/character-image.ts COMPOSITE_CHARACTER_IMAGES), rien n'est copié.
 * - Même personne dans plusieurs univers (SAME) : UNE seule entrée. Nom, photo, vrai nom et indice
 *   viennent de l'entrée `main` (YouTube en priorité) ; Plateforme / Contenu = union ;
 *   Débuts = la plus ancienne plateforme ; Abonnés = la plus grosse audience ; difficulté = la plus facile.
 *   Un doublon possible absent de SAME est signalé (⚠) au lancement.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const exists = (p) => fs.existsSync(path.join(ROOT, p));

const SOURCES = [
  { id: "youtubeurs-francais", platform: "YouTube" },
  { id: "streamers-francais", platform: "Twitch" },
  { id: "influenceurs-francais", platform: null /* champ « Réseau phare » */ },
];
const PLATFORMS = ["YouTube", "Twitch", "TikTok", "Instagram"];

/** Même personne dans plusieurs univers : `main` = entrée dont on garde nom, photo et indices. */
const SAME = [
  ["youtubeurs-francais:squeezie", "streamers-francais:squeezie"],
  ["youtubeurs-francais:michou", "streamers-francais:michou"],
  ["youtubeurs-francais:inoxtag", "streamers-francais:inoxtag"],
  ["youtubeurs-francais:joyca", "streamers-francais:joyca"],
  ["youtubeurs-francais:mastu", "streamers-francais:mastu"],
  ["youtubeurs-francais:lebouseuh", "streamers-francais:lebouseuh"],
  ["youtubeurs-francais:hugodecrypte", "streamers-francais:hugodecrypte"],
  ["youtubeurs-francais:fuze-iii", "streamers-francais:fuzeiii"],
  ["youtubeurs-francais:antoine-daniel", "streamers-francais:antoinedaniel"],
  ["youtubeurs-francais:frigiel", "streamers-francais:frigiel"],
  ["youtubeurs-francais:locklear", "streamers-francais:locklear"],
  ["youtubeurs-francais:benzaie", "streamers-francais:benzaie"],
  ["youtubeurs-francais:maxime-biaggi", "streamers-francais:maximebiaggi"],
  ["youtubeurs-francais:joueur-du-grenier", "streamers-francais:joueur-du-grenier"],
  ["youtubeurs-francais:seb-du-grenier", "streamers-francais:sebjdg"],
  ["youtubeurs-francais:aypierre", "streamers-francais:aypierre"],
  ["youtubeurs-francais:doigby", "streamers-francais:doigby"],
  ["youtubeurs-francais:gotaga", "streamers-francais:gotaga"],
  ["youtubeurs-francais:linguisticae", "streamers-francais:montedelinguisticae"],
  ["youtubeurs-francais:zack-nani", "streamers-francais:zacknani"],
  ["youtubeurs-francais:djilsi", "streamers-francais:djilsi"],
  ["youtubeurs-francais:davidlafargepokemon", "streamers-francais:davidlafargeoff"],
  // Prime (Amine Mekri) : chaîne YouTube humour + chaîne Twitch foot PrimeTimeFut.
  ["youtubeurs-francais:prime", "streamers-francais:primetimefut"],
];
/** Homonymes / alias communs qui ne sont PAS la même personne (évite le ⚠). */
const NOT_SAME = [];

/** Contenu des streamers (une seule valeur, souvent un jeu) → vocabulaire commun des trois univers. */
const STREAM_CONTENT = {
  Discussion: ["Discussion"],
  Variété: ["Gaming"],
  "League of Legends": ["Gaming", "Esport"],
  FPS: ["Gaming", "Esport"],
  Fortnite: ["Gaming", "Esport"],
  "Teamfight Tactics": ["Gaming", "Esport"],
  "Rocket League": ["Gaming", "Esport"],
  "Jeux de combat": ["Gaming", "Esport"],
  Minecraft: ["Gaming"],
  "MMO / RPG": ["Gaming"],
  Rétrogaming: ["Gaming"],
  Stratégie: ["Gaming"],
  Football: ["Sport"],
  Actualité: ["Actualité"],
  Cuisine: ["Cuisine"],
  IRL: ["Vlog"],
  Échecs: ["Jeux de société"],
  "Jeux de société": ["Jeux de société"],
};

/** Vrai nom des streamers dont la chaîne porte déjà le vrai nom (pas d'alias distinct). */
const STREAMER_REAL_NAME_IS_NAME = new Set(["adrienmenielle", "clemovitch", "jeanmassiet", "samzirah", "samueletienne"]);

const DIFF = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"];
const uniq = (a) => [...new Set(a)];
const norm = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const slug = (s) =>
  String(s)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const millions = (n) => (n >= 1 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100);

const data = Object.fromEntries(SOURCES.map((s) => [s.id, readJson(`data/${s.id}.json`)]));

// ---------- Relevés bruts (audience exacte Twitch, date de création TikTok) ----------
const twitchRaw = new Map();
if (exists("scripts/streamers-francais/streamers.json")) {
  for (const s of readJson("scripts/streamers-francais/streamers.json")) {
    twitchRaw.set(s.login.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""), s);
  }
}
const tiktokCreated = new Map();
if (exists("scripts/influenceurs-francais/roster.tsv") && exists("scripts/influenceurs-francais/tiktok.json")) {
  const ct = new Map(readJson("scripts/influenceurs-francais/tiktok.json").map((t) => [t.h.toLowerCase(), t.ct]));
  const rows = fs
    .readFileSync(path.join(ROOT, "scripts/influenceurs-francais/roster.tsv"), "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => l.split("\t"));
  for (const r of rows) {
    const t = ct.get((r[6] ?? "").trim().toLowerCase());
    if (t) tiktokCreated.set(slug(r[0]), new Date(t * 1000).getUTCFullYear());
  }
}
/** Tranches de followers Twitch → millions (si le relevé brut manque). */
const TIER_MID = {
  "Moins de 100 k": 0.05,
  "100 k – 250 k": 0.17,
  "250 k – 500 k": 0.37,
  "500 k – 1 M": 0.75,
  "1 M – 2 M": 1.5,
  "Plus de 2 M": 2.5,
};

// ---------- Conversion de chaque personne ----------
function convert(sourceId, c) {
  const base = {
    id: `${sourceId}--${c.id}`,
    name: c.name,
    aliases: c.aliases ?? [],
    gender: c.gender,
    birthYear: num(c.birthYear) ?? "?",
    difficulty: c.difficulty,
  };
  if (sourceId === "youtubeurs-francais") {
    return {
      ...base,
      platform: ["YouTube"],
      content: [...c.content],
      debutYear: num(c.debutYear) ?? "?",
      audience: c.subscribers,
      realName: c.realName,
      clue: c.birthCity ? `Ville de naissance : ${c.birthCity}` : null,
    };
  }
  if (sourceId === "streamers-francais") {
    const raw = twitchRaw.get(c.id);
    const content = STREAM_CONTENT[c.content];
    if (!content) throw new Error(`Contenu streamer inconnu « ${c.content} » (${c.name}) : compléter STREAM_CONTENT`);
    const names = new Set([norm(c.name), norm(c.id), ...(raw ? [norm(raw.login)] : [])]);
    const real = (c.aliases ?? []).find((a) => /\s/.test(a.trim()) && !names.has(norm(a)));
    return {
      ...base,
      platform: ["Twitch"],
      content,
      debutYear: num(c.twitchSince) ?? "?",
      audience: raw ? millions(raw.followers / 1e6) : TIER_MID[c.followers],
      realName: real ?? (STREAMER_REAL_NAME_IS_NAME.has(c.id) ? "C'est son vrai nom" : "Non communiqué"),
      clue: c.hint2 && c.hint2 !== "Bio Twitch vide" ? `Bio Twitch : « ${c.hint2} »` : `Catégorie la plus streamée : ${c.hint1}`,
    };
  }
  // influenceurs-francais
  return {
    ...base,
    platform: [c.platform],
    content: [...c.content],
    debutYear: num(c.debutYear) ?? num(c.startYear) ?? tiktokCreated.get(c.id) ?? "?",
    audience: c.followers,
    realName: c.realName,
    clue: c.signature ? `Contenu phare : ${c.signature}` : null,
  };
}

const byKey = new Map();
for (const s of SOURCES) for (const c of data[s.id].characters) byKey.set(`${s.id}:${c.id}`, convert(s.id, c));

// ---------- Fusion des doublons ----------
const merged = new Set();
const minYear = (vals) => {
  const n = vals.filter((v) => typeof v === "number");
  return n.length ? Math.min(...n) : "?";
};
for (const keys of SAME) {
  for (const k of keys) if (!byKey.has(k)) throw new Error(`SAME : ${k} introuvable`);
  const entries = keys.map((k) => byKey.get(k));
  const main = { ...entries[0] };
  main.aliases = uniq(entries.flatMap((e) => [e.name, ...e.aliases])).filter((n) => n !== main.name);
  main.platform = PLATFORMS.filter((p) => entries.some((e) => e.platform.includes(p)));
  main.content = uniq(entries.flatMap((e) => e.content));
  main.debutYear = minYear(entries.map((e) => e.debutYear));
  main.audience = Math.max(...entries.map((e) => e.audience));
  if (main.birthYear === "?") main.birthYear = entries.find((e) => e.birthYear !== "?")?.birthYear ?? "?";
  main.difficulty = DIFF[Math.min(...entries.map((e) => DIFF.indexOf(e.difficulty)))];
  if (["Non communiqué", "C'est son vrai nom"].includes(main.realName)) {
    const other = entries.find((e) => !["Non communiqué", "C'est son vrai nom"].includes(e.realName));
    if (other && main.realName === "Non communiqué") main.realName = other.realName;
  }
  main.clue = entries.map((e) => e.clue).find(Boolean) ?? null;
  byKey.set(keys[0], main);
  for (const k of keys.slice(1)) merged.add(k);
}

// Doublons possibles non déclarés (même nom ou alias dans deux univers).
const declared = new Set(SAME.flatMap((keys) => keys.slice(1).map((k) => `${keys[0]}|${k}`)));
const ignore = new Set(NOT_SAME.map((p) => p.join("|")));
const seen = new Map();
for (const [k, c] of byKey) {
  for (const n of uniq([c.name, ...c.aliases].map(norm)).filter((n) => n.length >= 4)) {
    for (const other of seen.get(n) ?? []) {
      if (other.split(":")[0] === k.split(":")[0]) continue;
      const pair = `${other}|${k}`;
      if (!declared.has(pair) && !ignore.has(pair) && !merged.has(k) && !merged.has(other))
        console.warn(`⚠ doublon possible : ${other} ↔ ${k} (« ${n} ») — l'ajouter à SAME ou NOT_SAME`);
    }
    seen.set(n, [...(seen.get(n) ?? []), k]);
  }
}

const characters = [...byKey.entries()]
  .filter(([k]) => !merged.has(k))
  .map(([, c]) => {
    const out = {
      id: c.id,
      name: c.name,
      ...(c.aliases.length ? { aliases: c.aliases } : {}),
      gender: c.gender,
      platform: c.platform,
      content: c.content,
      birthYear: c.birthYear,
      debutYear: c.debutYear,
      audience: c.audience,
      difficulty: c.difficulty,
      realName: c.realName,
    };
    if (c.clue) out.clue = c.clue;
    return out;
  })
  .sort((a, b) => a.name.localeCompare(b.name, "fr"));

// Contrôles.
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
  if (!DIFF.includes(c.difficulty)) throw new Error(`${c.name} : difficulté « ${c.difficulty} »`);
  if (typeof c.audience !== "number") throw new Error(`${c.name} : abonnés manquants`);
  for (const p of c.platform) if (!PLATFORMS.includes(p)) throw new Error(`${c.name} : plateforme « ${p} »`);
}

// ---------- Colonnes ----------
const contentValues = uniq(characters.flatMap((c) => c.content)).sort((a, b) => a.localeCompare(b, "fr"));
const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
  platform: {
    header: "Plateforme",
    fonction: "Multivalue",
    order: PLATFORMS,
    description:
      "Plateforme(s) où il ou elle s'est fait connaître : YouTube, Twitch, TikTok ou Instagram (réseau phare pour les influenceurs). Plusieurs pour ceux qui sont à la fois youtubeurs et streamers. Orange si au moins une plateforme est commune.",
  },
  content: {
    header: "Contenu",
    fonction: "Multivalue",
    description: `Grands types de contenus (${contentValues.join(", ")}). Orange si au moins un type est commun.`,
  },
  birthYear: {
    header: "Naissance",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description: "Année de naissance (Wikidata). « ? » si elle n'est pas publique : pas de flèche.",
  },
  debutYear: {
    header: "Débuts",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description:
      "Année de création de sa première chaîne ou de son compte (YouTube, Twitch ou TikTok). « ? » si elle n'est pas connue (comptes Instagram).",
  },
  audience: {
    header: "Abonnés (M)",
    fonction: "ComparaisonChiffre",
    columnWidth: "small",
    description:
      "Abonnés ou followers sur sa plus grosse plateforme, en millions (relevés de décembre 2026). ↑ = plus d'abonnés ; ↓ = moins.",
  },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: DIFF,
    description: "Notoriété (celle de son univers d'origine ; la plus facile pour ceux qui sont sur plusieurs plateformes).",
  },
  aliases: { header: "Alias", fonction: "Recherche", description: "Vrai nom, pseudos et noms de chaîne, utilisés pour la recherche." },
  clue: {
    header: "Indice 1",
    fonction: "Indice",
    hint: { prompt: "Signe particulier", icon: "FaHashtag", order: 1 },
    description:
      "Youtubeurs : ville de naissance ; streamers : bio Twitch (pseudo masqué) ; influenceurs : ce qui l'a fait connaître.",
  },
  realName: {
    header: "Indice 2",
    fonction: "Indice",
    hint: { prompt: "Vrai nom", icon: "FaIdCard", order: 2 },
    description: "Vrai nom quand il est public.",
  },
};

const prevalence = {};
for (const k of Object.keys(fieldMapping)) {
  const n = characters.filter((c) => (Array.isArray(c[k]) ? c[k].length : c[k] != null && c[k] !== "")).length;
  prevalence[k] = Math.round((n / characters.length) * 1000) / 1000;
}

const out = {
  id: "createurs-de-contenu",
  name: "Créateurs de contenu",
  category: "personnalites",
  hintInterval: 4,
  gridFields: ["gender", "platform", "content", "birthYear", "debutYear", "audience"],
  fieldPrevalence: prevalence,
  fieldMapping,
  characters,
};
fs.writeFileSync(path.join(ROOT, "data/createurs-de-contenu.json"), JSON.stringify(out, null, 2) + "\n");
const perPlatform = Object.fromEntries(PLATFORMS.map((p) => [p, characters.filter((c) => c.platform.includes(p)).length]));
const unknownDebut = characters.filter((c) => c.debutYear === "?").length;
console.log(`createurs-de-contenu : ${characters.length} créateurs`, perPlatform, `(débuts « ? » : ${unknownDebut})`);
