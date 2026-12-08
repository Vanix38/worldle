import fs from "fs";
import path from "path";
import type { ItemData } from "@/types/items";

const ITEMS_DIR = path.join(process.cwd(), "data", "items");

/**
 * Objets d'un univers (mode « Objets ») : data/items/<universeId>.json,
 * icônes dans public/universes/<universeId>/items/<objetId>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getItemData(universeId: string): ItemData | null {
  try {
    const file = path.join(ITEMS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ItemData;
    if (!data || !Array.isArray(data.items) || data.items.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Objets ». Server-only. */
export function getItemUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(ITEMS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
