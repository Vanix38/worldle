import fs from "fs";
import path from "path";
import type { CastingData } from "@/types/casting";

const DIR = path.join(process.cwd(), "data", "casting");

/**
 * Acteurs d'un univers (mode « Casting ») : data/casting/<universeId>.json,
 * photos dans public/universes/<universeId>/casting/<photo>.webp.
 * Le mode existe pour un univers dès que ce fichier a au moins un acteur. Server-only.
 */
export function getCastingData(universeId: string): CastingData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as CastingData;
    return data?.entries?.length ? data : null;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Casting ». Server-only. */
export function getCastingUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getCastingData(id) !== null);
  } catch {
    return [];
  }
}
