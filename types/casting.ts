/** Un acteur dans un rôle (mode « Casting »). Client-safe. */
export interface CastingEntry {
  /** Id du personnage pour son interprète principal, `<personnage>~<photo>` pour les autres. */
  id: string;
  /** Id du personnage à trouver. */
  character: string;
  actor: string;
  /** Nom du fichier de la photo (id TMDB de l'acteur). */
  photo: string;
  /** Indice : film ou épisode où le voir. */
  work: string;
  /** Autres personnages joués par le même acteur dans l'univers : aussi de bonnes réponses. */
  accept?: string[];
  /** Libellé « Qu'as-tu déjà vu ? » à partir duquel cet interprète est proposé (défaut : celui du personnage). */
  firstAppearance?: string;
}

/** data/casting/<universeId>.json */
export interface CastingData {
  source?: string;
  entries: CastingEntry[];
}

/** Photo de l'acteur : /universes/<univers>/casting/<photo>.webp */
export function castingImageSrc(universeId: string, photo: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/casting/${photo}.webp`.replace(/^\/+/, "/");
}
