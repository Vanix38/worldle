import fs from "fs";
import path from "path";
import type { ItemData } from "@/types/items";

const ITEMS_DIR = path.join(process.cwd(), "data", "items");
/** Mode « Armes » : même format, data/weapons/<universeId>.json, icônes public/universes/<id>/weapons/. */
const WEAPONS_DIR = path.join(process.cwd(), "data", "weapons");

function dirFor(kind: "objet" | "arme"): string {
  return kind === "arme" ? WEAPONS_DIR : ITEMS_DIR;
}

/**
 * Objets d'un univers (mode « Objets ») : data/items/<universeId>.json,
 * icônes dans public/universes/<universeId>/items/<objetId>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getItemData(universeId: string, kind: "objet" | "arme" = "objet"): ItemData | null {
  try {
    const file = path.join(dirFor(kind), `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ItemData;
    if (!data || !Array.isArray(data.items) || data.items.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Objets » (ou « Armes »). Server-only. */
export function getItemUniverseIds(kind: "objet" | "arme" = "objet"): string[] {
  try {
    return fs
      .readdirSync(dirFor(kind))
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
