/** Miniature d'une vidéo YouTube (mode « Miniature »). */
export interface VideoThumbnail {
  /** Id YouTube de la vidéo, aussi nom du fichier image. */
  video: string;
  year: number;
  /** Vues arrondies, ex. « 71 M ». */
  views: string;
  title: string;
  /** Titre pour l'indice, nom du créateur remplacé par « … » (absent si le titre ne le contient pas). */
  hint?: string;
}

/**
 * Miniatures d'un univers (mode « Miniature ») : data/thumbnails/<universeId>.json,
 * généré par scripts/miniatures/build.py. Client-safe.
 */
export interface ThumbnailData {
  source?: string;
  /** Univers dont on réutilise les images (public/universes/<imageUniverse>/thumbnails/), par défaut l'univers lui-même. */
  imageUniverse?: string;
  /** Chaîne tenue à plusieurs : autres créateurs acceptés comme bonne réponse. */
  accept?: Record<string, string[]>;
  /** Id du créateur → ses miniatures. */
  entries: Record<string, VideoThumbnail[]>;
}

/** Miniature 16:9 : /universes/<univers>/thumbnails/<id vidéo>.webp */
export function thumbnailImageSrc(universeId: string, videoId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/thumbnails/${videoId}.webp`.replace(/^\/+/, "/");
}
