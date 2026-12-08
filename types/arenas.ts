/** Arène d'un boss (mode « Arène »). Client-safe. */
export interface BossArena {
  /** Id du personnage (boss) combattu dans cette arène. Image : /universes/<univers>/arenas/<characterId>.webp */
  characterId: string;
  /** Nom VF du lieu, affiché avec la réponse. */
  place: string;
}

export interface ArenaData {
  source?: string;
  arenas: BossArena[];
}

export function arenaImageSrc(universeId: string, characterId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/arenas/${characterId}.webp`.replace(/^\/+/, "/");
}
