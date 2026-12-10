import fs from "fs";
import path from "path";
import type { SkinLineData } from "@/types/skinlines";

const SKINLINES_DIR = path.join(process.cwd(), "data", "skinlines");

/**
 * Lignées de skins d'un univers (mode « Lignée de skin ») : data/skinlines/<universeId>.json,
 * images = splash arts du mode « Splash art ». Le mode existe dès que ce fichier existe. Server-only.
 */
export function getSkinLineData(universeId: string): SkinLineData | null {
  try {
    const file = path.join(SKINLINES_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as SkinLineData;
    if (!data || !Array.isArray(data.lines) || !Array.isArray(data.skins) || data.skins.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Lignée de skin ». Server-only. */
export function getSkinLineUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(SKINLINES_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
