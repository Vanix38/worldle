/** Une technique d'un perso (mode « Technique ») : une courte vidéo en boucle (ex-GIF). Client-safe. */
export interface Technique {
  /** Nom VF de la technique (Jutsu, Souffle, Alter, sort...). */
  name: string;
  /** Vidéo mp4 dans /universes/<univers>/techniques/ (nom haché : ne donne pas le perso). */
  file: string;
}

export interface TechniqueData {
  source?: string;
  /** Techniques par id de perso. */
  characters: Record<string, Technique[]>;
}

export function techniqueVideoSrc(universeId: string, file: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/techniques/${file}`.replace(/^\/+/, "/");
}
