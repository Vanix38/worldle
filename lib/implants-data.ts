import fs from "fs";
import path from "path";
import { getUniverseData } from "@/lib/universes-data";
import { splitImplants, type ImplantConfig, type ImplantModeData } from "@/types/implants";

const IMPLANTS_DIR = path.join(process.cwd(), "data", "implants");

function readConfig(universeId: string): ImplantConfig | null {
  try {
    const file = path.join(IMPLANTS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ImplantConfig;
    if (!data || typeof data.field !== "string" || !Array.isArray(data.hints)) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Mode « Implant » d'un univers : data/implants/<universeId>.json donne le champ des implants
 * et les indices. Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getImplantData(universeId: string): ImplantModeData | null {
  const config = readConfig(universeId);
  const universe = getUniverseData(universeId);
  if (!config || !universe) return null;
  const all = universe.characters.map((c) => ({ id: c.id, implants: splitImplants(c[config.field], config.exclude) }));
  // Combien de persos n'ont que cet implant (« Cyberdeck » seul...).
  const singles = new Map<string, number>();
  for (const { implants } of all) {
    if (implants.length === 1) singles.set(implants[0], (singles.get(implants[0]) ?? 0) + 1);
  }
  const maxShared = config.maxSharedSingle ?? Infinity;
  const implants: Record<string, string[]> = {};
  const targetIds: string[] = [];
  for (const c of all) {
    if (c.implants.length === 0) continue;
    implants[c.id] = c.implants;
    if (c.implants.length === 1 && (singles.get(c.implants[0]) ?? 0) > maxShared) continue;
    targetIds.push(c.id);
  }
  const hints = config.hints.map((key) => ({ key, label: universe.fieldMapping?.[key]?.header ?? key }));
  return { implants, targetIds, hints };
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
