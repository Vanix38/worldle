/** Une compétence d'un perso (mode « Compétence »). Client-safe. */
export interface Ability {
  /**
   * Touche de la compétence. LoL : P (passif), Q, W, E, R.
   * Autres univers : une des clés de `AbilityData.keys`.
   */
  key: string;
  /** Nom de la compétence. */
  name: string;
  /**
   * Identifiant unique de la compétence chez ce perso, quand plusieurs compétences partagent
   * une touche (ex. Marvel Rivals). Icône : <persoId>-<id>.webp ; sinon <persoId>-<key>.webp.
   */
  id?: string;
}

/** Touche proposée dans la manche bonus. */
export interface AbilityKeyOption {
  key: string;
  label: string;
}

export interface AbilityData {
  source?: string;
  /** Touches de la manche bonus (défaut : Passif/A/Z/E/R de LoL). Liste vide : pas de manche bonus. */
  keys?: AbilityKeyOption[];
  /** Nom des persos dans la consigne (défaut « champion »). */
  noun?: string;
  /** Icônes = petits glyphes sur fond transparent (Marvel Rivals) : affichées plus petites, avec une marge. */
  glyph?: boolean;
  /** Compétences par id de perso. */
  characters: Record<string, Ability[]>;
}

/** Identifiant d'une compétence chez son perso (id, sinon touche). */
export function abilityId(ability: Ability): string {
  return ability.id ?? ability.key;
}

export function abilityImageSrc(universeId: string, characterId: string, id: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/abilities/${characterId}-${id}.webp`.replace(/^\/+/, "/");
}

/** Touches de LoL dans l'ordre du jeu ; données en QWER, affichées en AZERTY (client FR). */
export const LOL_ABILITY_KEYS: AbilityKeyOption[] = [
  { key: "P", label: "Passif" },
  { key: "Q", label: "A" },
  { key: "W", label: "Z" },
  { key: "E", label: "E" },
  { key: "R", label: "R" },
];

/** Libellé d'une touche : celui de la liste fournie, sinon la touche elle-même. */
export function abilitySlotLabel(key: string, keys: AbilityKeyOption[] = LOL_ABILITY_KEYS): string {
  return keys.find((k) => k.key === key)?.label ?? key;
}
