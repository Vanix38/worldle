import fs from "fs";
import path from "path";
import type { FusionData } from "@/types/fusions";

const DIR = path.join(process.cwd(), "data", "fusion");

/**
 * Fusions d'un univers (mode « Fusion ») : data/fusion/<universeId>.json,
 * images dans public/universes/<universeId>/fusions/<fusionId>.webp.
 * Le mode existe pour un univers dès que ce fichier a au moins une fusion. Server-only.
 */
export function getFusionData(universeId: string): FusionData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as FusionData;
    if (!data?.fusions || Object.keys(data.fusions).length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Fusion ». Server-only. */
export function getFusionUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getFusionData(id) !== null);
  } catch {
    return [];
  }
}
