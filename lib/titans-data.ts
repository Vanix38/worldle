import fs from "fs";
import path from "path";
import type { TitanData } from "@/types/titans";

const TITANS_DIR = path.join(process.cwd(), "data", "titans");

/**
 * Formes de Titan des persos d'un univers (mode « Titan ») : data/titans/<universeId>.json,
 * images dans public/universes/<universeId>/titans/<persoId>-<num>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getTitanData(universeId: string): TitanData | null {
  try {
    const file = path.join(TITANS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as TitanData;
    if (!data || typeof data.characters !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Titan ». Server-only. */
export function getTitanUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(TITANS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
