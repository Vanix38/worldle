#!/usr/bin/env node
/**
 * Génère les deux univers dérivés de data/cyberpunk.json (source unique, univers « Divers ») :
 * - data/cyberpunk-2077.json : jeu de base + Phantom Liberty (catégorie Jeux vidéo)
 * - data/cyberpunk-edgerunners.json : anime Saison 1 + Saison 2 (catégorie Anime)
 *
 * Corriger les persos dans data/cyberpunk.json puis relancer : `node scripts/cyberpunk-split.mjs`.
 * Un perso présent dans les deux œuvres va dans les deux (BOTH ci-dessous), avec ses valeurs
 * propres à chaque œuvre. Les images sont partagées avec l'univers « cyberpunk »
 * (lib/character-image.ts SHARED_CHARACTER_IMAGES), rien à copier.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = JSON.parse(fs.readFileSync(path.join(ROOT, "data/cyberpunk.json"), "utf8"));

const GAME_WORKS = { "Jeu vidéo": "Jeu de base", "Phantom Liberty": "Phantom Liberty" };
const ANIME_WORKS = { "Edgerunners Saison 1": "Saison 1", "Edgerunners Saison 2": "Saison 2" };

/**
 * Persos des deux œuvres. Dans data/cyberpunk.json, `work`/`firstAppearance` = la plus ancienne
 * (Edgerunners S1 passe avant le jeu) : on donne ici les valeurs de l'autre œuvre.
 */
const BOTH = {
  "adam-smasher": {
    game: { work: "Jeu de base", firstAppearance: "Le casse" },
    anime: { status: "Vivant" },
  },
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const fm = src.fieldMapping;
const faOrder = fm.firstAppearance.order;

function labelsOf(order) {
  const out = [];
  const walk = (o) => (Array.isArray(o) ? out.push(...o) : Object.values(o).forEach(walk));
  walk(order);
  return new Set(out);
}

/** Garde les étapes de statusTimeline dont le libellé existe dans l'univers dérivé. */
function cleanTimeline(c, labels) {
  if (!c.statusTimeline) return c;
  const steps = c.statusTimeline.filter((s) => !s.from || labels.has(s.from));
  if (steps.length <= 1) {
    c.status = steps.length ? steps[steps.length - 1].value : c.status;
    delete c.statusTimeline;
  } else c.statusTimeline = steps;
  return c;
}

function header(id, name, category, mapping, extra = {}) {
  return {
    id,
    name,
    category,
    ...extra,
    fieldMapping: mapping,
    fieldPrevalence: Object.fromEntries(
      Object.entries(src.fieldPrevalence).filter(([k]) => k in mapping),
    ),
    hintInterval: src.hintInterval,
  };
}

// ---------- Cyberpunk 2077 ----------
{
  const order = { "Jeu de base": faOrder["Jeu vidéo"], "Phantom Liberty": faOrder["Phantom Liberty"] };
  const labels = labelsOf(order);
  const mapping = clone(fm);
  mapping.work = {
    ...mapping.work,
    order: ["Jeu de base", "Phantom Liberty"],
    description: "Contenu où le perso apparaît pour la première fois : jeu de base ou extension Phantom Liberty.",
  };
  mapping.firstAppearance = {
    ...mapping.firstAppearance,
    order,
    description:
      "Indice 3 : mission (jeu de base / Phantom Liberty) où le perso apparaît pour la première fois, d'après le wiki. Sert aussi au filtre « Qu'as-tu déjà vu ? » : le joueur coche les missions faites. « Aucune mission (…) » = perso croisé hors mission (marchand, exploration…).",
  };
  mapping.importance = {
    ...mapping.importance,
    description:
      "Place du personnage dans l’histoire : Principal (intrigue principale du jeu ou de Phantom Liberty), Secondaire (quêtes annexes, rôle récurrent) ou Figurant.",
  };
  const characters = [];
  for (const c0 of src.characters) {
    const both = BOTH[c0.id];
    if (!(c0.work in GAME_WORKS) && !both) continue;
    const c = { ...clone(c0), ...(both?.game ?? {}) };
    if (c.work in GAME_WORKS) c.work = GAME_WORKS[c.work];
    if (!labels.has(c.firstAppearance)) throw new Error(`2077: ${c.name} firstAppearance ${c.firstAppearance}`);
    characters.push(cleanTimeline(c, labels));
  }
  const out = { ...header("cyberpunk-2077", "Cyberpunk 2077", "jeux-video", mapping), characters };
  fs.writeFileSync(path.join(ROOT, "data/cyberpunk-2077.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`cyberpunk-2077 : ${characters.length} persos`);
}

// ---------- Cyberpunk: Edgerunners ----------
{
  const order = {
    "Saison 1": faOrder["Edgerunners Saison 1"],
    "Saison 2": faOrder["Edgerunners Saison 2"],
  };
  const labels = labelsOf(order);
  const mapping = clone(fm);
  // Presque tous les persos sont humains et de Night City : colonnes sans intérêt ici.
  delete mapping.type;
  delete mapping.region;
  // Pas de quêtes à choix dans l'anime.
  mapping.status = {
    ...mapping.status,
    description: "Vivant, Mort ou Inconnu (sans spoiler : « Mort » seulement à partir de l'épisode de la mort si tu as réglé ta progression).",
  };
  mapping.role = {
    ...mapping.role,
    description:
      "Rôle(s) Cyberpunk : Solo, Netrunner, Techie, Nomad, Medtech, Fixer, Corpo, Rockerboy… plus des classes non officielles (Gangster, IA). Orange si au moins un rôle est commun.",
  };
  mapping.work = {
    header: "Saison",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Saison 1", "Saison 2"],
    description: "Saison où le perso apparaît pour la première fois.",
  };
  mapping.firstAppearance = {
    ...mapping.firstAppearance,
    order,
    description:
      "Indice 3 : épisode où le perso apparaît pour la première fois. Sert aussi au filtre « Qu'as-tu déjà vu ? » : le joueur coche les épisodes vus.",
  };
  delete mapping.firstAppearance.nonChronologicalGroups;
  mapping.importance = {
    ...mapping.importance,
    description:
      "Place du personnage dans l’histoire : Principal (crew de David, Team King, grands méchants), Secondaire (rôle récurrent) ou Figurant.",
  };
  const characters = [];
  for (const c0 of src.characters) {
    if (!(c0.work in ANIME_WORKS)) continue;
    const c = { ...clone(c0), ...(BOTH[c0.id]?.anime ?? {}) };
    c.work = ANIME_WORKS[c.work];
    delete c.type;
    delete c.region;
    if (c.status === "Selon les choix") throw new Error(`Edgerunners: ${c.name} « Selon les choix »`);
    if (!labels.has(c.firstAppearance)) throw new Error(`Edgerunners: ${c.name} firstAppearance ${c.firstAppearance}`);
    characters.push(cleanTimeline(c, labels));
  }
  const out = {
    ...header("cyberpunk-edgerunners", "Cyberpunk: Edgerunners", "anime", mapping),
    characters,
  };
  fs.writeFileSync(path.join(ROOT, "data/cyberpunk-edgerunners.json"), JSON.stringify(out, null, 2) + "\n");
  console.log(`cyberpunk-edgerunners : ${characters.length} persos`);
}
