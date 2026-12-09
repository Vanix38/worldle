import fs from "fs";
import path from "path";

const LAUGHS_DIR = path.join(process.cwd(), "data", "laughs");

/**
 * Rires écrits des persos d'un univers (mode « Rire ») : data/laughs/<universeId>.json
 * (`{ "laughs": { "<characterId>": "Zehahaha" } }`). Le mode existe dès que ce fichier
 * a au moins un rire. Server-only.
 */
export function getUniverseLaughs(universeId: string): Record<string, string> {
  try {
    const file = path.join(LAUGHS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return {};
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as { laughs?: unknown };
    if (!data.laughs || typeof data.laughs !== "object") return {};
    const result: Record<string, string> = {};
    for (const [id, laugh] of Object.entries(data.laughs as Record<string, unknown>)) {
      if (typeof laugh === "string" && laugh.trim()) result[id] = laugh.trim();
    }
    return result;
  } catch {
    return {};
  }
}

/** Ids des univers qui ont un mode « Rire ». Server-only. */
export function getLaughUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(LAUGHS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => Object.keys(getUniverseLaughs(id)).length > 0);
  } catch {
    return [];
  }
}
