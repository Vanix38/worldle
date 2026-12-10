// Mode « Joueurs pros » (League of Legends) : scripts/lol/pros/pros.tsv -> data/pros/league-of-legends.json
// Source des données et photos : Leaguepedia (lol.fandom.com), tables Cargo Players + PlayerImages.
// Photos : public/universes/league-of-legends/pros/<id>.webp (voir scripts/lol/pros/build-pro-images.py).
// Usage : node scripts/lol/build-pros.mjs
import fs from "fs";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const src = path.join(root, "scripts/lol/pros/pros.tsv");
const out = path.join(root, "data/pros/league-of-legends.json");

const ROLES = { Top: "Top", Jungle: "Jungle", Mid: "Mid", ADC: "ADC", Support: "Support" };

const players = fs
  .readFileSync(src, "utf-8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((line) => {
    const [id, name, realName, role, team, league, nationality, tier, page] = line.split("\t");
    if (!ROLES[role]) throw new Error(`Poste inconnu pour ${id} : ${role}`);
    return {
      id,
      name,
      aliases: [realName, page !== name ? page.replace(/ \(.*\)$/, "") : null].filter(
        (a, i, all) => a && a !== name && all.indexOf(a) === i
      ),
      role,
      team,
      league,
      nationality,
      tier: Number(tier),
    };
  });

const ids = new Set();
for (const p of players) {
  if (ids.has(p.id)) throw new Error(`id en double : ${p.id}`);
  ids.add(p.id);
}
players.sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(
  out,
  JSON.stringify({ source: "Leaguepedia (lol.fandom.com) : tables Players et PlayerImages", players }, null, 2) + "\n"
);
console.log(`${players.length} joueurs -> ${path.relative(root, out)}`);
