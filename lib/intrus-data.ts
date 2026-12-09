import fs from "fs";
import path from "path";
import { getCharacterImageIds, getUniverseData, getUniverses } from "@/lib/universes-data";
import { buildIntrusIndex, generateIntrusRound } from "@/lib/intrus";

export interface IntrusConfig {
  /** Colonnes forcées pour le point commun (JSON `"intrusFields": [...]`), sinon automatique. */
  fields?: string[];
  /** Persos avec image (seuls tirés). */
  imageIds: string[];
}

function readOptions(universeId: string): { disabled: boolean; fields?: string[] } {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", `${universeId}.json`), "utf-8")) as Record<string, unknown>;
    const fields = Array.isArray(raw.intrusFields) && raw.intrusFields.every((f) => typeof f === "string") ? (raw.intrusFields as string[]) : undefined;
    return { disabled: raw.intrusMode === false, fields };
  } catch {
    return { disabled: true };
  }
}

/** Réglages du mode pour un univers, ou null s'il n'est pas disponible. Server-only. */
export function getIntrusConfig(universeId: string): IntrusConfig | null {
  const options = readOptions(universeId);
  if (options.disabled) return null;
  const data = getUniverseData(universeId);
  if (!data) return null;
  const imageIds = getCharacterImageIds(universeId);
  if (imageIds.length < 4) return null;
  const index = buildIntrusIndex(data.characters, data.fieldMapping, { fields: options.fields, imageIds });
  if (!generateIntrusRound(index, data.characters)) return null;
  return { fields: options.fields, imageIds };
}

/**
 * Univers où le mode « Qui est l'intrus ? » est disponible : tous ceux qui ont des images
 * de persos et assez de colonnes pour tirer une manche (désactivable avec
 * `"intrusMode": false` dans le JSON). Server-only.
 */
let cache: string[] | null = null;
export function getIntrusUniverseIds(): string[] {
  if (!cache) cache = getUniverses().map((u) => u.id).filter((id) => getIntrusConfig(id) !== null);
  return cache;
}
