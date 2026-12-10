/**
 * Univers Genshin Impact : genshin-db-characters.json (instantané du paquet npm genshin-db,
 * noms FR) + npcs.tsv (PNJ majeurs, écrits à la main) → data/genshin-impact.json et
 * data/abilities/genshin-impact.json (mode « Compétence »).
 *
 *   node scripts/genshin/build-genshin.mjs [chemin.csv]   (CSV de relecture optionnel)
 */
import fs from "fs";
import path from "path";

const dir = path.dirname(new URL(import.meta.url).pathname);
const root = path.join(dir, "..", "..");
const UID = "genshin-impact";
const db = JSON.parse(fs.readFileSync(path.join(dir, "genshin-db-characters.json"), "utf8"));

/** Personnages pas encore sortis dans la version en cours (7.2 le 10/12/2026) ou exclus. */
const LIVE_VERSION = 7.2;
const EXCLUDE = new Set(["Manekin", "Manekina"]);

/** Alias de recherche : nom anglais, nom court, vrai nom… */
const EXTRA_ALIASES = {
  Aether: ["Voyageur", "Traveler"],
  Lumine: ["Voyageuse", "Traveler"],
  "Arataki Itto": ["Itto"],
  "Kaedehara Kazuha": ["Kazuha"],
  "Kamisato Ayaka": ["Ayaka"],
  "Kamisato Ayato": ["Ayato"],
  "Kujou Sara": ["Sara"],
  "Kuki Shinobu": ["Shinobu"],
  "Sangonomiya Kokomi": ["Kokomi"],
  "Shikanoin Heizou": ["Heizou"],
  "Yumemizuki Mizuki": ["Mizuki"],
  "Raiden Shogun": ["Raiden", "Ei", "Raiden Ei"],
  Wanderer: ["Wanderer", "Scaramouche", "Kunikuzushi", "Balladeer"],
  Tartaglia: ["Childe", "Ajax"],
  Zhongli: ["Morax", "Rex Lapis"],
  Venti: ["Barbatos"],
  Nahida: ["Kusanali", "Buer"],
  Mavuika: ["Haborym"],
  Thoma: ["Thoma"],
  Rosaria: ["Rosaria"],
  Noelle: ["Noelle"],
  Emilie: ["Emilie"],
  Freminet: ["Freminet"],
  Arlecchino: ["Le Valet", "Peruere"],
  Columbina: ["La Demoiselle"],
  Sandrone: ["La Marionnette"],
  "Hu Tao": ["Hutao"],
  "Yun Jin": ["Yunjin"],
  "Lan Yan": ["Lanyan"],
  "Yae Miko": ["Yae"],
};
/** Région quand genshin-db n'en donne pas. */
const REGION_FIX = { Aether: "Hors Teyvat", Lumine: "Hors Teyvat", Aloy: "Hors Teyvat", Skirk: "Inconnue", Nicole: "Inconnue", Zibai: "Liyue" };
const TITLE_FIX = { Aether: "Voyageur venu d'un autre monde", Lumine: "Voyageuse venue d'un autre monde" };
const ALL_ELEMENTS = ["Anémo", "Géo", "Électro", "Dendro", "Hydro", "Pyro", "Cryo"];
const BUILD = { BODY_LOLI: "Petit", BODY_BOY: "Moyen", BODY_GIRL: "Moyen", BODY_MALE: "Grand", BODY_LADY: "Grand" };

const slug = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const playables = db.characters
  .filter((c) => !EXCLUDE.has(c.en) && Number(c.version) <= LIVE_VERSION)
  .map((c) => {
    const traveler = c.en === "Aether" || c.en === "Lumine";
    const aliases = new Set(EXTRA_ALIASES[c.en] ?? []);
    if (c.en !== c.fr) aliases.add(c.en);
    aliases.delete(c.fr);
    return {
      id: slug(c.en),
      name: c.fr,
      aliases: [...aliases],
      gender: c.gender,
      element: traveler ? ALL_ELEMENTS : c.element,
      weapon: c.weapon,
      rarity: c.rarity === 5 ? "5 étoiles" : "4 étoiles",
      region: REGION_FIX[c.en] ?? c.region,
      build: BUILD[c.body],
      version: c.version,
      affiliation: c.affiliation && c.affiliation !== "..." ? c.affiliation : "Aucune",
      title: TITLE_FIX[c.en] ?? c.title,
      burst: traveler ? "Change selon l'élément" : c.burst,
      _icon: c.icon || `UI_AvatarIcon_${c.en}`,
      _skill: c.skillIcon,
      _burst: c.burstIcon,
      _skillName: c.skill,
    };
  });

