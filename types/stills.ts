/** Mode « Arrêt sur image » : une image d'un épisode ou d'un film, il faut trouver lequel. */

/** Réponse possible (épisode ou film), dans l'ordre chronologique. */
export interface StillAnswer {
  /** Libellé de `fieldMapping.firstAppearance.order`. */
  label: string;
  /** Saison ou saga (dernier niveau de groupe de `order`, précédé des groupes parents). */
  group: string;
  /** Numéro d'épisode affiché sur le bouton ; absent pour un film (bouton avec le titre). */
  number?: number;
  /** Titre français de l'épisode : montré seulement avec la réponse (les autres titres spoilent). */
  title?: string;
}

export interface Still {
  /** Nom haché du fichier image (ne dit rien de l'épisode). */
  id: string;
  /** Réponse. Même champ que les persos : le filtre « Qu'as-tu déjà vu ? » s'applique tel quel. */
  firstAppearance: string;
}

export interface StillsData {
  answers: StillAnswer[];
  stills: Still[];
}

/** URL publique d'une image (avec basePath GitHub Pages). */
export function stillImageSrc(universeId: string, stillId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/stills/${stillId}.webp`;
}
