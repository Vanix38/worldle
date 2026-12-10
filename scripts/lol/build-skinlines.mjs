/**
 * Mode « Lignée de skin » LoL : un splash art, on devine sa lignée (PROJET, Gardiens des étoiles...).
 *
 * Source : CommunityDragon (fr_fr skins.json + skinlines.json), lu depuis le navigateur intégré
 * (raw.communitydragon.org est bloqué depuis le cloud) et figé dans scripts/lol/skinlines/ :
 *   skins.tsv  : <persoId> <num> <ids de lignées, virgules> <nom FR de l'apparence>
 *   lines.tsv  : <id de lignée> <nom FR>
 * Images : les splash arts du mode « Splash art » (data/splashes/league-of-legends.json).
 *
 * Usage : node scripts/lol/build-skinlines.mjs [--csv <fichier>]
 *
 * Écrit data/skinlines/league-of-legends.json :
 *   { source, lines: [{ id, name, aliases, count, target }], skins: [{ id, characterId, num, name, lines }] }
 * `target` : la lignée peut être à deviner (au moins MIN_TARGET_SKINS apparences avec splash).
 * Les lignées « fourre-tout » (EXCLUDED) ne sont ni à deviner ni proposées.
 */
import fs from "node:fs";

const UNIVERSE = "league-of-legends";
/** Une lignée n'est à deviner que si elle a au moins ce nombre d'apparences. */
const MIN_TARGET_SKINS = 5;

/** Regroupements : plusieurs lignées CommunityDragon = une seule réponse. */
const MERGES = [
  { name: "Gardiens des étoiles", match: /^Gardiens des étoiles \(saison \d\)$/, aliases: ["Star Guardian", "Gardiens des pyjamas", "Gardienne des étoiles"] },
  { name: "Champions du monde", match: /^Champions du monde : \d{4}$/, aliases: ["Équipes championnes du monde"] },
  { name: "Pentakill", match: /^Pentakill( III : The Lost Chapter)?$/ },
  { name: "Crystalis", match: /^Crystalis (Motus|Indomitus)$/ },
  { name: "Fleur spirituelle", match: /^Fleur spirituelle( onsen)?$/, aliases: ["Spirit Blossom"] },
];

/** Lignées sans thème visuel commun (fourre-tout de Riot) : ignorées. */
const EXCLUDED = new Set([
  "Mythique", // apparences « essence mythique », thèmes sans rapport
  "Merveilles du monde",
  "Fables",
  "Édition Collector",
  "Classique",
  "Classic",
  "Chronique",
]);

/** Noms affichés corrigés (casse). */
const RENAMES = { "opération arctique": "Opération arctique" };

/** Alias (noms anglais, variantes) des lignées les plus connues. */
const ALIASES = {
  PROJET: ["Projet", "PROJECT"],
  "Lune de sang": ["Blood Moon"],
  "Pulsefire": ["Pulsar"],
  "Académie du combat": ["Battle Academia"],
  "Fête à la piscine": ["Pool Party"],
  "Arcade : Héros": ["Arcade"],
  "Arcade : Boss de combat": ["Arcade boss", "Boss de combat"],
  "Hérauts de la nuit et hérauts de l'aube": ["Héraut de l'aube", "Héraut de la nuit", "Nightbringer", "Dawnbringer"],
  "Héros de guerre": ["Warring Kingdoms"],
  "Pulsar sombre": ["Dark Star"],
  "Cosmique": ["Cosmic"],
  "Ouest": ["High Noon", "Far West"],
  "Infernaux": ["Infernal"],
  "Assemblée": ["Coven"],
  "Sorcière": ["Bewitching"],
  "Farces ou friandises": ["Halloween"],
  "Épreuve du solstice": ["Snowdown", "Noël"],
  "Merveilles hivernales": ["Winter Wonder"],
  "Élus de l'hiver": ["Winterblessed"],
  "Café Chouchous": ["Café Cuties"],
  "Section Anima": ["Anima Squad"],
  "Empyréens": ["Empyrean"],
  "Astro-groove": ["Space Groove"],
  "Dracomanciens": ["Dragonmancer"],
  "Voyage immortel": ["Immortal Journey"],
  "Gagne-pain": ["Day job", "Métiers"],
  "Donjons & Barons": ["Fantasy"],
  "Monde des dragons": ["Dragon World"],
  "Cour féérique": ["Faerie Court"],
  "Porcelaine": ["Porcelain"],
  "Bourreaux des cœurs": ["Saint-Valentin", "Heartseeker"],
  "Prototypes de Viktor": ["Creator"],
  "Arcanes": ["Arcana"],
  "Astronautes": ["Astronaut"],
  "Âge d'argent": ["Super héros", "Superhero"],
  "Odyssée": ["Odyssey"],
  "Abeilles !": ["Abeilles", "Bee"],
  "Chats vs Chiens": ["Cats vs Dogs"],
  "Guerriers d'encre": ["Inkshadow"],
  "Combattants spirituels": ["Soul Fighter"],
  "Alliance brisée": ["Broken Covenant"],
  "Festival lunaire": ["Lunar Revel", "Nouvel an lunaire"],
  "Sentinelles de la lumière": ["Sentinels of Light", "Sentinelle"],
  "Royaume des mechas": ["Mecha Kingdoms"],
  "Écailles célestes": ["Heavenscale"],
  "Psychoguerriers": ["Psyops"],
  "Hextech": [],
};

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const readTsv = (file) =>
  fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split("\t"));

