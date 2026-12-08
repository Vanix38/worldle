/**
 * Mode « Musique » de Dead by Daylight : extraits des musiques de rayon de terreur.
 *
 * Source : fichiers TerrorRadius_<Killer>.ogg du wiki deadbydaylight.wiki.gg (page « Terror Radius »),
 * récupérés depuis le navigateur du PC (le wiki bloque le cloud) dans une archive tar
 * « <id du perso>.ogg ». La Chasseuse et le Cauchemar : leur berceuse (Huntress/Nightmare_Lullaby_1).
 * Exclus : Piégeur, Spectre, Cannibale, Cochon, Épidémie (musiques génériques « Theme 01-06 »
 * partagées, impossibles à deviner) et La Troupe (pas encore de fichier sur le wiki).
 *
 * Usage : node scripts/dbd/build-dbd-music.mjs <dossier des .ogg>
 * Extrait 20 s à partir du tiers du morceau (couches « proche » du rayon de terreur ; depuis le
 * début si < 60 s et pour la berceuse de la Chasseuse), volume normalisé (-16 LUFS), mp3 96 kb/s
 * dans public/universes/dead-by-daylight/music/<id>.mp3, puis écrit data/music/dead-by-daylight.json.
 * Nécessite ffmpeg.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const UNIVERSE = "dead-by-daylight";
const SRC = process.argv[2];
if (!SRC) {
  console.error("Usage : node scripts/dbd/build-dbd-music.mjs <dossier des .ogg>");
  process.exit(1);
}
const OUT_DIR = path.join("public", "universes", UNIVERSE, "music");
fs.mkdirSync(OUT_DIR, { recursive: true });
const FROM_START = new Set(["la-chasseuse"]);
const CLIP = 20;

const universe = JSON.parse(fs.readFileSync(path.join("data", `${UNIVERSE}.json`), "utf-8"));
const ids = new Set(universe.characters.map((c) => c.id));
const tracks = {};
for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith(".ogg")).sort()) {
  const id = file.replace(/\.ogg$/, "");
  if (!ids.has(id)) {
    console.warn(`Personnage inconnu : ${id}`);
    continue;
  }
  const input = path.join(SRC, file);
  const duration = Number(
    execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", input]).toString()
  );
  const start = duration < 60 || FROM_START.has(id) ? 0 : Math.round((duration / 3) * 10) / 10;
  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-ss", String(start), "-t", String(CLIP), "-i", input,
    "-af", `loudnorm=I=-16:TP=-1.5,afade=t=out:st=${CLIP - 1}:d=1`,
    "-ar", "44100", "-ac", "2", "-b:a", "96k", path.join(OUT_DIR, `${id}.mp3`),
  ]);
  tracks[id] = `${id}.mp3`;
}
fs.mkdirSync(path.join("data", "music"), { recursive: true });
fs.writeFileSync(path.join("data", "music", `${UNIVERSE}.json`), JSON.stringify({ tracks }, null, 2) + "\n");
console.log(`${Object.keys(tracks).length} musiques`);
