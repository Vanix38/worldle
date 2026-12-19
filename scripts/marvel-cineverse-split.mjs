#!/usr/bin/env node
/**
 * Génère les univers par franchise à partir de data/marvel-cineverse.json (source unique, univers
 * « Divers » qui garde tout le Cinéverse) :
 *   mcu, ssu, x-men-fox, quatre-fantastiques-fox, spider-man-raimi, amazing-spider-man,
 *   spider-verse, marvel-independants → data/<id>.json (+ data/quotes/<id>.json si citations).
 *
 * Corriger les persos dans data/marvel-cineverse.json puis relancer : `npm run marvel-cineverse:split`.
 * Un perso vu dans une œuvre d'une autre franchise (ex. Peter Parker de Raimi dans No Way Home)
 * est aussi dans cet univers, avec comme 1ʳᵉ apparition sa première œuvre de cette franchise.
 * Images partagées avec « marvel-cineverse » (lib/character-image.ts SHARED_CHARACTER_IMAGES).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const src = JSON.parse(fs.readFileSync(path.join(ROOT, "data/marvel-cineverse.json"), "utf8"));
const quotesSrc = JSON.parse(fs.readFileSync(path.join(ROOT, "data/quotes/marvel-cineverse.json"), "utf8"));

/** Univers dérivés : valeur `universe` (Franchise) des persos → univers. */
const SUBS = [
  {
    id: "mcu",
    name: "Marvel Cinematic Universe",
    franchise: "MCU",
    category: "films-series",
    importance: "films et séries Marvel Studios, Netflix, ABC, Hulu, What If…?",
  },
  { id: "ssu", name: "Sony's Spider-Man Universe", franchise: "SSU", category: "films-series", importance: "Venom, Morbius, Madame Web, Kraven" },
  { id: "x-men-fox", name: "X-Men (films Fox)", franchise: "Fox X-Men", category: "films-series", importance: "X-Men, Wolverine, Deadpool, Logan, New Mutants, Legion, The Gifted" },
  {
    id: "quatre-fantastiques-fox",
    name: "Les 4 Fantastiques (Fox)",
    franchise: "Fox Fantastiques",
    category: "films-series",
    importance: "films 2005, 2007 et 2015",
  },
  { id: "spider-man-raimi", name: "Spider-Man (trilogie Raimi)", franchise: "Raimi-Verse", category: "films-series", importance: "films 2002–2007" },
  {
    id: "amazing-spider-man",
    name: "The Amazing Spider-Man",
    franchise: "Webb-Verse",
    category: "films-series",
    importance: "films 2012 et 2014",
  },
  { id: "spider-verse", name: "Spider-Verse", franchise: "Spider-Verse", category: "films-series", importance: "films d'animation Sony" },
  {
    id: "marvel-independants",
    name: "Marvel : films indépendants",
    franchise: "Indépendants",
    category: "films-series",
    importance: "Blade, Daredevil, Elektra, Ghost Rider, Punisher, Homme-Chose",
  },
];

/** Franchise d'une œuvre, quand la majorité de ses persos n'y suffit pas. */
const WORK_FRANCHISE = {
  Daredevil: "Indépendants",
  Deadpool: "Fox X-Men",
  "Deadpool 2": "Fox X-Men",
  "Deadpool & Wolverine": "MCU",
  "Avengers : Doomsday": "MCU", // aucun perso n'y fait sa 1ʳᵉ apparition
  Venom: "SSU",
};

/** Apparitions croisées à ignorer (erreur de données ou homonyme). */
const IGNORE_CROSS = new Set([
  "wilson_fisk-mcu-616 → Indépendants", // « Daredevil » = la série Netflix, pas le film de 2003
  "stan_lee-spider-verse-8311b → SSU", // caméo d'un autre Stan Lee
  // X-Men Fox d'Avengers : Doomsday : restent dans leur univers (Vanix, 19/12/2026).
  "charles_xavier-adult-fox_x_men-10005 → MCU",
  "erik_lehnsherr-adult-fox_x_men-10005 → MCU",
  "scott_summers-adult-fox_x_men-10005 → MCU",
  "hank_mccoy-adult-fox_x_men-10005 → MCU",
  "kurt_wagner-fox_x_men-10005 → MCU",
  "raven_darkholme-fox_x_men-10005 → MCU",
]);

/** Saga des films indépendants (colonne qui remplace « Franchise »), d'après la Terre. */
const INDEPENDANT_SAGA = {
  26320: "Blade",
  701306: "Daredevil",
  121347: "Ghost Rider",
  47281: "Punisher",
  58732: "Punisher",
  58460: "Homme-Chose",
};

/** Dans un univers dérivé, les persos de la franchise sont plus connus : +1 cran (sauf Impossible). */
const DIFFICULTY_UP = { Facile: "Très Facile", Moyen: "Facile", Difficile: "Moyen" };

const KEEP_EARTH = new Set(["mcu", "x-men-fox", "quatre-fantastiques-fox"]);

const clone = (o) => JSON.parse(JSON.stringify(o));
const fm = src.fieldMapping;
const order = fm.firstAppearance.order;
const labels = Object.values(order).flat();
const rank = Object.fromEntries(labels.map((l, i) => [l, i]));
const yearOf = {};
for (const [y, list] of Object.entries(order)) for (const l of list) yearOf[l] = y;

