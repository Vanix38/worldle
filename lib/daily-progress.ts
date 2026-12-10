/**
 * Défis du jour déjà terminés (gagnés ou abandonnés) aujourd'hui, lus dans le stockage local :
 * sert à la fenêtre de fin de partie (« Défi suivant », « 3/6 défis du jour »).
 * Chaque mode range son défi sous `${storageKey}-daily` (voir hooks/useDailyGame.ts) ; la clé
 * est `worlddle-<kind>` sauf pour le mode Personnages (dle). Client-safe.
 */
import { getParisDateKey } from "@/lib/daily";

/** Clé localStorage du défi du jour d'un mode (garder en phase avec les STORAGE_KEY des plateaux). */
export function dailyStorageKey(kind: string): string {
  return kind === "dle" ? "worlddle-game-v2-daily" : `worlddle-${kind}-daily`;
}

/** Le défi du jour de ce mode et de cet univers est terminé aujourd'hui (heure de Paris). */
export function isDailyDoneToday(kind: string, themeId: string, dateKey: string = getParisDateKey()): boolean {
  if (typeof window === "undefined") return false;
  try {
    const all = JSON.parse(localStorage.getItem(dailyStorageKey(kind)) || "{}") as Record<
      string,
      { date?: string; finishedAt?: number; won?: boolean; gaveUp?: boolean } | undefined
    >;
    const entry = all[themeId];
    if (!entry || entry.date !== dateKey) return false;
    return entry.finishedAt != null || entry.won === true || entry.gaveUp === true;
  } catch {
    return false;
  }
}
