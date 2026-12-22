/** data/contretype/<universeId>.json : table des types et attaques du mode « Contre-type ». Client-safe. */
export interface ContreTypeData {
  source?: string;
  /** Champs des persos qui portent leurs types (« Aucun » ignoré). */
  typeFields: string[];
  /** Champ des talents (séparés par « / »), pour `abilityTypes`. */
  abilityField?: string;
  /** chart[type de l'attaque][type du Pokémon] = 0, 0.5, 1 ou 2. */
  chart: Record<string, Record<string, number>>;
  /** Attaques proposées, par type. */
  moves: Record<string, string[]>;
  /** Talent -> types d'attaque jamais proposés contre lui (ex. Lévitation : Sol). */
  abilityTypes?: Record<string, string[]>;
}

export interface ContreTypeOption {
  move: string;
  type: string;
  /** Multiplicateur de dégâts : 0, 0.25, 0.5, 1, 2 ou 4. */
  factor: number;
}

export interface ContreTypeRound {
  characterId: string;
  types: string[];
  /** 4 attaques de types différents, dont une seule a le plus grand multiplicateur. */
  options: ContreTypeOption[];
  bestIndex: number;
}
