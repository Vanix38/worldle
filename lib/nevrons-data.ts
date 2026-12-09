import fs from "fs";
import path from "path";
import type { NevronData } from "@/types/nevrons";

const NEVRONS_DIR = path.join(process.cwd(), "data", "nevrons");

/**
 * Monstres d'un univers (mode « Nevrons ») : data/nevrons/<universeId>.json,
 * images dans public/universes/<universeId>/nevrons/<id>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getNevronData(universeId: string): NevronData | null {
  try {
    const file = path.join(NEVRONS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as NevronData;
    if (!data || !Array.isArray(data.nevrons) || data.nevrons.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Nevrons ». Server-only. */
export function getNevronUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(NEVRONS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
