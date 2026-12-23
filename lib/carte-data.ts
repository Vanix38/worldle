import fs from "fs";
import path from "path";
import { getUniverseData } from "@/lib/universes-data";
import type { CarteConfig, CarteModeData, CarteTarget, WorldCountryData } from "@/types/carte";

const DIR = path.join(process.cwd(), "data", "carte");
/** Fond de carte commun, rangé à côté des univers. */
const WORLD_FILE = "monde.json";

let codesByName: Map<string, string> | null = null;
function getCodesByName(): Map<string, string> {
  if (!codesByName) {
    const world = JSON.parse(fs.readFileSync(path.join(DIR, WORLD_FILE), "utf-8")) as { countries: WorldCountryData[] };
    codesByName = new Map(world.countries.map((c) => [c.name, c.id]));
  }
  return codesByName;
}

/**
 * Mode « Sur la carte » d'un univers : data/carte/<universeId>.json (voir CarteConfig).
 * Les persos dont le pays n'est pas sur la carte sont ignorés. Server-only.
 */
export function getCarteData(universeId: string): CarteModeData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (`${universeId}.json` === WORLD_FILE || !fs.existsSync(file)) return null;
    const config = JSON.parse(fs.readFileSync(file, "utf-8")) as CarteConfig;
    const names = getCodesByName();
    const targets: Record<string, CarteTarget> = {};
    for (const c of getUniverseData(universeId)?.characters ?? []) {
      const place = c[config.field];
      if (typeof place !== "string") continue;
      const code = names.get(place);
      const codes = config.places?.[place] ?? (code ? [code] : []);
      if (codes.length > 0) targets[c.id] = { place, codes };
    }
    if (Object.keys(targets).length === 0) return null;
    return { rounds: config.rounds ?? 5, prompt: config.prompt ?? "Où est son pays ?", targets };
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Sur la carte ». Server-only. */
export function getCarteUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json") && f !== WORLD_FILE)
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getCarteData(id) !== null);
  } catch {
    return [];
  }
}
