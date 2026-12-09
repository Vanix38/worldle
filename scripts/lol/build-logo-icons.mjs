/**
 * Logo Quiz LoL : sections « Champions » (icônes carrées) et « Objets » (icônes d'objets).
 *
 * Source : Data Dragon (miroir GitHub InFinity54/LoL_DDragon, voir build-items.mjs) :
 *   git sparse-checkout set --no-cone '/latest/data/fr_FR/champion.json' '/latest/img/champion/*' …
 * Les objets viennent de data/items/league-of-legends.json (mode « Objets », build-items.mjs)
 * (icônes relues dans img/item du clone).
 *
 * Usage : node scripts/lol/build-logo-icons.mjs <chemin du clone>/latest
 *
 * Écrit :
 *   data/logo-quiz/league-of-legends.json  (sections champions + objets ; les autres sections, ex. régions, sont gardées)
 *   public/logo-quiz/league-of-legends/logos/champion-<id>.webp  (192×192, depuis 128 px)
 *   public/logo-quiz/league-of-legends/logos/objet-<id>.webp     (192×192, agrandies depuis 64 px)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UNIVERSE = "league-of-legends";
const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/build-logo-icons.mjs <LoL_DDragon>/latest");
  process.exit(1);
}

/** Taille des icônes : le jeu affiche les images à leur taille réelle (max. ~260 px). */
const ICON_SIZE = 192;

const packFile = `data/logo-quiz/${UNIVERSE}.json`;
const pack = JSON.parse(fs.readFileSync(packFile, "utf8"));
const outDir = `public/logo-quiz/${UNIVERSE}/logos`;
for (const f of fs.readdirSync(outDir)) {
  if (f.startsWith("champion-") || f.startsWith("objet-")) fs.rmSync(path.join(outDir, f));
}

// Champions : nom FR de l'univers (data/league-of-legends.json) -> image Data Dragon.
const champs = JSON.parse(fs.readFileSync(path.join(root, "data/fr_FR/champion.json"), "utf8"));
const imageByName = new Map(Object.values(champs.data).map((c) => [c.name, c.image.full]));
const universe = JSON.parse(fs.readFileSync(`data/${UNIVERSE}.json`, "utf8"));
/** Réponses courtes acceptées en plus du nom complet. */
const CHAMPION_ALIASES = { "Nunu et Willump": ["Nunu"] };
const championLogos = [];
for (const c of universe.characters) {
  const file = imageByName.get(c.name);
  if (!file) {
    console.warn(`champion sans icône Data Dragon : ${c.name}`);
    continue;
  }
  const id = `champion-${c.id}`;
  await sharp(path.join(root, "img/champion", file)).resize(ICON_SIZE, ICON_SIZE, { kernel: "lanczos3" }).webp({ quality: 88 }).toFile(path.join(outDir, `${id}.webp`));
  championLogos.push({ id, name: c.name, ...(CHAMPION_ALIASES[c.name] ? { aliases: CHAMPION_ALIASES[c.name] } : {}) });
}

// Objets : même liste que le mode « Objets ».
const items = JSON.parse(fs.readFileSync(`data/items/${UNIVERSE}.json`, "utf8")).items;
const itemLogos = [];
for (const it of items) {
  const id = `objet-${it.id}`;
  await sharp(path.join(root, "img/item", `${it.id}.png`)).resize(ICON_SIZE, ICON_SIZE, { kernel: "lanczos3" }).webp({ quality: 88 }).toFile(path.join(outDir, `${id}.webp`));
  itemLogos.push({ id, name: it.name, ...(it.aliases?.[0] ? { aliases: [it.aliases[0]] } : {}) });
}

const byName = (a, b) => a.name.localeCompare(b.name, "fr");
const others = pack.sections.filter((s) => !["champions", "objets", "anciens-objets"].includes(s.id));
// Section « Anciens objets » (build-old-items.mjs) gardée telle quelle, après « Objets ».
const oldItems = pack.sections.filter((s) => s.id === "anciens-objets");
pack.description = oldItems.length ? "Régions, champions, objets et anciens objets" : "Régions, champions et objets";
pack.sections = [
  ...others,
  { id: "champions", name: "Champions", logos: championLogos.sort(byName) },
  { id: "objets", name: "Objets", logos: itemLogos.sort(byName) },
  ...oldItems,
];

// Format compact : un logo par ligne, comme le fichier d'origine.
const lines = [];
lines.push("{");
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
console.log(`${championLogos.length} champions, ${itemLogos.length} objets`);
