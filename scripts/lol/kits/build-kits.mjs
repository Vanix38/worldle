/**
 * Mode « Kit caviardé » LoL : descriptions FR des compétences (passif + A/Z/E/R), avec le nom du
 * champion, les noms de ses compétences et quelques noms propres révélateurs masqués ({{X}}).
 *
 * Source : Data Dragon championFull.json fr_FR (miroir GitHub InFinity54/LoL_DDragon) :
 *   git clone --depth 1 --filter=blob:none --no-checkout https://github.com/InFinity54/LoL_DDragon.git dd
 *   cd dd && git sparse-checkout set --no-cone '/latest/data/fr_FR/championFull.json' && git checkout
 *
 * Usage : node scripts/lol/kits/build-kits.mjs <LoL_DDragon>/latest
 * Écrit data/kits/league-of-legends.json ({ source, characters: { <id>: [{ key, name, text }] } })
 */
import fs from "node:fs";
import path from "node:path";

const UNIVERSE = "league-of-legends";
const root = process.argv[2];
if (!root) {
  console.error("Usage : node scripts/lol/kits/build-kits.mjs <LoL_DDragon>/latest");
  process.exit(1);
}
const full = JSON.parse(fs.readFileSync(path.join(root, "data/fr_FR/championFull.json"), "utf8"));
const universe = JSON.parse(fs.readFileSync(`data/${UNIVERSE}.json`, "utf8"));
const idByName = new Map(universe.characters.map((c) => [c.name, c.id]));

/** Noms propres qui trahissent le champion (familiers, armes, alter ego…), masqués en plus. */
const EXTRA = {
  annie: ["Tibbers"],
  aphelios: ["Calibrum", "Severum", "Gravitum", "Infernum", "Crescendum", "Alune", "Lunari"],
  bard: ["Meeps"],
  corki: ["Bertha"],
  ivern: ["Marguerite", "Daisy"],
  jayce: ["Mercury"],
  jinx: ["Poiscaille", "Bang-Bang", "Pyromâcheurs", "Zapper"],
  kayn: ["Rhaast"],
  kindred: ["Agneau", "Loup"],
  kled: ["Skaarl"],
  lulu: ["Pix"],
  quinn: ["Valor"],
  yorick: ["Vierge de la Brume", "Vierge"],
  nidalee: ["Couguar"],
  zyra: [],
  gnar: ["Méga Gnar", "Mini Gnar"],
};
/** Mots du nom à ne pas masquer seuls. */
const STOP = new Set(["et", "dr.", "dr", "maître", "miss", "de", "la", "le"]);

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const clean = (s) =>
  s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

function redact(text, terms) {
  // Plus longs d'abord (« Vierge de la Brume » avant « Vierge »).
  const sorted = [...new Set(terms)].filter((t) => t.length >= 3).sort((a, b) => b.length - a.length);
  let out = text;
  for (const t of sorted) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${esc(t)}(?![\\p{L}\\p{N}])`, "giu");
    out = out.replace(re, "{{X}}");
  }
  return out.replace(/(\{\{X\}\}(?:[ '’-]*\{\{X\}\})+)/g, "{{X}}");
}

const KEYS = ["Q", "W", "E", "R"];
const characters = {};
const problems = [];
for (const champ of Object.values(full.data)) {
  const id = idByName.get(champ.name);
  if (!id) {
    problems.push(`${champ.id} (${champ.name}) absent de data/${UNIVERSE}.json`);
    continue;
  }
  const abilities = [
    { key: "P", name: champ.passive.name.trim(), raw: champ.passive.description },
    ...champ.spells.map((s, i) => ({ key: KEYS[i], name: s.name.trim(), raw: s.description })),
  ];
  const nameWords = champ.name.split(/[\s]+/).filter((w) => !STOP.has(w.toLowerCase()));
  const terms = [champ.name, champ.id, ...nameWords, ...abilities.map((a) => a.name), ...(EXTRA[id] ?? [])];
  // Noms de compétences composés (« Mantra : … ») : la partie avant « : » aussi.
  // Noms doubles (« Onde sonore/Coup résonant ») : chaque moitié aussi.
  for (const a of abilities) {
    for (const part of a.name.split("/").map((x) => x.trim())) {
      terms.push(part);
      const head = part.split(/\s*:\s*/)[0];
      if (head !== part && head.length >= 4) terms.push(head);
    }
  }
  characters[id] = abilities.map((a) => ({ key: a.key, name: a.name, text: redact(clean(a.raw), terms) }));
}
for (const c of universe.characters) if (!characters[c.id]) problems.push(`${c.name} : absent de Data Dragon`);

fs.mkdirSync("data/kits", { recursive: true });
fs.writeFileSync(
  `data/kits/${UNIVERSE}.json`,
  JSON.stringify({ source: `Data Dragon ${full.version} fr_FR (championFull)`, characters }, null, 1) + "\n"
);
console.log(`${Object.keys(characters).length} champions écrits`);
if (problems.length) console.warn(problems.join("\n"));
