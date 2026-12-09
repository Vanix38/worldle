/** Un talent (perk) d'un perso (mode « Perk », Dead by Daylight). Client-safe. */
export interface Perk {
  /** Slug du nom EN. Icône : /universes/<univers>/perks/<id>.webp */
  id: string;
  /** Nom FR du talent. */
  name: string;
  /** Nom EN (recherche / référence). */
  en?: string;
  /** Icône exclue (visage du perso ou texte) : pas d'icône, sert seulement de choix dans le bonus. */
  hidden?: boolean;
}

export interface PerkData {
  source?: string;
  /** Talents par id de perso (ses 3 talents uniques ; ceux dont l'icône montre son visage sont « hidden »). */
  characters: Record<string, Perk[]>;
}

export function perkImageSrc(universeId: string, perkId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/perks/${perkId}.webp`.replace(/^\/+/, "/");
}
