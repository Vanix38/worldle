import fs from "fs";
import path from "path";
import type { RevealData, RevealKind } from "@/types/reveal";

/**
 * Indices d'un mode à indices successifs : data/<kind>/<universeId>.json. Le mode existe pour un
 * univers dès que ce fichier a au moins un personnage. Server-only.
 */
export function getRevealData(kind: RevealKind, universeId: string): RevealData | null {
  try {
    const file = path.join(process.cwd(), "data", kind, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as RevealData;
    if (!data || !data.entries || typeof data.entries !== "object" || Object.keys(data.entries).length === 0) return null;
    // Le site est servi sous un préfixe (/worldle sur GitHub Pages) : les images en ont besoin.
    const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
    if (base) {
      for (const clues of Object.values(data.entries)) {
        for (const clue of clues) if (clue.image) clue.image = `${base}${clue.image}`;
      }
    }
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont ce mode. Server-only. */
export function getRevealUniverseIds(kind: RevealKind): string[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), "data", kind))
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getRevealData(kind, id) !== null);
  } catch {
    return [];
  }
}
