import fs from "fs";
import path from "path";
import type { AbilitySound } from "@/types/ability-sounds";

const DIR = path.join(process.cwd(), "data", "ability-sounds");


/**
 * Sons des compétences d'un univers : data/ability-sounds/<universeId>.json
 * ({ characters: { <id>: [{ key, file }] } }), mp3 dans public/universes/<id>/ability-sounds/.
 * Le mode existe dès que ce fichier existe. Server-only.
 */
export function getAbilitySounds(universeId: string): Record<string, AbilitySound[]> {
  try {
    const file = path.join(DIR, `${universeId}.json`);
    if (!fs.existsSync(file)) return {};
    const data = JSON.parse(fs.readFileSync(file, "utf-8")) as {
      characters?: Record<string, { key: string; file: string }[]>;
    };
    let names: Record<string, { key: string; name: string }[]> = {};
    const abilitiesFile = path.join(process.cwd(), "data", "abilities", `${universeId}.json`);
    if (fs.existsSync(abilitiesFile)) {
      names = (JSON.parse(fs.readFileSync(abilitiesFile, "utf-8")) as { characters?: typeof names }).characters ?? {};
    }
    const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const result: Record<string, AbilitySound[]> = {};
    for (const [id, list] of Object.entries(data.characters ?? {})) {
      const sounds = list
        .filter((s) => fs.existsSync(path.join(process.cwd(), "public", "universes", universeId, "ability-sounds", s.file)))
        .map((s) => {
          const name = names[id]?.find((a) => a.key === s.key)?.name;
          return { key: s.key, src: `${base}/universes/${universeId}/ability-sounds/${s.file}`, ...(name ? { name } : {}) };
        });
      if (sounds.length > 0) result[id] = sounds;
    }
    return result;
  } catch {
    return {};
  }
}

/** Ids des univers qui ont un mode « Son de compétence ». Server-only. */
export function getAbilitySoundUniverseIds(): string[] {
  try {
    return fs
      .readdirSync(DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => path.basename(f, ".json"));
  } catch {
    return [];
  }
}
