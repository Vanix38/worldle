import fs from "fs";
import path from "path";
import type { PosterData } from "@/types/posters";

const POSTERS_DIR = path.join(process.cwd(), "data", "posters");

/**
 * Films et séries d'un univers (mode « Affiche ») : data/posters/<universeId>.json,
 * images dans public/universes/<universeId>/posters/<id>.webp (+ <id>-titre.webp).
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getPosterData(universeId: string): PosterData | null {
  try {
    const file = path.join(POSTERS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as PosterData;
    if (!data || !Array.isArray(data.posters) || data.posters.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Affiche ». Server-only. */
export function getPosterUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(POSTERS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
