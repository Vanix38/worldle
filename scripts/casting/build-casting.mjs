/**
 * Mode « Casting » : scripts/casting/<univers>.tsv → data/casting/<univers>.json
 * (+ CSV de relecture avec --csv <dossier> : un fichier <univers>.csv par univers).
 *
 *   node scripts/casting/build-casting.mjs [--csv project-files/casting]
 *
 * Une ligne du TSV = un acteur dans un rôle. La première ligne d'un personnage est son interprète
 * principal (celui du défi du jour) ; les suivantes sont ses autres interprètes (mode infini seulement).
 * Doublages exclus : on ne garde que les acteurs à l'écran (ou sous le costume).
 *
 * Générique et photos : TMDB. Photos dans public/universes/<univers>/casting/<id TMDB>.webp
 * (scripts/casting/download-photos.py).
 */
import fs from "fs";
import path from "path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const SOURCE = "Génériques et photos : TMDB (themoviedb.org)";

const csvIdx = process.argv.indexOf("--csv");
const csvDir = csvIdx >= 0 ? path.resolve(process.argv[csvIdx + 1]) : null;

for (const file of fs.readdirSync(path.join(root, "scripts/casting")).filter((f) => f.endsWith(".tsv"))) {
  const id = path.basename(file, ".tsv");
  const universe = JSON.parse(fs.readFileSync(path.join(root, `data/${id}.json`), "utf-8"));
  const characters = new Map(universe.characters.map((c) => [c.id, c]));
  const rows = fs
    .readFileSync(path.join(root, "scripts/casting", file), "utf-8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .map((l) => {
      const [character, actor, photo, , work, label] = l.split("\t");
      return { character, actor, photo, work, label };
    });

  const seen = new Set();
  const entries = rows.map((r) => {
    const c = characters.get(r.character);
    if (!c) throw new Error(`${id} : personnage inconnu ${r.character}`);
    if (!fs.existsSync(path.join(root, `public/universes/${id}/casting/${r.photo}.webp`))) {
      throw new Error(`${id} : photo absente pour ${r.actor} (${r.photo})`);
    }
    const main = !seen.has(r.character);
    seen.add(r.character);
    // Même acteur, plusieurs personnages : toutes les réponses sont bonnes.
    const accept = [...new Set(rows.filter((o) => o.photo === r.photo).map((o) => o.character))].filter((x) => x !== r.character);
    return {
      id: main ? r.character : `${r.character}~${r.photo}`,
      character: r.character,
      actor: r.actor,
      photo: r.photo,
      // Interprète principal : 1ʳᵉ apparition du personnage (plus précise que le nom d'une série).
      work: main ? c.firstAppearance : r.work,
      ...(accept.length ? { accept } : {}),
      ...(r.label ? { firstAppearance: r.label } : {}),
    };
  });

  fs.mkdirSync(path.join(root, "data/casting"), { recursive: true });
  fs.writeFileSync(path.join(root, `data/casting/${id}.json`), JSON.stringify({ source: SOURCE, entries }, null, 2) + "\n");
  console.log(`${id} : ${entries.length} photos, ${seen.size} personnages`);

  if (csvDir) {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["personnage", "acteur", "difficulté", "indice œuvre", "autres réponses acceptées"].map(q).join(";")];
    for (const e of entries) {
      const c = characters.get(e.character);
      lines.push([c.name, e.actor, c.difficulty, e.work, (e.accept ?? []).map((x) => characters.get(x).name).join(" | ")].map(q).join(";"));
    }
    fs.mkdirSync(csvDir, { recursive: true });
    fs.writeFileSync(path.join(csvDir, `${id}.csv`), "\uFEFF" + lines.join("\n") + "\n");
  }
}
