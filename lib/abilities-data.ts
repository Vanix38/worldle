import fs from "fs";
import path from "path";
import type { AbilityData } from "@/types/abilities";

const ABILITIES_DIR = path.join(process.cwd(), "data", "abilities");

/**
 * Compétences d'un univers (mode « Compétence ») : data/abilities/<universeId>.json,
 * icônes dans public/universes/<universeId>/abilities/<persoId>-<key>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getAbilityData(universeId: string): AbilityData | null {
  try {
    const file = path.join(ABILITIES_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as AbilityData;
    if (!data || typeof data.characters !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Compétence ». Server-only. */
export function getAbilityUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(ABILITIES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