const lines = fs.readFileSync(path.join(dir, "npcs.tsv"), "utf8").trim().split(/\r?\n/);
const head = lines.shift().split("\t");
const npcs = lines.map((l) => {
  const r = Object.fromEntries(l.split("\t").map((v, i) => [head[i], v.trim()]));
  const el = r.element.split(",");
  return {
    id: r.id,
    name: r.name,
    aliases: r.aliases ? r.aliases.split(",") : [],
    gender: r.gender,
    element: el.length > 1 ? el : el[0],
    weapon: r.weapon,
    rarity: "Non jouable",
    region: r.region,
    build: r.build,
    version: r.version,
    affiliation: r.affiliation,
    title: r.title,
    burst: "Aucun (non jouable)",
  };
});

const characters = [...playables, ...npcs];
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error("id en double " + c.id);
  ids.add(c.id);
  for (const k of ["gender", "element", "weapon", "region", "build", "version", "affiliation", "title", "burst"])
    if (!c[k] || (Array.isArray(c[k]) && !c[k].length)) throw new Error(`${c.id} : ${k} vide`);
  if (!fs.existsSync(path.join(root, "public", "universes", UID, "characters", `${c.id}.webp`)))
    console.warn("Image manquante :", c.id);
}
characters.sort((x, y) => x.name.localeCompare(y.name, "fr"));

/** Versions groupées par version majeure (setup « Quelles versions ? »). */
const versions = [...new Set(characters.map((c) => c.version))].sort((a, b) => Number(a) - Number(b));
const MAJOR = {
  1: "Version 1.x (Mondstadt, Liyue)",
  2: "Version 2.x (Inazuma)",
  3: "Version 3.x (Sumeru)",
  4: "Version 4.x (Fontaine)",
  5: "Version 5.x (Natlan)",
  6: "Version 6.x « Luna » (Nod-Krai)",
  7: "Version 7.x (Snezhnaya)",
};
const order = {};
for (const v of versions) (order[MAJOR[v.split(".")[0]]] ??= []).push(v);

