import fs from "fs";
import path from "path";
import type { SplashData } from "@/types/splashes";

const SPLASHES_DIR = path.join(process.cwd(), "data", "splashes");

/**
 * Splash arts d'un univers (mode « Splash art ») : data/splashes/<universeId>.json,
 * images dans public/universes/<universeId>/splashes/<persoId>-<num>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getSplashData(universeId: string): SplashData | null {
  try {
    const file = path.join(SPLASHES_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as SplashData;
    if (!data || typeof data.characters !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Splash art ». Server-only. */
export function getSplashUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(SPLASHES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
