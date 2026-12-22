/** Candidat au premier tour d'une présidentielle. */
export interface ElectionCandidate {
  /** Perso de l'univers ; absent si le candidat n'y est pas (il apparaît dans les résultats, sans jamais être à deviner). */
  characterId?: string;
  name: string;
  /** Parti ou étiquette de l'époque. */
  party: string;
  votes: number;
  /** % des suffrages exprimés. */
  percent: number;
}

export interface Election {
  year: number;
  /** Suffrages exprimés. */
  expressed: number;
  /** Du score le plus haut au plus bas. */
  candidates: ElectionCandidate[];
}

/** data/elections/<universeId>.json */
export interface ElectionData {
  elections: Election[];
}
