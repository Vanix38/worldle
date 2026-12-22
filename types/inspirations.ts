/** Un perso d'une autre œuvre, ou une personne réelle, qui a inspiré un perso de l'univers (mode « Inspiration »). Client-safe. */
export interface InspirationEntry {
  /** Perso de l'univers à deviner. Image : /universes/<univers>/inspirations/<characterId>.webp */
  characterId: string;
  /** Perso ou personne source (ex. « Superman », « Osamu Dazai »). */
  source: string;
  /** Œuvre / éditeur du perso source (ex. « DC Comics ») ou métier de la personne. */
  franchise: string;
  /** Infos sur la source, visibles dès le début (ex. dates et œuvres d'un écrivain). */
  facts?: InspirationClue[];
  /** Précision montrée avec la réponse. */
  note?: string;
}

/** Réglages du mode propres à un univers. */
export interface InspirationSettings {
  /** Question posée au joueur. */
  question?: string;
  /** Vrai si le nom de la source donne la réponse : il reste caché jusqu'à la fin. */
  hideSource?: boolean;
}

export interface InspirationData extends InspirationSettings {
  source?: string;
  /** Champs du perso à deviner donnés en indice, dans l'ordre (défaut : Espèce, Occupation, Pouvoirs). */
  clueFields?: { key: string; label: string }[];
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
