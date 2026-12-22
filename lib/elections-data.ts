import fs from "fs";
import path from "path";
import type { ElectionData } from "@/types/elections";

const DIR = path.join(process.cwd(), "data", "elections");

/**
 * Présidentielles d'un univers (mode « Soirée électorale ») : data/elections/<universeId>.json.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getElectionData(universeId: string): ElectionData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ElectionData;
    if (!data || !Array.isArray(data.elections) || data.elections.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Soirée électorale ». Server-only. */
export function getElectionUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
