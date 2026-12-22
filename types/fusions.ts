/** Une fusion du mode « Fusion » : la tête d'un Pokémon sur le corps d'un autre. Client-safe. */
export interface Fusion {
  /** Id (univers) du Pokémon qui donne la tête. */
  head: string;
  /** Id (univers) du Pokémon qui donne le corps. */
  body: string;
  /** Artistes du sprite, à créditer sous l'image. */
  artists: string[];
}

/** data/fusion/<universeId>.json, par id de fusion (= nom du fichier image). */
export interface FusionData {
  source?: string;
  fusions: Record<string, Fusion>;
}

export function fusionImageSrc(universeId: string, fusionId: string): string {
  return `/universes/${universeId}/fusions/${fusionId}.webp`;
}
