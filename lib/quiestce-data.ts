import fs from "fs";
import path from "path";
import { getCharacterImageIds, getUniverseData, getUniverses } from "@/lib/universes-data";
import { QUIESTCE_MIN_GRID, quiEstCeFields } from "@/lib/quiestce";

function isDisabled(universeId: string): boolean {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data", `${universeId}.json`), "utf-8")) as Record<string, unknown>;
    return raw.quiEstCeMode === false;
  } catch {
    return true;
  }
}

/** Persos avec image (seuls montrés dans la grille), ou null si le mode n'est pas disponible. Server-only. */
export function getQuiEstCeImageIds(universeId: string): string[] | null {
  if (isDisabled(universeId)) return null;
  const data = getUniverseData(universeId);
  if (!data || quiEstCeFields(data.fieldMapping).length < 2) return null;
  const images = new Set(getCharacterImageIds(universeId));
  const ids = data.characters.filter((c) => images.has(c.id)).map((c) => c.id);
  return ids.length >= QUIESTCE_MIN_GRID ? ids : null;
}

/**
 * Univers où le mode « Qui est-ce ? » est disponible : tous ceux qui ont des images de persos
 * (désactivable avec `"quiEstCeMode": false` dans le JSON). Server-only.
 */
let cache: string[] | null = null;
export function getQuiEstCeUniverseIds(): string[] {
  if (!cache) cache = getUniverses().map((u) => u.id).filter((id) => getQuiEstCeImageIds(id) !== null);
  return cache;
}
