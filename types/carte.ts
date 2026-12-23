/** Mode « Sur la carte » : data/carte/<universeId>.json. */
export interface CarteConfig {
  /** Champ des persos qui contient le pays (nom français, comme dans data/carte/monde.json). */
  field: string;
  /** Portraits par partie (5 par défaut). */
  rounds?: number;
  /** Question affichée à côté du portrait. */
  prompt?: string;
  /** Lieux absents de la carte actuelle (URSS…) → codes des pays acceptés. */
  places?: Record<string, string[]>;
}

/** Bonne réponse d'un perso. */
export interface CarteTarget {
  /** Nom du pays affiché avec la réponse. */
  place: string;
  /** Codes des pays de la carte où un clic est juste. */
  codes: string[];
}

export interface CarteModeData {
  rounds: number;
  prompt: string;
  /** Id du perso → réponse. */
  targets: Record<string, CarteTarget>;
}

/** Pays de data/carte/monde.json (écrit par scripts/carte/build-world.mjs). */
export interface WorldCountryData {
  id: string;
  name: string;
  /** Micro-État : point [longitude, latitude] en centièmes de degré. */
  dot?: number[];
  /** Anneaux : x, y puis différences successives, en centièmes de degré. */
  rings: number[][];
}

/** [longitude, latitude] en degrés. */
export type LonLat = [number, number];
