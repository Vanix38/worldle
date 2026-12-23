import fs from "fs";
import path from "path";
import type { BoonData } from "@/types/faveurs";

const DIR = path.join(process.cwd(), "data", "faveurs");

/**
 * Bienfaits d'un univers (mode « Faveur ») : data/faveurs/<universeId>.json,
 * icônes dans public/universes/<universeId>/faveurs/<id>.webp.
 * Le mode existe pour un univers dès que ce fichier a au moins un bienfait. Server-only.
 */
export function getBoonData(universeId: string): BoonData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as BoonData;
    if (!Array.isArray(data?.boons) || data.boons.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Faveur ». Server-only. */
export function getBoonUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getBoonData(id) !== null);
  } catch {
    return [];
  }
}
