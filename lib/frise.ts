import type { Character } from "@/types/game";
import type { FriseField } from "@/types/frise";

/** Écart minimal voulu entre deux dates (en années), relâché si l'univers ne le permet pas. */
const GAPS = [4, 3, 2, 1];

/** Date (année) d'une personne, ou null si elle est inconnue ou inutilisable. */
export function friseYear(c: Character | undefined, field: FriseField): number | null {
  const value = c?.[field.key];
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const birth = c?.birthYear;
  if (field.minAge !== undefined && typeof birth === "number" && value - birth < field.minAge) return null;
  return value;
}

/**
 * Choisit `count` personnes dans l'ordre de la liste (la première est toujours gardée), avec des
 * dates toutes différentes et si possible espacées d'au moins 4 ans.
 */
export function pickFriseIds(ordered: { id: string; year: number }[], count: number): string[] {
  let best: { id: string; year: number }[] = [];
  for (const gap of GAPS) {
    const chosen: { id: string; year: number }[] = [];
    for (const item of ordered) {
      if (chosen.length >= count) break;
      if (chosen.every((o) => Math.abs(o.year - item.year) >= gap)) chosen.push(item);
    }
    if (chosen.length > best.length) best = chosen;
    if (best.length >= count) break;
  }
  return best.map((o) => o.id);
}

export function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ordre de départ : mélangé, avec au plus une personne déjà à sa place. */
export function startOrder(solution: string[], rand: () => number): string[] {
  let order = shuffle(solution, rand);
  for (let i = 0; i < 50 && order.filter((id, k) => id === solution[k]).length > 1; i += 1) {
    order = shuffle(solution, rand);
  }
  return order;
}

/** Déplace une personne vers une place libre ; celles déjà bien placées (`locked`) ne bougent pas. */
export function moveInFrise(order: string[], id: string, toIndex: number, locked: Set<string>): string[] {
  const freeSlots = order.map((_, i) => i).filter((i) => !locked.has(order[i]));
  const rank = freeSlots.indexOf(toIndex);
  if (rank === -1 || locked.has(id)) return order;
  const free = freeSlots.map((i) => order[i]).filter((x) => x !== id);
  free.splice(rank, 0, id);
  const next = [...order];
  freeSlots.forEach((slot, i) => {
    next[slot] = free[i];
  });
  return next;
}
