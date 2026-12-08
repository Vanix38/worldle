/**
 * Mode « Citation » LoL, étape 1 : extrait les répliques VF des sections « Dialogue » du wiki FR
 * (leagueoflegends.fandom.com/fr). Le wiki est bloqué depuis le cloud : les pages sont
 * téléchargées sur le PC avec project-files/lol-citations/telecharger-repliques-lol*.html.
 *
 * Usage : node scripts/lol/quotes/extract-wiki-dialogues.mjs <dump1.json> [dump2.json…]
 *   (dumps du 08/12/2026 : project-files/lol-citations/wiki-dump-1.json et -2.json)
 * Sortie : scripts/lol/quotes/wiki-dialogues.json  ({ "<id>": [{ page, cat, text }] })
 * Seul le premier onglet (voix de base, pas les skins) est gardé.
 */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const pages = {};
for (const f of process.argv.slice(2)) Object.assign(pages, JSON.parse(fs.readFileSync(f, "utf8")).pages);
const champs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/league-of-legends.json"), "utf8")).characters;

const clean = (t) =>
  t
    .replace(/'''?/g, "")
    .replace(/\{\{(?:ip|ic|is|io|icc|isc|Icône_personnage)\|([^|}]*)(?:\|[^}]*)?\}\}/g, "$1")
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();

const out = {};
for (const c of champs) {
  for (const title of [c.name, `${c.name}/League of Legends`, `${c.name}/Historique`, `${c.name}/Multimédia`]) {
    const v = pages[title];
    if (!v) continue;
    const i = v.search(/==\s*Dialogue\s*==/);
    if (i < 0) continue;
    let body = v.slice(i);
    const end = body.slice(3).search(/\n==[^=]/);
    if (end > 0) body = body.slice(0, end + 3);
    const tab = body.indexOf("|-|");
    if (tab > 0) body = body.slice(0, tab);
    let cat = "";
    const lines = [];
    for (const l of body.split("\n")) {
      if (l.startsWith(";")) {
        cat = clean(l.slice(1));
        continue;
      }
      const m = l.match(/\{\{sm2?\|[^|]*\|(.*)\}\}\s*$/);
      if (!m) continue;
      const q = m[1].match(/«\s*(.+?)\s*»/);
      if (!q) continue; // didascalies (« Darius rit. »)
      lines.push({ page: title, cat, text: clean(q[1]) });
    }
    if (lines.length) {
      out[c.id] = lines;
      break;
    }
  }
}
fs.writeFileSync(path.join(ROOT, "scripts/lol/quotes/wiki-dialogues.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`${Object.keys(out).length} champions, ${Object.values(out).flat().length} répliques`);
