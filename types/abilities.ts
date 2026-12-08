/** Une compétence d'un perso (mode « Compétence »). Client-safe. */
export interface Ability {
  /** P (passif), Q, W, E, R. Icône : /universes/<univers>/abilities/<persoId>-<key>.webp */
  key: string;
  /** Nom FR de la compétence. */
  name: string;
}

export interface AbilityData {
  source?: string;
  /** Compétences par id de perso. */
  characters: Record<string, Ability[]>;
}

export function abilityImageSrc(universeId: string, characterId: string, key: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/abilities/${characterId}-${key}.webp`.replace(/^\/+/, "/");
}

/** Libellé de la touche : « Passif », « Q »... */
export function abilitySlotLabel(key: string): string {
  return key === "P" ? "Passif" : key;
}
