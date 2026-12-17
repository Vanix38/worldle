import type { Character, ValueTimelineStep } from "@/types/game";
import { rankInOrderedList } from "@/lib/orderLabelEquivalence";
import type { OrderGroup } from "@/lib/progress-order";
import type { DifficultyConfig, ProgressFieldConfig } from "@/lib/spoiler-progress";

/**
 * Pool du défi du jour : le même pour tout le monde, quels que soient les réglages du joueur
 * (« Qu'as-tu déjà vu ? », difficulté max). Seul le mode infini suit les réglages.
 *
 * Règle (Vanix, 12-17, tous les modes daily) : persos de « Très facile » à « Moyen », sans spoiler.
 * - Difficulté : jusqu'à « Moyen » inclus (« Difficile » et « Impossible » exclus). Réglable par
 *   univers avec `fieldMapping.difficulty.daily` (difficulté max incluse).
 * - Sans spoiler (champ de progression de l'histoire : firstAppearance ou arc) : les persos
 *   apparus dans la DERNIÈRE partie chronologique de l'œuvre sont exclus (ex. One Piece : Saga
 *   Finale ; Bleach : Thousand-Year Blood War ; X-Men : X-Men '97). « Partie » = groupe de premier
 *   niveau de `order` ; s'il n'y en a qu'un (hors groupes hors chronologie comme les films), on
 *   descend d'un niveau ; liste à plat = dernier libellé. Les groupes hors chronologie (films,
 *   quêtes secondaires…) restent dans le pool. Réglable par univers avec
 *   `fieldMapping.<champ>.daily` : dernier libellé autorisé (inclus), ou `null` = pas de limite.
 *   Les filtres qui ne sont pas une histoire (`progressFilter`, ex. année de sortie LoL) ne
 *   limitent rien.
 * - Valeurs affichées sans spoiler : chaque champ à chronologie (`statusTimeline`…) montre sa
 *   valeur de départ (ex. Ace « Vivant »), pour tout le monde.
 */

/** Rang max (inclus) du champ de progression pour le défi du jour ; null = pas de limite. */
export function dailyMaxProgressRank(config: ProgressFieldConfig | null): number | null {
  if (!config || config.filterOnly) return null;
  if (config.daily === null) return null;
  if (typeof config.daily === "string") {
    const rank = rankInOrderedList(config.daily, config.order, config.orderLabelEquivalence);
    if (rank !== -1) return rank;
  }
  const side = new Set(config.nonChronologicalLabels ?? []);
  const isChrono = (label: string) => !side.has(label);

  let groups: OrderGroup[] | undefined = config.groups;
  let leaves = config.order.filter(isChrono);
  // Descend tant qu'il n'y a qu'une seule partie chronologique.
  while (groups?.length) {
    const chrono = groups.filter((g) => g.leaves.some(isChrono));
    if (chrono.length >= 2) {
      const last = chrono[chrono.length - 1];
      return firstRankOf(last.leaves.filter(isChrono), config) - 1;
    }
    if (chrono.length === 0) return null;
    leaves = chrono[0].leaves.filter(isChrono);
    groups = chrono[0].children;
  }
  if (leaves.length < 2) return null;
  return firstRankOf([leaves[leaves.length - 1]], config) - 1;
}

function firstRankOf(labels: string[], config: ProgressFieldConfig): number {
  let min = Infinity;
  for (const l of labels) {
    const r = config.order.indexOf(l);
    if (r !== -1 && r < min) min = r;
  }
  return min === Infinity ? config.order.length : min;
}

/** Dernier libellé autorisé (pour l'affichage), null = pas de limite. */
export function dailyProgressLimitLabel(config: ProgressFieldConfig | null): string | null {
  const rank = dailyMaxProgressRank(config);
  return rank === null || !config ? null : (config.order[rank] ?? null);
}

/** Difficulté max (incluse) du défi du jour ; null = univers sans difficulté. */
export function dailyMaxDifficulty(config: DifficultyConfig | null): string | null {
  if (!config || config.order.length === 0) return null;
  if (config.daily && rankInOrderedList(config.daily, config.order) !== -1) return config.daily;
  const moyen = config.order.find((l) => l.trim().toLowerCase() === "moyen");
  if (moyen) return moyen;
  return config.order[Math.max(0, Math.min(2, config.order.length - 1))];
}

/** Items (persos, affiches, Nevrons…) qui peuvent être le défi du jour. */
export function filterDailyPool<T extends object>(
  items: T[],
  progressField: ProgressFieldConfig | null,
  difficultyConfig: DifficultyConfig | null,
): T[] {
  const maxRank = dailyMaxProgressRank(progressField);
  const side = new Set(progressField?.nonChronologicalLabels ?? []);
  const maxDiff = dailyMaxDifficulty(difficultyConfig);
  const maxDiffRank = maxDiff && difficultyConfig ? rankInOrderedList(maxDiff, difficultyConfig.order) : -1;
  return items.filter((item) => {
    if (progressField && maxRank !== null) {
      const raw = (item as Record<string, unknown>)[progressField.key];
      const value = String(Array.isArray(raw) ? raw[0] : (raw ?? ""));
      if (!side.has(value)) {
        const rank = rankInOrderedList(value, progressField.order, progressField.orderLabelEquivalence);
        if (rank === -1 || rank > maxRank) return false;
      }
    }
    if (difficultyConfig && maxDiff) {
      const raw = (item as Record<string, unknown>)[difficultyConfig.key];
      const rank = rankInOrderedList(Array.isArray(raw) ? raw[0] : raw, difficultyConfig.order);
      if (rank === -1 || rank > maxDiffRank) return false;
    }
    return true;
  });
}

const TIMELINE_SUFFIX = "Timeline";

/** Chaque champ à chronologie ramené à sa valeur de départ (rien n'est révélé). */
export function withInitialTimelineValues(character: Character): Character {
  let out: Character | null = null;
  for (const [key, raw] of Object.entries(character)) {
    if (!key.endsWith(TIMELINE_SUFFIX) || key === TIMELINE_SUFFIX || !Array.isArray(raw) || raw.length === 0) continue;
    const first = raw[0] as ValueTimelineStep | undefined;
    if (!first || typeof first !== "object" || first.value === undefined) continue;
    out ??= { ...character };
    out[key.slice(0, -TIMELINE_SUFFIX.length)] = first.value;
  }
  return out ?? character;
}
