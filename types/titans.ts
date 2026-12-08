/** Une image de Titan d'un perso (mode « Titan »). Client-safe. */
export interface TitanForm {
  /** Image : /universes/<univers>/titans/<persoId>-<num>.webp */
  num: number;
  /** Nom du Titan (question bonus), ex. « Titan Assaillant », « Titan pur ». */
  titan: string;
  /**
   * Épisode (valeur de l'ordre de progression de l'univers) à partir duquel l'image est jouable :
   * celui où l'on voit ce Titan et où l'on sait qui il est. Absent = toujours jouable.
   */
  episode?: string;
}

export interface TitanData {
  source?: string;
  /** Formes de Titan par id de perso. */
  characters: Record<string, TitanForm[]>;
}

export function titanImageSrc(universeId: string, characterId: string, num: number): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/titans/${characterId}-${num}.webp`.replace(/^\/+/, "/");
}
