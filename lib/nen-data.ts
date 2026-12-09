import fs from "fs";
import path from "path";
import { getUniverseData } from "@/lib/universes-data";
import type { NenConfig, NenModeData, NenTarget } from "@/types/nen";

const NEN_DIR = path.join(process.cwd(), "data", "nen");

function readConfig(universeId: string): NenConfig | null {
  try {
    const file = path.join(NEN_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as NenConfig;
    if (!data || typeof data.field !== "string" || !Array.isArray(data.types)) return null;
    return data;
  } catch {
    return null;
  }
}

function toList(value: unknown): string[] {
  const list = Array.isArray(value) ? value : value == null ? [] : [value];
  return list.filter((v): v is string => typeof v === "string" && v.trim() !== "").map((v) => v.trim());
}

/**
 * Mode « Type de Nen » : data/nen/<universeId>.json donne le champ du type et l'ordre des
 * 6 types. Seuls les persos dont le type est connu (pas « Aucun » ni « Inconnu ») sont à
 * deviner. Server-only.
 */
export function getNenData(universeId: string): NenModeData | null {
  const config = readConfig(universeId);
  const universe = getUniverseData(universeId);
  if (!config || !universe) return null;
  const known = new Set(config.types);
  const targets: Record<string, NenTarget> = {};
  for (const c of universe.characters) {
    const types = toList(c[config.field]);
    if (types.length === 0 || !types.every((t) => known.has(t))) continue;
    const abilities = config.abilitiesField
      ? toList(c[config.abilitiesField]).filter((a) => !/^(aucune?|inconnue?)$/i.test(a))
      : [];
    targets[c.id] = { types, abilities };
  }
  if (Object.keys(targets).length === 0) return null;
  return { types: config.types, rounds: config.rounds ?? 5, targets };
}

/** Ids des univers qui ont un mode « Type de Nen ». Server-only. */
export function getNenUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(NEN_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
