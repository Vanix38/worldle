/**
 * Mode « Soirée électorale » : scripts/politiques/presidentielles.tsv -> data/elections/politiques-francais.json.
 * Le pourcentage est calculé sur les suffrages exprimés ; la somme des voix doit retomber exactement dessus.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const { characters } = JSON.parse(fs.readFileSync(path.join(root, "data/politiques-francais.json"), "utf-8"));

const byName = new Map();
for (const c of characters) for (const n of [...(c.aliases ?? []), c.name]) byName.set(n.toLowerCase(), c);

const elections = [];
const errors = [];
const missing = new Set();
for (const line of fs.readFileSync(path.join(here, "presidentielles.tsv"), "utf-8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const cols = line.split("\t");
  if (cols.length === 2) {
    elections.push({ year: Number(cols[0]), expressed: Number(cols[1]), candidates: [] });
    continue;
  }
  const [name, party, votes] = cols;
  const character = byName.get(name.toLowerCase());
  if (!character) missing.add(name);
  elections.at(-1).candidates.push({
    ...(character ? { characterId: character.id } : {}),
    name: character?.name ?? name,
    party,
    votes: Number(votes),
  });
}

for (const e of elections) {
  const total = e.candidates.reduce((sum, c) => sum + c.votes, 0);
  if (total !== e.expressed) errors.push(`${e.year} : ${total} voix au total, ${e.expressed} exprimés (écart ${total - e.expressed})`);
  if (e.candidates.some((c, i) => i > 0 && c.votes > e.candidates[i - 1].votes)) errors.push(`${e.year} : ordre des candidats`);
  for (const c of e.candidates) c.percent = Math.round((c.votes / e.expressed) * 10000) / 100;
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const out = path.join(root, "data/elections/politiques-francais.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify({ elections }, null, 1)}\n`);
const ids = new Set(elections.flatMap((e) => e.candidates.map((c) => c.characterId).filter(Boolean)));
console.log(`${elections.length} élections, ${ids.size} candidats à deviner, hors univers : ${[...missing].join(", ") || "aucun"}`);
