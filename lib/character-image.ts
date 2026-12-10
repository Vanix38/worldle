/** Extensions tried, in order, for public/universes/<universe>/characters/<id>.<ext>. */
export const CHARACTER_IMAGE_EXTENSIONS = ["webp", "png", "jpg", "jpeg"] as const;

/**
 * Univers dérivés qui réutilisent les images de persos d'un autre univers (mêmes ids de persos),
 * pour ne pas dupliquer les fichiers : public/universes/<source>/characters/.
 */
export const SHARED_CHARACTER_IMAGES: Record<string, string> = {
  "cyberpunk-2077": "cyberpunk",
  "cyberpunk-edgerunners": "cyberpunk",
};

/** Dossier d'images de persos à utiliser pour cet univers. */
export function characterImageUniverse(universeId: string): string {
  return SHARED_CHARACTER_IMAGES[universeId] ?? universeId;
}

export function characterImageSrc(universeId: string, characterId: string, extIndex: number): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const ext = CHARACTER_IMAGE_EXTENSIONS[extIndex];
  return `${basePath}/universes/${characterImageUniverse(universeId)}/characters/${characterId}.${ext}`.replace(/^\/+/, "/");
}
