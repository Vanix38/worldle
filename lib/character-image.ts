/** Extensions tried, in order, for public/universes/<universe>/characters/<id>.<ext>. */
export const CHARACTER_IMAGE_EXTENSIONS = ["webp", "png", "jpg", "jpeg"] as const;

/**
 * Univers dérivés qui réutilisent les images de persos d'un autre univers (mêmes ids de persos),
 * pour ne pas dupliquer les fichiers : public/universes/<source>/characters/.
 */
export const SHARED_CHARACTER_IMAGES: Record<string, string> = {
  "cyberpunk-2077": "cyberpunk",
  "cyberpunk-edgerunners": "cyberpunk",
  "mcu": "marvel-cineverse",
  "ssu": "marvel-cineverse",
  "x-men-fox": "marvel-cineverse",
  "quatre-fantastiques-fox": "marvel-cineverse",
  "spider-man-raimi": "marvel-cineverse",
  "amazing-spider-man": "marvel-cineverse",
  "spider-verse": "marvel-cineverse",
  "marvel-independants": "marvel-cineverse",
};

/**
 * Univers combinés (ex. From Software) : l'id d'un perso est `<univers source>--<id>` et son image
 * est lue dans public/universes/<univers source>/characters/<id>.
 */
export const COMPOSITE_CHARACTER_IMAGES: Record<string, readonly string[]> = {
  "createurs-de-contenu": ["youtubeurs-francais", "streamers-francais", "influenceurs-francais"],
  "from-software": ["demons-souls", "dark-souls", "dark-souls-2", "bloodborne", "dark-souls-3", "sekiro", "elden-ring"],
};

export const COMPOSITE_ID_SEPARATOR = "--";

/** Dossier d'images de persos à utiliser pour cet univers. */
export function characterImageUniverse(universeId: string): string {
  return SHARED_CHARACTER_IMAGES[universeId] ?? universeId;
}

/** Dossier (univers) et nom de fichier de l'image d'un perso. */
export function characterImageLocation(universeId: string, characterId: string): { universe: string; file: string } {
  const sources = COMPOSITE_CHARACTER_IMAGES[universeId];
  if (sources) {
    const i = characterId.indexOf(COMPOSITE_ID_SEPARATOR);
    const source = i === -1 ? "" : characterId.slice(0, i);
    if (sources.includes(source)) return { universe: source, file: characterId.slice(i + COMPOSITE_ID_SEPARATOR.length) };
  }
  return { universe: characterImageUniverse(universeId), file: characterId };
}

export function characterImageSrc(universeId: string, characterId: string, extIndex: number): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const ext = CHARACTER_IMAGE_EXTENSIONS[extIndex];
  const { universe, file } = characterImageLocation(universeId, characterId);
  return `${basePath}/universes/${universe}/characters/${file}.${ext}`.replace(/^\/+/, "/");
}
