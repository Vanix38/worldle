import fs from "fs";
import path from "path";
import type { ContreTypeData } from "@/types/contretype";

const DIR = path.join(process.cwd(), "data", "contretype");

/**
 * Table des types et attaques (mode « Contre-type ») : data/contretype/<universeId>.json.
 * Le mode existe dès que ce fichier a une table et des attaques. Server-only.
 */
export function getContreTypeData(universeId: string): ContreTypeData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ContreTypeData;
    if (!data?.typeFields?.length || !data.chart || !data.moves || Object.keys(data.moves).length < 4) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Contre-type ». Server-only. */
export function getContreTypeUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getContreTypeData(id) !== null);
  } catch {
    return [];
  }
}
