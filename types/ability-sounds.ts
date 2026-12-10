/** Son d'une compétence (mode « Son de compétence »). Client-safe. */
export interface AbilitySound {
  /** Touche : P (passif), Q, W, E, R. */
  key: string;
  /** URL du mp3. */
  src: string;
  /** Nom de la compétence (data/abilities), affiché avec la réponse. */
  name?: string;
}
