import fs from "fs";
import path from "path";
import type { ProData } from "@/types/pros";

const PROS_DIR = path.join(process.cwd(), "data", "pros");

/**
 * Joueurs pros d'un univers (mode « Joueurs pros », toujours libre, jamais en défi du jour) :
 * data/pros/<universeId>.json. Le mode existe dès que ce fichier existe. Server-only.
 */
export function getProData(universeId: string): ProData | null {
  try {
    const file = path.join(PROS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ProData;
    if (!data || !Array.isArray(data.players) || data.players.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Joueurs pros ». Server-only. */
export function getProUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(PROS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
