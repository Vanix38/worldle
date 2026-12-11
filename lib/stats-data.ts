import fs from "fs";
import path from "path";
import type { StatsData } from "@/types/stats";

const DIR = path.join(process.cwd(), "data", "stats");

/**
 * Statistiques des persos (mode « Plus ou moins ») : data/stats/<universeId>.json.
 * Le mode existe dès que ce fichier a au moins une stat et deux persos. Server-only.
 */
export function getStatsData(universeId: string): StatsData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as StatsData;
    if (!data?.stats?.length || !data.characters || Object.keys(data.characters).length < 2) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Plus ou moins ». Server-only. */
export function getStatsUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getStatsData(id) !== null);
  } catch {
    return [];
  }
}
