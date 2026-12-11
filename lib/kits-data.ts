import fs from "fs";
import path from "path";
import type { KitData } from "@/types/kits";

const DIR = path.join(process.cwd(), "data", "kits");

/**
 * Kits des persos d'un univers (mode « Kit caviardé ») : data/kits/<universeId>.json.
 * Le mode existe pour un univers dès que ce fichier a au moins un perso. Server-only.
 */
export function getKitData(universeId: string): KitData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as KitData;
    if (!data?.characters || Object.keys(data.characters).length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Kit caviardé ». Server-only. */
export function getKitUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getKitData(id) !== null);
  } catch {
    return [];
  }
}
