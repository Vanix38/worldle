/**
 * Logo Quiz LoL : section « Anciens objets » (objets retirés de la Faille de l'invocateur).
 *
 * Liste : scripts/lol/old-items.json ([{ id, patch, name, en }]) — choisie à la main en comparant
 * les item.json fr_FR de chaque patch (3.6 → 16.24) du miroir GitHub InFinity54/LoL_DDragon
 * (tags v<patch>) avec le dernier patch : objets de la Faille achetables qui n'existent plus.
 * Écartés : simples renommages (Tabi ninja, Hexdrinker…), objets Dominion / Forêt torturée,
 * Marché noir, Siège du Nexus, reliques, variantes (Brèche de cristal, chargement rapide…), et les
 * objets dont l'icône est encore celle d'un objet actuel (Affliction de Liandry, Tempête de Luden,
 * Gantelet cryopyrique). `patch` = dernier patch où l'objet existait (icône de ce patch, l'id
 * pouvant avoir été réutilisé depuis).
 *
 * Usage : node scripts/lol/build-old-items.mjs
 *
 * Écrit :
 *   public/logo-quiz/league-of-legends/logos/ancien-<slug>.webp  (192×192, agrandies depuis 64 px)
 *   data/logo-quiz/league-of-legends.json  (section « anciens-objets », après « objets »)
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const UNIVERSE = "league-of-legends";
const ICON_SIZE = 192;
const MIRROR = "https://raw.githubusercontent.com/InFinity54/LoL_DDragon";

const list = JSON.parse(fs.readFileSync("scripts/lol/old-items.json", "utf8"));
const packFile = `data/logo-quiz/${UNIVERSE}.json`;
const pack = JSON.parse(fs.readFileSync(packFile, "utf8"));
const outDir = `public/logo-quiz/${UNIVERSE}/logos`;
for (const f of fs.readdirSync(outDir)) if (f.startsWith("ancien-")) fs.rmSync(path.join(outDir, f));

const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/gi, "oe")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const logos = [];
for (const it of list) {
  const url = `${MIRROR}/v${it.patch}/latest/img/item/${it.id}.png`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const id = `ancien-${slug(it.name)}`;
  if (logos.some((l) => l.id === id)) throw new Error(`id en double : ${id}`);
  await sharp(Buffer.from(await res.arrayBuffer()))
    .resize(ICON_SIZE, ICON_SIZE, { kernel: "lanczos3" })
    .webp({ quality: 88 })
    .toFile(path.join(outDir, `${id}.webp`));
  logos.push({ id, name: it.name, ...(it.en && it.en !== it.name ? { aliases: [it.en] } : {}) });
}
logos.sort((a, b) => a.name.localeCompare(b.name, "fr"));

const section = { id: "anciens-objets", name: "Anciens objets", logos };
const sections = pack.sections.filter((s) => s.id !== section.id);
const at = sections.findIndex((s) => s.id === "objets");
sections.splice(at < 0 ? sections.length : at + 1, 0, section);
pack.sections = sections;
pack.description = "Régions, champions, objets et anciens objets";

// Même format compact que build-logo-icons.mjs : un logo par ligne.
const fmt = (v) => (Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(", ")}]` : JSON.stringify(v));
const lines = ["{"];
for (const [k, v] of Object.entries(pack)) if (k !== "sections") lines.push(`  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
lines.push('  "sections": [');
pack.sections.forEach((s, si) => {
  lines.push("    {", `      "id": ${JSON.stringify(s.id)},`, `      "name": ${JSON.stringify(s.name)},`, '      "logos": [');
  s.logos.forEach((l, li) => {
    const body = Object.entries(l).map(([k, v]) => `${JSON.stringify(k)}: ${fmt(v)}`).join(", ");
    lines.push(`        { ${body} }${li < s.logos.length - 1 ? "," : ""}`);
  });
  lines.push("      ]", `    }${si < pack.sections.length - 1 ? "," : ""}`);
});
lines.push("  ]", "}");
fs.writeFileSync(packFile, lines.join("\n") + "\n");
console.log(`${logos.length} anciens objets`);
