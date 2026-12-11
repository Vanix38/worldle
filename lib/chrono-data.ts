import fs from "fs";
import path from "path";
import type { ChronoClueField } from "@/lib/chrono-fields";

const DIR = path.join(process.cwd(), "data", "chrono");

interface ChronoFile {
  seconds?: number;
  fields?: { key: string; label: string; prompt?: string }[];
}

/**
 * Indices du mode « Contre-la-montre » d'un univers : data/chrono/<universeId>.json
 * (`{ "seconds": 60, "fields": [{ "key": "title", "label": "Titre", "prompt": "…" }] }`).
 * Le mode existe dès que ce fichier a au moins une colonne. Server-only.
 */
export function getChronoClueFields(universeId: string): ChronoClueField[] {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return [];
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ChronoFile;
    const seconds = data.seconds && data.seconds > 0 ? data.seconds : 60;
    return (data.fields ?? [])
      .filter((f) => f?.key && f?.label)
      .map((f) => ({ key: f.key, label: f.label, prompt: f.prompt ?? `Qui est-ce ? (${f.label})`, seconds }));
  } catch {
    return [];
  }
}

/** Ids des univers qui ont un mode « Contre-la-montre ». Server-only. */
export function getChronoUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"))
      .filter((id) => getChronoClueFields(id).length > 0);
  } catch {
    return [];
  }
}
