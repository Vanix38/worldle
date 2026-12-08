/**
 * Mode « Implant » (fiche de charcudoc) : deviner un perso d'après la liste de ses implants,
 * un indice de plus à chaque erreur. Config : data/implants/<universeId>.json. Client-safe.
 */
export interface ImplantConfig {
  description?: string;
  /** Champ du perso qui liste ses implants (valeurs séparées par « , »). */
  field: string;
  /** Valeurs qui ne comptent pas comme implant (« Aucun »...). */
  exclude?: string[];
  /**
   * Un perso avec un seul implant n'est gardé que si cet implant seul est porté par au plus
   * ce nombre de persos (sinon sa fiche ne dit presque rien : « Cyberdeck » seul...).
   */
  maxSharedSingle?: number;
  /** Champs révélés un par un à chaque erreur, dans l'ordre. */
  hints: string[];
}

export interface ImplantHint {
  key: string;
  label: string;
}

/** Données du mode passées à la page (calculées côté serveur). */
export interface ImplantModeData {
  /** Implants de chaque perso qui en a (pour comparer les propositions). */
  implants: Record<string, string[]>;
  /** Persos qui peuvent être à deviner (fiche assez parlante). */
  targetIds: string[];
  hints: ImplantHint[];
}

export function splitImplants(value: unknown, exclude: string[] = []): string[] {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  return raw
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v && !exclude.includes(v));
}
