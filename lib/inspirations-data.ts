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

/** Indices par défaut, dans l'ordre (un toutes les 2 erreurs) ; `clueFields` du JSON les remplace. */
const DEFAULT_CLUE_FIELDS: { key: string; label: string }[] = [
  { key: "species", label: "Espèce" },
  { key: "occupation", label: "Occupation" },
  { key: "hint1", label: "Pouvoirs" },
];

/** Remplace les mots du nom du perso par « … » (ex. « Le Magnifique Fitzgerald »). */
function maskName(value: string, name: string): string {
  return name
    .split(/[\s.]+/)
    .filter((word) => word.length > 3)
    .reduce((text, word) => text.split(word).join("…"), value);
}

/** Indices des persos à deviner, par id. Server-only. */
export function getInspirationClues(universeId: string, inspirations: InspirationData): Record<string, InspirationClue[]> {
  const data = getUniverseData(universeId);
  const wanted = new Set(inspirations.entries.map((e) => e.characterId));
  const fields = inspirations.clueFields ?? DEFAULT_CLUE_FIELDS;
  const result: Record<string, InspirationClue[]> = {};
  for (const c of data?.characters ?? []) {
    if (!wanted.has(c.id)) continue;
    result[c.id] = fields.map(({ key, label }) => {
      const raw = c[key];
      const value = Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === "string").join(", ")
        : typeof raw === "string" || typeof raw === "number"
          ? String(raw)
          : "";
      return { label, value: (inspirations.hideSource ? maskName(value, c.name) : value) || "—" };
    });
  }
  return result;
}
