/** Indice proposé dans le mode « Contre-la-montre » (une colonne texte de l'univers). Client-safe. */
export interface ChronoClueField {
  key: string;
  label: string;
  prompt: string;
  /** Durée d'une partie, en secondes. */
  seconds: number;
}
