import type { Character } from "@/types/game";

/**
 * Monstres d'un univers (mode « Nevrons ») : data/nevrons/<universeId>.json.
 * Même format qu'un personnage du jeu de base (nom, alias, zone, faiblesse, 1ʳᵉ apparition,
 * difficulté…) : ils ont été retirés du jeu de base (Vanix, 12-09) mais gardent leurs champs
 * pour les filtres de progression / difficulté et les indices. Client-safe.
 */
export interface NevronData {
  source?: string;
  nevrons: Character[];
}

/** Image d'un monstre : /universes/<univers>/nevrons/<id>.webp */
export function nevronImageSrc(universeId: string, nevronId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/nevrons/${nevronId}.webp`.replace(/^\/+/, "/");
}
