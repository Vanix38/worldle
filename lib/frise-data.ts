import fs from "fs";
import path from "path";
import type { FriseConfig, FriseModeData } from "@/types/frise";

const DIR = path.join(process.cwd(), "data", "frise");

/**
 * Mode « Frise » d'un univers : data/frise/<universeId>.json
 * (`{ "fields": [{ "key": "birthYear", "label": "Naissance", "prompt": "…" }] }`).
 * Le mode existe dès que ce fichier a au moins une date. Server-only.
 */
export function getFriseData(universeId: string): FriseModeData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as FriseConfig;
    const fields = (data.fields ?? []).filter((f) => f?.key && f?.label && f?.prompt);
    return fields.length > 0 ? { count: data.count ?? 6, fields } : null;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Frise ». Server-only. */
export function getFriseUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getFriseData(id) !== null);
  } catch {
    return [];
  }
}
