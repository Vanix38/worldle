import fs from "fs";
import path from "path";
import type { ThumbnailData } from "@/types/thumbnails";

const THUMBNAILS_DIR = path.join(process.cwd(), "data", "thumbnails");

/**
 * Miniatures d'un univers (mode « Miniature ») : data/thumbnails/<universeId>.json.
 * Le mode existe pour un univers dès que ce fichier existe. Server-only.
 */
export function getThumbnailData(universeId: string): ThumbnailData | null {
  try {
    const file = path.join(THUMBNAILS_DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as ThumbnailData;
    return data?.entries && Object.keys(data.entries).length > 0 ? data : null;
  } catch {
    return null;
  }
}

/** Ids des univers qui ont un mode « Miniature ». Server-only. */
export function getThumbnailUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(THUMBNAILS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
