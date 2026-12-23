import fs from "fs";
import path from "path";
import type { FieldOrder } from "@/types/game";
import type { StillAnswer, StillsData } from "@/types/stills";
import { getUniverseData } from "@/lib/universes-data";

const DIR = path.join(process.cwd(), "data", "arret");

/** Contenu de data/arret/<universeId>.json (généré par scripts/arret/build-arret.py). */
interface StillsFile {
  /** Titre français de chaque épisode (libellé → titre). */
  titles?: Record<string, string>;
  stills: { id: string; label: string }[];
}

/** « Épisode 12 », « Saison 1, ép. 3 », « 1992 S2E4 · … » → numéro ; un film n'en a pas. */
function episodeNumber(label: string): number | undefined {
  const match = /(?:[ée]pisode |ép\. |S\d+E)(\d+)/i.exec(label);
  return match ? Number(match[1]) : undefined;
}

function flattenAnswers(order: FieldOrder | undefined, parents: string[] = []): StillAnswer[] {
  if (!order) return [];
  if (Array.isArray(order)) {
    return order.map((label) => ({ label, group: parents.join(" · "), number: episodeNumber(label) }));
  }
  return Object.entries(order).flatMap(([group, value]) => flattenAnswers(value, [...parents, group]));
}

/**
 * Mode « Arrêt sur image » d'un univers. Les réponses suivent `fieldMapping.firstAppearance.order`
 * (seuls les épisodes et films qui ont une image sont proposés). Le mode existe dès que le
 * fichier existe. Server-only.
 */
export function getStillsData(universeId: string): StillsData | null {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as StillsFile;
    const withStill = new Set(data.stills.map((s) => s.label));
    const answers = flattenAnswers(getUniverseData(universeId)?.fieldMapping?.firstAppearance?.order)
      .filter((a) => withStill.has(a.label))
      .map((a) => ({ ...a, title: data.titles?.[a.label] }));
    const known = new Set(answers.map((a) => a.label));
    const stills = data.stills
      .filter((s) => known.has(s.label))
      .map((s) => ({ id: s.id, firstAppearance: s.label }));
    return stills.length > 0 ? { answers, stills } : null;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Arrêt sur image ». Server-only. */
export function getStillsUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
