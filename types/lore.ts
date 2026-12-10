/** Indice du mode « Lore » (relation ou fait de lore), révélé au fil des erreurs. Client-safe. */
export interface LoreClue {
  /** « Relation » pour les indices écrits à la main, sinon le nom de la colonne (Région, Titre). */
  label: string;
  value: string;
}

/** data/lore/<universeId>.json : indices de relations par perso, du plus vague au plus précis. */
export interface LoreData {
  source?: string;
  entries: Record<string, string[]>;
}
