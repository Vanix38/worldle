/** Arène d'un boss (mode « Arène »). Client-safe. */
export interface BossArena {
  /** Id du personnage (boss) combattu dans cette arène. Image : /universes/<univers>/arenas/<characterId>.webp */
  characterId: string;
  /** Nom VF du lieu, affiché avec la réponse. */
  place: string;
  /**
   * Image prise dans un autre univers (univers mélangés comme From Software) :
   * chemin sous /universes/, ex. « dark-souls/arenas/gwyn.webp ».
   */
  image?: string;
}

export interface ArenaData {
  source?: string;
  arenas: BossArena[];
}

export function arenaImageSrc(universeId: string, characterId: string, image?: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const rel = image ?? `${universeId}/arenas/${characterId}.webp`;
  return `${basePath}/universes/${rel}`.replace(/^\/+/, "/");
}
