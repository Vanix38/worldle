/** Un bienfait offert par un ou deux dieux (mode « Faveur », Hades). Client-safe. */
export interface Boon {
  /** Icône : /universes/<univers>/faveurs/<id>.webp */
  id: string;
  /** Ids des dieux qui l'offrent (deux pour un bienfait Duo : l'un ou l'autre est accepté). */
  gods: string[];
  /** Jeu : « Hades » ou « Hades II ». */
  game: string;
  /** Attaque, Glyphe, Infusion, Légendaire, Duo... ; absent pour un bienfait classique. */
  type?: string;
  /** Nom FR quand il est connu, sinon nom anglais. */
  name: string;
  /** Nom anglais, si `name` est en français. */
  en?: string;
  /** Première zone où on peut le recevoir : mêmes réglages « Qu'as-tu déjà vu ? » que les persos. */
  firstAppearance: string;
  /** Difficulté du dieu le moins connu parmi ceux qui l'offrent. */
  difficulty: string;
}

export interface BoonData {
  source?: string;
  boons: Boon[];
}

export function boonImageSrc(universeId: string, boonId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/faveurs/${boonId}.webp`.replace(/^\/+/, "/");
}