const rawLines = new Map(readTsv("scripts/lol/skinlines/lines.tsv").map(([id, name]) => [id, name]));
const splashes = JSON.parse(fs.readFileSync(`data/splashes/${UNIVERSE}.json`, "utf8")).characters;
const hasSplash = (cid, num) => (splashes[cid] ?? []).some((s) => s.num === num);

/** id CommunityDragon -> lignée affichée (null = ignorée). */
const lineOf = new Map();
const lines = new Map();
for (const [rawId, rawName] of rawLines) {
  if (EXCLUDED.has(rawName)) {
    lineOf.set(rawId, null);
    continue;
  }
  const merge = MERGES.find((m) => m.match.test(rawName));
  const name = merge?.name ?? RENAMES[rawName] ?? rawName;
  const id = slug(name);
  if (!lines.has(id)) {
    const aliases = [...(merge?.aliases ?? []), ...(ALIASES[name] ?? [])];
    lines.set(id, { id, name, aliases, count: 0, target: false });
  }
  lineOf.set(rawId, id);
}

const skins = [];
const noLine = [];
for (const [characterId, numText, lineIds, name] of readTsv("scripts/lol/skinlines/skins.tsv")) {
  const num = Number(numText);
  if (!hasSplash(characterId, num)) continue;
  const ids = [...new Set(lineIds.split(",").filter(Boolean).map((x) => lineOf.get(x)).filter(Boolean))];
  if (ids.length === 0) {
    noLine.push(name);
    continue;
  }
  skins.push({ id: `${characterId}-${num}`, characterId, num, name, lines: ids });
  for (const l of ids) lines.get(l).count += 1;
}

for (const l of lines.values()) l.target = l.count >= MIN_TARGET_SKINS;
const usedLines = [...lines.values()].filter((l) => l.count > 0).sort((a, b) => a.name.localeCompare(b.name, "fr"));
for (const l of usedLines) if (l.aliases.length === 0) delete l.aliases;

const out = {
  source: "CommunityDragon fr_fr skins.json + skinlines.json (2026-12-10), splash arts Data Dragon",
  lines: usedLines,
  skins: skins.sort((a, b) => a.id.localeCompare(b.id)),
};
fs.mkdirSync("data/skinlines", { recursive: true });
fs.writeFileSync(`data/skinlines/${UNIVERSE}.json`, JSON.stringify(out, null, 1) + "\n");

const targetLines = usedLines.filter((l) => l.target);
const targetSkins = skins.filter((s) => s.lines.some((l) => lines.get(l).target));
console.log(
  `${usedLines.length} lignées (${targetLines.length} à deviner), ${skins.length} apparences (${targetSkins.length} à deviner), ${noLine.length} sans lignée`
);

const csvIdx = process.argv.indexOf("--csv");
if (csvIdx > 0) {
  const rows = ["lignee;nb_apparences;a_deviner;apparences"];
  for (const l of usedLines) {
    const names = skins.filter((s) => s.lines.includes(l.id)).map((s) => s.name);
    rows.push([l.name, l.count, l.target ? "oui" : "non", names.join(" | ")].map((x) => String(x).replace(/;/g, ",")).join(";"));
  }
  fs.writeFileSync(process.argv[csvIdx + 1], "﻿" + rows.join("\n") + "\n");
}
