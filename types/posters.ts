import type { Character } from "@/types/game";

/**
 * Affiches d'un univers (mode « Affiche ») : data/posters/<universeId>.json.
 * Chaque entrée est un film ou une série, au format d'un personnage (nom, alias, difficulté,
 * `firstAppearance` = libellé de « Qu'as-tu déjà vu ? » pour ne proposer que ce qui a été vu)
 * + `year`, `type` (Film / Série), `franchise`, `character` (indice). Client-safe.
 */
export interface PosterData {
  source?: string;
  /** Univers dont on réutilise les images (public/universes/<imageUniverse>/posters/), par défaut l'univers lui-même. */
  imageUniverse?: string;
  posters: Character[];
}

function publicPath(p: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}${p}`.replace(/^\/+/, "/");
}

/** Affiche sans texte (à deviner) : /universes/<univers>/posters/<id>.webp */
export function posterImageSrc(universeId: string, posterId: string): string {
  return publicPath(`/universes/${universeId}/posters/${posterId}.webp`);
}

/** Affiche française avec le titre (montrée avec la réponse) : /universes/<univers>/posters/<id>-titre.webp */
export function posterTitleImageSrc(universeId: string, posterId: string): string {
  return publicPath(`/universes/${universeId}/posters/${posterId}-titre.webp`);
}