const universe = {
  id: UID,
  name: "Genshin Impact",
  hintInterval: 5,
  gridFields: ["element", "weapon", "region", "rarity", "gender", "build", "version"],
  fieldMapping: {
    gender: {
      header: "Genre",
      fonction: "Classique",
      columnWidth: "small",
      description: "Homme ou Femme.",
    },
    element: {
      header: "Élément",
      fonction: "Classique",
      description:
        "Élément de la Vision (ou de l'Œil divin / du pouvoir) du personnage. Les Voyageurs les maîtrisent tous ; « Aucun » si le personnage n'en utilise pas.",
    },
    weapon: {
      header: "Arme",
      fonction: "Classique",
      description: "Type d'arme : Épée à une main, Épée à deux mains, Arme d'hast, Arc ou Catalyseur (« Aucune » pour les PNJ qui ne se battent pas avec).",
    },
    rarity: {
      header: "Rareté",
      fonction: "Classique",
      columnWidth: "small",
      description: "5 étoiles, 4 étoiles, ou Non jouable pour les PNJ.",
    },
    region: {
      header: "Région",
      fonction: "Classique",
      description:
        "Nation d'origine ou de rattachement (les Exécuteurs Fatui comptent pour Snezhnaya). « Hors Teyvat » pour les Voyageurs et Aloy.",
    },
    build: {
      header: "Gabarit",
      fonction: "Classique",
      columnWidth: "small",
      description: "Modèle du personnage en jeu : Petit (enfant), Moyen (ado), Grand (adulte) ou Créature (dragons, loup…).",
    },
    version: {
      header: "Version",
      fonction: "Comparaison",
      columnWidth: "small",
      order,
      description:
        "Version de sortie du personnage jouable, ou de première apparition dans l'histoire pour les PNJ (6.0 à 6.8 = « Luna I » à « Luna VIII ») ; la flèche indique s'il est arrivé avant ou après.",
      progressFilter: {
        title: "Quelles versions ?",
        description:
          "Coche les versions (ou les grandes régions) des personnages à deviner. Seuls les personnages arrivés dans ces versions-là pourront être à deviner.",
        allLabel: "Toutes les versions (sans limite)",
        allSelectedSummary: "Toutes les versions",
      },
    },
    affiliation: {
      header: "Affiliation",
      fonction: "Indice",
      description: "Indice 1 : affiliation du personnage (organisation, famille, lieu).",
      hint: { prompt: "Affiliation", icon: "FaUsers", order: 1 },
    },
    title: {
      header: "Titre",
      fonction: "Indice",
      description: "Indice 2 : titre du personnage dans le jeu (sous son nom dans le menu Personnages).",
      hint: { prompt: "Titre", icon: "FaScroll", order: 2 },
    },
    burst: {
      header: "Déchaînement",
      fonction: "Indice",
      description: "Indice 3 : nom du déchaînement élémentaire (Q). « Aucun » pour les PNJ.",
      hint: { prompt: "Déchaînement élémentaire", icon: "FaBolt", order: 3 },
    },
    aliases: {
      header: "Alias",
      fonction: "Recherche",
      description: "Nom anglais, nom court ou vrai nom (recherche uniquement).",
    },
  },
};
const fields = Object.keys(universe.fieldMapping);
const clean = characters.map(({ _icon, _skill, _burst, _skillName, ...c }) => c);
universe.fieldPrevalence = Object.fromEntries(
  fields.map((f) => [
    f,
    Math.round((clean.filter((c) => (Array.isArray(c[f]) ? c[f].length : c[f] !== undefined && c[f] !== "")).length / clean.length) * 1000) / 1000,
  ])
);
universe.characters = clean;
fs.writeFileSync(path.join(root, "data", `${UID}.json`), JSON.stringify(universe, null, 2) + "\n");

/** Mode Compétence : compétence élémentaire (E) et déchaînement (Q) des jouables (sauf Voyageurs). */
const abilities = {
  source: db.source + " ; icônes du jeu (enka.network/ui)",
  noun: "personnage",
  glyph: true,
  keys: [
    { key: "E", label: "E (compétence élémentaire)" },
    { key: "Q", label: "Q (déchaînement)" },
  ],
  characters: Object.fromEntries(
    characters
      .filter((c) => c._skill)
      .map((c) => [
        c.id,
        [
          { key: "E", name: c._skillName },
          { key: "Q", name: c.burst },
        ].filter((x) => fs.existsSync(path.join(root, "public", "universes", UID, "abilities", `${c.id}-${x.key}.webp`))),
      ])
  ),
};
fs.writeFileSync(path.join(root, "data", "abilities", `${UID}.json`), JSON.stringify(abilities, null, 2) + "\n");

const csv = process.argv[2];
if (csv) {
  const cols = ["id", "name", "aliases", "gender", "element", "weapon", "rarity", "region", "build", "version", "affiliation", "title", "burst"];
  const out = [cols.join(";")].concat(
    clean.map((c) => cols.map((k) => (Array.isArray(c[k]) ? c[k].join(", ") : c[k] ?? "")).join(";"))
  );
  fs.writeFileSync(csv, "﻿" + out.join("\n") + "\n");
}
console.log(`${playables.length} jouables + ${npcs.length} PNJ = ${characters.length}`);

/** Correspondance id → fichiers d'images du jeu (pour import-images). */
fs.writeFileSync(
  path.join(dir, "image-files.json"),
  JSON.stringify(Object.fromEntries(characters.filter((c) => c._icon).map((c) => [c.id, { icon: c._icon, E: c._skill, Q: c._burst }])), null, 1) + "\n"
);
