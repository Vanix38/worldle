import fs from "fs";
import path from "path";
import type { IconicWeaponData } from "@/types/iconic-weapons";

const DIR = path.join(process.cwd(), "data", "iconic-weapons");

/**
 * Armes iconiques d'un univers (mode « Arme iconique ») : data/iconic-weapons/<universeId>.json.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getIconicWeaponData(universeId: string): IconicWeaponData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as IconicWeaponData;
    if (!data || !Array.isArray(data.weapons) || data.weapons.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Arme iconique ». Server-only. */
export function getIconicWeaponUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