// Franchise de chaque œuvre : majorité des persos qui y apparaissent pour la 1ʳᵉ fois.
const votes = {};
for (const c of src.characters) {
  const v = (votes[c.firstAppearance] ??= {});
  v[c.universe] = (v[c.universe] ?? 0) + 1;
}
const workFranchise = {};
for (const l of labels) {
  workFranchise[l] = WORK_FRANCHISE[l] ?? Object.entries(votes[l] ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
}

const works = (c) => c.hint3.split(", ").filter((w) => w in rank);

/** Persos d'une franchise : les siens + ceux d'autres franchises vus dans une de ses œuvres. */
function charactersOf(franchise) {
  const out = [];
  for (const c0 of src.characters) {
    const own = c0.universe === franchise;
    const inFranchise = works(c0).filter((w) => workFranchise[w] === franchise);
    if (!own && (!inFranchise.length || IGNORE_CROSS.has(`${c0.id} → ${franchise}`))) continue;
    const c = clone(c0);
    if (!own) {
      c.firstAppearance = inFranchise[0];
      c.hint1 = yearOf[c.firstAppearance];
    } else if (workFranchise[c.firstAppearance] !== franchise && inFranchise.length) {
      // 1ʳᵉ œuvre dans une autre franchise (ex. Dopinder, Deadpool) : on garde la plus ancienne des siennes.
      c.firstAppearance = inFranchise[0];
      c.hint1 = yearOf[c.firstAppearance];
    }
    out.push(c);
  }
  return out;
}

/** Retire « (Franchise) » à la fin du nom quand c'est la franchise de l'univers et sans doublon. */
function stripSuffix(chars, franchise) {
  const suffix = ` (${franchise})`;
  const stripped = (n) => (n.endsWith(suffix) ? n.slice(0, -suffix.length) : n);
  const count = {};
  for (const c of chars) count[stripped(c.name)] = (count[stripped(c.name)] ?? 0) + 1;
  for (const c of chars) {
    const s = stripped(c.name);
    if (s !== c.name && count[s] === 1) {
      c.name = s;
    }
  }
}

function distinct(chars, key) {
  return new Set(chars.map((c) => JSON.stringify(c[key]))).size;
}

const written = [];
for (const sub of SUBS) {
  const characters = charactersOf(sub.franchise);
  stripSuffix(characters, sub.franchise);
  const mapping = clone(fm);

  // Ordre des œuvres limité à celles des persos de l'univers.
  const used = new Set(characters.map((c) => c.firstAppearance));
  // Saisons de mort des statuts sans spoiler (statusTimeline) : doivent rester dans l'ordre.
  for (const c of characters) for (const step of c.statusTimeline ?? []) if (step.from) used.add(step.from);
  mapping.firstAppearance.order = Object.fromEntries(
    Object.entries(order)
      .map(([y, list]) => [y, list.filter((l) => used.has(l))])
      .filter(([, list]) => list.length),
  );
  mapping.firstAppearance.description =
    "Première œuvre de la franchise où le personnage apparaît ; la colonne compare l'ordre de sortie. Sert aussi au filtre « Qu'as-tu déjà vu ? ».";
  mapping.status.description = `État du personnage à la dernière œuvre prise en compte (${sub.importance}). Valeurs possibles : Décédé, En Vie, Inconnu.`;

  if (sub.franchise === "Indépendants") {
    for (const c of characters) {
      const saga = INDEPENDANT_SAGA[c.earth];
      if (!saga) throw new Error(`Indépendants : saga inconnue pour ${c.name} (Terre ${c.earth})`);
      c.universe = saga;
    }
    mapping.universe = {
      header: "Saga",
      fonction: "Classique",
      description: "Saga de films du personnage : Blade, Daredevil (avec Elektra), Ghost Rider, Punisher ou Homme-Chose.",
    };
  } else {
    // Une seule franchise (plus quelques invités d'autres films) : colonne inutile.
    delete mapping.universe;
    for (const c of characters) delete c.universe;
  }
  // Terre utile seulement là où le multivers compte (MCU : What If, Loki, 838… ; Fox : Logan, Deadpool 2, Legion, The Gifted ; 4 Fantastiques : 2005 vs 2015).
  if (!KEEP_EARTH.has(sub.id) || distinct(characters, "earth") <= 1) {
    delete mapping.earth;
    for (const c of characters) delete c.earth;
  }

  if (sub.id !== "mcu") {
    for (const c of characters) if (c.difficulty in DIFFICULTY_UP) c.difficulty = DIFFICULTY_UP[c.difficulty];
  }

  const out = {
    id: sub.id,
    name: sub.name,
    category: sub.category,
    fieldMapping: mapping,
    ...(src.fieldPrevalence ? { fieldPrevalence: src.fieldPrevalence } : {}),
    characters,
  };
  fs.writeFileSync(path.join(ROOT, `data/${sub.id}.json`), JSON.stringify(out, null, 2) + "\n");

  // Citations des persos de l'univers.
  const ids = new Set(characters.map((c) => c.id));
  const quotes = Object.fromEntries(Object.entries(quotesSrc.quotes).filter(([id]) => ids.has(id)));
  const qFile = path.join(ROOT, `data/quotes/${sub.id}.json`);
  if (Object.keys(quotes).length) {
    fs.writeFileSync(qFile, JSON.stringify({ ...quotesSrc, universeId: sub.id, quotes }, null, 2) + "\n");
  } else if (fs.existsSync(qFile)) fs.rmSync(qFile);

  const guests = characters.filter((c) => {
    const o = src.characters.find((x) => x.id === c.id);
    return o.universe !== sub.franchise;
  });
  written.push(`${sub.id} : ${characters.length} persos (dont ${guests.length} venus d'une autre franchise), ${Object.keys(quotes).length} avec citations`);
}
console.log(written.join("\n"));
