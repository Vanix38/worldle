/** Une compétence du mode « Kit caviardé » : `text` contient des {{X}} à la place des noms masqués. Client-safe. */
export interface KitAbility {
  /** P (passif), Q, W, E, R. */
  key: string;
  name: string;
  text: string;
}

/** data/kits/<universeId>.json : kit de chaque perso (passif puis A/Z/E/R). */
export interface KitData {
  source?: string;
  characters: Record<string, KitAbility[]>;
}
