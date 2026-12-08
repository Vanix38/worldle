import fs from "fs";
import path from "path";
import type { ArenaData } from "@/types/arenas";

const ARENAS_DIR = path.join(process.cwd(), "data", "arenas");

/**
 * Arènes de boss d'un univers (mode « Arène ») : data/arenas/<universeId>.json,
 * images dans public/universes/<universeId>/arenas/<characterId>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getArenaData(universeId: string): ArenaData | null {
  try {
    const file = path.join(ARENAS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ArenaData;
    if (!data || !Array.isArray(data.arenas) || data.arenas.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Arène ». Server-only. */
export function getArenaUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(ARENAS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
