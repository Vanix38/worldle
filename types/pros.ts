/**
 * Joueurs professionnels d'un univers (mode « Joueurs pros ») : data/pros/<universeId>.json,
 * photos dans public/universes/<universeId>/pros/<id>.webp. Client-safe.
 */
export interface ProPlayer {
  id: string;
  /** Pseudo. */
  name: string;
  /** Vrai nom, autres graphies du pseudo (acceptés dans la recherche). */
  aliases?: string[];
  /** Poste : Top, Jungle, Mid, ADC, Support. */
  role: string;
  /** Équipe emblématique (celle où il a marqué l'histoire, pas forcément l'actuelle). */
  team: string;
  /** Ligue principale (LCK, LPL, LEC, LCS...). */
  league: string;
  nationality: string;
  /** 1 = star connue de tous, 2 = joueur connu des suiveurs. */
  tier: number;
}

export interface ProData {
  source?: string;
  players: ProPlayer[];
}

/** Photo d'un joueur : /universes/<univers>/pros/<id>.webp */
export function proImageSrc(universeId: string, playerId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/pros/${playerId}.webp`.replace(/^\/+/, "/");
}
