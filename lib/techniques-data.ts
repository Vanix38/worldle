import fs from "fs";
import path from "path";
import type { TechniqueData } from "@/types/techniques";

const TECHNIQUES_DIR = path.join(process.cwd(), "data", "techniques");

/**
 * Techniques d'un univers (mode « Technique ») : data/techniques/<universeId>.json,
 * vidéos dans public/universes/<universeId>/techniques/<hash>.mp4.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getTechniqueData(universeId: string): TechniqueData | null {
  try {
    const file = path.join(TECHNIQUES_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as TechniqueData;
    if (!data || typeof data.characters !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Technique ». Server-only. */
export function getTechniqueUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(TECHNIQUES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
