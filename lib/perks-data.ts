import fs from "fs";
import path from "path";
import type { PerkData } from "@/types/perks";

const PERKS_DIR = path.join(process.cwd(), "data", "perks");

/**
 * Talents d'un univers (mode « Perk ») : data/perks/<universeId>.json,
 * icônes dans public/universes/<universeId>/perks/<perkId>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getPerkData(universeId: string): PerkData | null {
  try {
    const file = path.join(PERKS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as PerkData;
    if (!data || typeof data.characters !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Perk ». Server-only. */
export function getPerkUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(PERKS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
