/**
 * Logo Quiz LoL : sections « Runes » (5 voies + toutes les runes) et « Sorts d'invocateur »
 * (sorts actuels + anciens sorts retirés du jeu).
 *
 * Source : Data Dragon (miroir GitHub InFinity54/LoL_DDragon) :
 *   git sparse-checkout set --no-cone '/latest/data/fr_FR/runesReforged.json' '/latest/data/en_US/runesReforged.json' \
 *     '/latest/data/fr_FR/summoner.json' '/latest/data/en_US/summoner.json' '/latest/img/spell/Summoner*' '/img/perk-images/*'
 *
 * Usage : node scripts/lol/build-logo-runes.mjs <chemin du clone>   (dossier qui contient latest/ et img/)
 *
 * Écrit (les autres sections du pack sont gardées) :
 *   data/logo-quiz/league-of-legends.json  sections « runes » et « sorts-invocateur »
 *   public/logo-quiz/league-of-legends/logos/rune-<id>.webp, sort-<id>.webp  (192×192)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UNIVERSE = "league-of-legends";
const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/build-logo-runes.mjs <LoL_DDragon>");
  process.exit(1);
}
const ICON_SIZE = 192;
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const clean = (s) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();
const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const packFile = `data/logo-quiz/${UNIVERSE}.json`;
const pack = JSON.parse(fs.readFileSync(packFile, "utf8"));
const outDir = `public/logo-quiz/${UNIVERSE}/logos`;
for (const f of fs.readdirSync(outDir)) if (f.startsWith("rune-") || f.startsWith("sort-")) fs.rmSync(path.join(outDir, f));

async function icon(src, id, size = ICON_SIZE) {
  await sharp(src)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 90 })
    .toFile(path.join(outDir, `${id}.webp`));
}

// ---- Runes : voies (Très facile), clés de voûte (Facile), runes secondaires (Moyen).
const frRunes = read("latest/data/fr_FR/runesReforged.json");
const enRunes = read("latest/data/en_US/runesReforged.json");
const enById = new Map();
for (const t of enRunes) {
  enById.set(t.id, t.name);
  for (const s of t.slots) for (const r of s.runes) enById.set(r.id, r.name);
}
const runeLogos = [];
const seen = new Set();
const addRune = async (r, difficulty) => {
  if (seen.has(r.id)) return;
  seen.add(r.id);
  const name = clean(r.name);
  const id = `rune-${slug(r.key)}`;
  // Icônes des voies : 32 px seulement dans Data Dragon, agrandies moins (sinon floues).
  await icon(path.join(root, "img", r.icon), id, difficulty === "Très facile" ? 96 : ICON_SIZE);
  const en = enById.get(r.id) ? clean(enById.get(r.id)) : "";
  runeLogos.push({ id, name, ...(en && en !== name ? { aliases: [en] } : {}), difficulty });
};
for (const tree of frRunes) await addRune(tree, "Très facile");
for (const tree of frRunes) for (const r of tree.slots[0].runes) await addRune(r, "Facile");
for (const tree of frRunes) for (const s of tree.slots.slice(1)) for (const r of s.runes) await addRune(r, "Moyen");

// ---- Sorts d'invocateur : actuels de la Faille / ARAM, puis anciens (Dominion, Twisted Treeline…).
const frSpells = read("latest/data/fr_FR/summoner.json").data;
const enSpells = read("latest/data/en_US/summoner.json").data;
const CURRENT = {
  SummonerFlash: "Très facile",
  SummonerDot: "Très facile",
  SummonerTeleport: "Très facile",
  SummonerSmite: "Très facile",
  SummonerHeal: "Très facile",
  SummonerHaste: "Facile",
  SummonerExhaust: "Facile",
  SummonerBarrier: "Facile",
  SummonerBoost: "Moyen",
  SummonerSnowball: "Moyen",
  SummonerMana: "Moyen",
};
/** Sorts retirés : image encore dans Data Dragon, nom FR repris de leur copie « _Jade » (ou écrit à la main). */
const RETIRED = {
  SummonerClairvoyance: { fr: "Clairvoyance", en: "Clairvoyance" },
  SummonerFortify: { fr: "Fortification", en: "Fortify" },
  SummonerRally: { fr: "Ralliement", en: "Rally" },
  SummonerRevive: { fr: "Réanimation", en: "Revive" },
  SummonerPromoteSR: { fr: "Promotion", en: "Promote" },
  SummonerBattleCry: { fr: "Concentration", en: "Surge" },
  SummonerOdinGarrison: { fr: "Garnison", en: "Garrison" },
};
const spellLogos = [];
for (const [key, difficulty] of Object.entries(CURRENT)) {
  const s = frSpells[key];
  if (!s) throw new Error(`sort introuvable : ${key}`);
  const id = `sort-${slug(key.replace(/^Summoner/, ""))}`;
  await icon(path.join(root, "latest/img/spell", s.image.full), id);
  const en = clean(enSpells[key]?.name ?? "");
  const name = clean(s.name);
  // ARAM : « Boule de neige » = « Mark / Dash » en anglais.
  spellLogos.push({ id, name, ...(en && en !== name ? { aliases: [en] } : {}), difficulty });
}
for (const [key, { fr, en }] of Object.entries(RETIRED)) {
  const src = path.join(root, "latest/img/spell", `${key}.png`);
  if (!fs.existsSync(src)) throw new Error(`image introuvable : ${src}`);
  const id = `sort-${slug(key.replace(/^Summoner/, ""))}`;
  await icon(src, id);
  spellLogos.push({ id, name: fr, ...(en !== fr ? { aliases: [en] } : {}), difficulty: "Difficile" });
}

const sections = pack.sections.filter((s) => s.id !== "runes" && s.id !== "sorts-invocateur");
sections.push({ id: "runes", name: "Runes", logos: runeLogos });
sections.push({ id: "sorts-invocateur", name: "Sorts d'invocateur", logos: spellLogos });
pack.sections = sections;
pack.description = "Régions, champions, objets, anciens objets, équipes esport, runes et sorts d'invocateur";
// Même mise en forme que build-logo-icons.mjs : un logo par ligne.
const lines = ["{"];
for (const [k, v] of Object.entries(pack)) {
  if (k === "sections") continue;
  lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
}
lines.push('  "sections": [');
pack.sections.forEach((s, si) => {
  lines.push("    {");
  lines.push(`      "id": ${JSON.stringify(s.id)},`);
  lines.push(`      "name": ${JSON.stringify(s.name)},`);
  lines.push('      "logos": [');
  s.logos.forEach((l, li) => {
    const fmt = (v) => (Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(", ")}]` : JSON.stringify(v));
    const body = Object.entries(l).map(([k, v]) => `${JSON.stringify(k)}: ${fmt(v)}`).join(", ");
    lines.push(`        { ${body} }${li < s.logos.length - 1 ? "," : ""}`);
  });
  lines.push("      ]");
  lines.push(`    }${si < pack.sections.length - 1 ? "," : ""}`);
});
lines.push("  ]");
lines.push("}");
fs.writeFileSync(packFile, lines.join("\n") + "\n");
console.log(`${runeLogos.length} runes, ${spellLogos.length} sorts d'invocateur`);
