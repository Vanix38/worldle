/** Un perso d'une autre œuvre qui a inspiré un perso de l'univers (mode « Inspiration »). Client-safe. */
export interface InspirationEntry {
  /** Perso de l'univers à deviner. Image : /universes/<univers>/inspirations/<characterId>.webp */
  characterId: string;
  /** Perso source affiché (ex. « Superman »). */
  source: string;
  /** Œuvre / éditeur du perso source (ex. « DC Comics »). */
  franchise: string;
  /** Ce que dit le wiki de l'univers (montré avec la réponse). */
  note?: string;
}

export interface InspirationData {
  source?: string;
  entries: InspirationEntry[];
}

/** Indices sur le perso à deviner, révélés au fil des erreurs. */
export interface InspirationClue {
  label: string;
  value: string;
}

export function inspirationImageSrc(universeId: string, characterId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/inspirations/${characterId}.webp`.replace(/^\/+/, "/");
}
