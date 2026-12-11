/** Une statistique comparable du mode « Plus ou moins ». Client-safe. */
export interface StatDef {
  key: string;
  label: string;
  /** Décimales affichées (0 par défaut, 1 si la valeur n'est pas entière). */
  decimals?: number;
}

/** data/stats/<universeId>.json : valeurs numériques de chaque perso. */
export interface StatsData {
  source?: string;
  stats: StatDef[];
  characters: Record<string, Record<string, number>>;
}
