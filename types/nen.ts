/** Mode « Type de Nen » (Hunter × Hunter). Client-safe. */

/** data/nen/<universeId>.json */
export interface NenConfig {
  /** Champ du type de Nen dans les persos (« type »). */
  field: string;
  /** Champ des capacités Nen (indice après 2 erreurs). */
  abilitiesField?: string;
  /** Les 6 types, dans l'ordre du schéma (sens horaire en partant du haut). */
  types: string[];
  /** Persos par partie. */
  rounds?: number;
}

export interface NenTarget {
  /** Type(s) accepté(s) (Kurapika : Matérialisation ou Spécialisation). */
  types: string[];
  /** Capacités Nen connues (vide si inconnues). */
  abilities: string[];
}

export interface NenModeData {
  types: string[];
  rounds: number;
  /** Persos au type de Nen connu, par id. */
  targets: Record<string, NenTarget>;
}
