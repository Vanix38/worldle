import fs from "fs";
import path from "path";
import type { ImplantData } from "@/types/implants";

const IMPLANTS_DIR = path.join(process.cwd(), "data", "implants");

/**
 * Photos d'implants d'un univers (mode « Implant ») : data/implants/<universeId>.json.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getImplantData(universeId: string): ImplantData | null {
  try {
    const file = path.join(IMPLANTS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ImplantData;
    if (!data || typeof data.characters !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Implant ». Server-only. */
export function getImplantUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(IMPLANTS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
