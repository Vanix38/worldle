import fs from "fs";
import path from "path";
import type { LoreClue, LoreData } from "@/types/lore";
import { getUniverseData } from "@/lib/universes-data";

const DIR = path.join(process.cwd(), "data", "lore");

/**
 * Relations de lore des persos d'un univers (mode « Lore ») : data/lore/<universeId>.json
 * (`{ "entries": { "<persoId>": ["indice vague", ..., "indice précis"] } }`).
 * Le mode existe pour un univers dès que ce fichier a au moins un perso. Server-only.
 */
export function getLoreData(universeId: string): LoreData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as LoreData;
    if (!data || !data.entries || typeof data.entries !== "object" || Object.keys(data.entries).length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Lore ». Server-only. */
export function getLoreUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getLoreData(id) !== null);
  } catch {
    return [];
  }
}

/** Colonnes ajoutées en derniers indices, une fois les relations épuisées. */
const EXTRA_FIELDS: { key: string; label: string }[] = [
  { key: "faction", label: "Faction" },
  { key: "title", label: "Titre" },
];

/** Indices complets par perso : relations écrites à la main, puis Faction et Titre. Server-only. */
export function getLoreClues(universeId: string, data: LoreData): Record<string, LoreClue[]> {
  const universe = getUniverseData(universeId);
  const byId = new Map((universe?.characters ?? []).map((c) => [c.id, c]));
  const result: Record<string, LoreClue[]> = {};
  for (const [id, relations] of Object.entries(data.entries)) {
    const c = byId.get(id);
    if (!c || !Array.isArray(relations) || relations.length === 0) continue;
    const clues: LoreClue[] = relations
      .filter((r): r is string => typeof r === "string" && r.trim() !== "")
      .map((value) => ({ label: "Relation", value: value.trim() }));
    for (const { key, label } of EXTRA_FIELDS) {
      const raw = c[key];
      const value = Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === "string").join(", ")
        : typeof raw === "string"
          ? raw
          : "";
      if (value.trim()) clues.push({ label, value: value.trim() });
    }
    result[id] = clues;
  }
  return result;
}
