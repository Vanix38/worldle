import fs from "fs";
import path from "path";
import type { InspirationClue, InspirationData } from "@/types/inspirations";
import { getUniverseData } from "@/lib/universes-data";

const DIR = path.join(process.cwd(), "data", "inspirations");

/**
 * Persos d'autres œuvres qui ont inspiré ceux d'un univers (mode « Inspiration ») :
 * data/inspirations/<universeId>.json, images public/universes/<universeId>/inspirations/<persoId>.webp.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getInspirationData(universeId: string): InspirationData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as InspirationData;
    if (!data || !Array.isArray(data.entries) || data.entries.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Inspiration ». Server-only. */
export function getInspirationUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}

/** Champs du perso à deviner donnés en indice, dans l'ordre (un toutes les 2 erreurs). */
const CLUE_FIELDS: { key: string; label: string }[] = [
  { key: "species", label: "Espèce" },
  { key: "occupation", label: "Occupation" },
  { key: "hint1", label: "Pouvoirs" },
];

/** Indices (Espèce, Occupation, Pouvoirs) des persos à deviner. Server-only. */
export function getInspirationClues(universeId: string, ids: string[]): Record<string, InspirationClue[]> {
  const data = getUniverseData(universeId);
  const wanted = new Set(ids);
  const result: Record<string, InspirationClue[]> = {};
  for (const c of data?.characters ?? []) {
    if (!wanted.has(c.id)) continue;
    result[c.id] = CLUE_FIELDS.map(({ key, label }) => {
      const raw = c[key];
      const value = Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === "string").join(", ")
        : typeof raw === "string" || typeof raw === "number"
          ? String(raw)
          : "";
      return { label, value: value || "—" };
    });
  }
  return result;
}
