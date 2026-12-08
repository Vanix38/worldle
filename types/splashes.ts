/** Une apparence (skin) d'un perso (mode « Splash art »). Client-safe. */
export interface Skin {
  /** Numéro Data Dragon. Image : /universes/<univers>/splashes/<persoId>-<num>.webp */
  num: number;
  /** Nom FR de l'apparence (« Apparence de base » pour la 0). */
  name: string;
}

export interface SplashData {
  source?: string;
  /** Apparences par id de perso. */
  characters: Record<string, Skin[]>;
}

export function splashImageSrc(universeId: string, characterId: string, num: number): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/splashes/${characterId}-${num}.webp`.replace(/^\/+/, "/");
}
