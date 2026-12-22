/** Un indice d'un mode à indices successifs. */
export interface RevealClue {
  /** Petit titre à gauche (« Film 1 », « 1998–2001 », « Niv. 63 »). */
  label?: string;
  text: string;
  /** Précision sous le texte (« prêt », description d'une technique). */
  note?: string;
  /** Image de l'indice (Pokémon d'une équipe). */
  image?: string;
}

/** data/<kind>/<universeId>.json (modes « Crescendo », « Parcours », « Équipe », « Journal du boss »). Client-safe. */
export interface RevealData {
  source?: string;
  /** Question affichée au-dessus des indices. */
  question: string;
  /** Rappel de la règle (« Un indice plus connu à chaque erreur »). */
  progress?: string;
  /**
   * N'affiche que les indices révélés, puis une ligne « Encore n indices ». Pour les listes longues, ou quand
   * les titres des indices à venir en diraient trop (années d'un parcours).
   */
  compact?: boolean;
  /** Autres réponses acceptées : cible → ids qui ont exactement les mêmes indices. */
  accept?: Record<string, string[]>;
  /** Indices par personnage, dans l'ordre où ils sont révélés. */
  entries: Record<string, RevealClue[]>;
}

/** Modes joués avec RevealGuessBoard. Le nom du mode est aussi celui du dossier dans data/ et de la route. */
export type RevealKind = "crescendo" | "parcours" | "equipe" | "journal";
