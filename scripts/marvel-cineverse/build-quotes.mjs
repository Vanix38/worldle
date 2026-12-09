// Construit data/quotes/marvel-cineverse.json depuis scripts/marvel-cineverse/quotes-vf.tsv
// (répliques VF relevées à la main, une source par ligne) et vérifie que chaque
// id existe et qu'aucune réplique ne contient le nom ou un alias du personnage.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const tsv = fs.readFileSync(path.join(root, "scripts/marvel-cineverse/quotes-vf.tsv"), "utf-8");
const universe = JSON.parse(fs.readFileSync(path.join(root, "data/marvel-cineverse.json"), "utf-8"));
const byId = new Map(universe.characters.map((c) => [c.id, c]));

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const quotes = {};
const errors = [];
for (const line of tsv.split("\n").slice(1)) {
  if (!line.trim()) continue;
  const [id, , , quote] = line.split("\t");
  const c = byId.get(id);
  if (!c) { errors.push(`id inconnu: ${id}`); continue; }
  const names = [c.name.replace(/\s*\(.*\)$/, ""), ...(c.aliases ?? [])];
  const words = new Set(names.flatMap((n) => norm(n).split(/[^a-z0-9]+/)).filter((w) => w.length >= 4));
  const qWords = new Set(norm(quote).split(/[^a-z0-9]+/));
  const leak = [...words].filter((w) => qWords.has(w));
  if (leak.length) errors.push(`${id}: la réplique contient « ${leak.join(", ")} » : ${quote}`);
  (quotes[id] ??= []).push(quote.trim());
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

const out = {
  universeId: "marvel-cineverse",
  source:
    "Répliques VF des films : citation-celebre.com, scifi-universe.com (citations), 10h26.com (ex-Topito) — une source par réplique dans scripts/marvel-cineverse/quotes-vf.tsv",
  quotes,
};
fs.writeFileSync(path.join(root, "data/quotes/marvel-cineverse.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`${Object.keys(quotes).length} personnages, ${Object.values(quotes).flat().length} répliques`);
