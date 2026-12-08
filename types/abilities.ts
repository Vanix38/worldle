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

/** Touches dans l'ordre du jeu ; données en QWER, affichées en AZERTY (client FR). */
export const ABILITY_KEYS = ["P", "Q", "W", "E", "R"] as const;
const SLOT_LABELS: Record<string, string> = { P: "Passif", Q: "A", W: "Z", E: "E", R: "R" };

/** Libellé de la touche : « Passif », « A », « Z », « E », « R ». */
export function abilitySlotLabel(key: string): string {
  return SLOT_LABELS[key] ?? key;
}
