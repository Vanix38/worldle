import type { Character, ProgressFilterMeta, UniverseData } from "@/types/game";
import { rankInOrderedList } from "@/lib/orderLabelEquivalence";
import {
  fieldOrderHasItems,
  flattenFieldOrder,
  getOrderGroups,
  type OrderGroup,
} from "@/lib/progress-order";

export const SPOILER_PROGRESS_STORAGE_KEY = "worlddle-spoiler-progress";

/** Legacy sentinel — all characters eligible. */
export const SPOILER_PROGRESS_NO_LIMIT = "__all__";

export interface ProgressFieldConfig {
  key: string;
  label: string;
  /** Flat chronological labels (comparison + filtering). */
  order: string[];
  /** When order is grouped in JSON (e.g. seasons → episodes). */
  groups?: OrderGroup[];
  orderLabelEquivalence?: [string, string][];
  /** Libellés hors chronologie (ex. films) : ignorés pour la progression la plus avancée. */
  nonChronologicalLabels?: string[];
  /** Textes propres à l'écran de réglages (ex. LoL : années de sortie). */
  texts?: ProgressFilterMeta;
  /** Filtre de réglages (`progressFilter`, ex. année de sortie) : pas une chronologie de l'histoire. */
  filterOnly?: true;
  /** Défi du jour : dernier libellé autorisé (`null` = pas de limite), absent = règle par défaut. */
  daily?: string | null;
}

export interface SpoilerProgressPersisted {
  universeId: string;
  allSeen?: boolean;
  seenLabels?: string[];
  /** Max difficulty label (inclusive); characters harder than this are excluded. */
  maxDifficulty?: string;
  /** @deprecated Ancien format (cutoff unique). */
  cutoffLabel?: string;
}

export type SpoilerProgressSelection =
  | { mode: "all" }
  | { mode: "seen"; labels: string[] };

export interface DifficultyConfig {
  key: string;
  label: string;
  /** Easiest → hardest. */
  order: string[];
  /** Défi du jour : difficulté max (absent = « Difficile »). */
  daily?: string;
}

/** Seuls champs de progression (« Qu'as-tu déjà vu ? ») : aucun autre champ ordonné n'ouvre l'écran de réglages. */
const PROGRESS_FIELD_PRIORITY = ["firstAppearance", "arc"] as const;
const DIFFICULTY_FIELD_KEY = "difficulty";

function configFromFieldEntry(
  key: string,
  entry: NonNullable<UniverseData["fieldMapping"]>[string],
): ProgressFieldConfig | null {
  // « Indice » avec un order : champ masqué des colonnes mais qui sert quand même au filtre
  // (ex. Cyberpunk : la 1ʳᵉ apparition est un indice et pilote « Qu'as-tu déjà vu ? »).
  if (
    (entry.fonction !== "Comparaison" && entry.fonction !== "Indice") ||
    !fieldOrderHasItems(entry.order)
  ) {
    return null;
  }
  const order = flattenFieldOrder(entry.order);
  const groups = getOrderGroups(entry.order) ?? undefined;
  // Groupes hors chronologie : à n'importe quel niveau (ex. One Piece « Films » au premier
  // niveau, Cyberpunk « Quêtes secondaires » sous « Jeu vidéo »).
  const sideGroups = new Set(entry.nonChronologicalGroups ?? []);
  const nonChronologicalLabels: string[] = [];
  const walk = (g: OrderGroup) => {
    if (sideGroups.has(g.label)) nonChronologicalLabels.push(...g.leaves);
    else g.children?.forEach(walk);
  };
  (groups ?? []).forEach(walk);
  return {
    key,
    label: entry.header,
    order,
    ...(groups?.length ? { groups } : {}),
    ...(entry.orderLabelEquivalence?.length
      ? { orderLabelEquivalence: [...entry.orderLabelEquivalence] as [string, string][] }
      : {}),
    ...(nonChronologicalLabels.length ? { nonChronologicalLabels } : {}),
    ...(entry.daily !== undefined ? { daily: entry.daily } : {}),
  };
}

/**
 * Champ marqué `progressFilter` (ex. LoL : année de sortie) : la liste à cocher vient de `order`
 * ou, à défaut, des valeurs distinctes des personnages (triées numériquement si possible).
 */
function configFromProgressFilter(
  key: string,
  entry: NonNullable<UniverseData["fieldMapping"]>[string],
  characters: Character[],
): ProgressFieldConfig | null {
  let order: string[];
  if (fieldOrderHasItems(entry.order)) {
    order = flattenFieldOrder(entry.order);
  } else {
    const values = new Set<string>();
    for (const c of characters ?? []) {
      const raw = c[key];
      for (const v of Array.isArray(raw) ? raw : [raw]) {
        const s = String(v ?? "").trim();
        if (s && s !== "?") values.add(s);
      }
    }
    order = [...values];
    const numeric = order.every((v) => Number.isFinite(Number(v)));
    order.sort(numeric ? (a, b) => Number(a) - Number(b) : (a, b) => a.localeCompare(b, "fr"));
  }
  if (!order.length) return null;
  const groups = getOrderGroups(entry.order) ?? undefined;
  return {
    key,
    label: entry.header,
    order,
    ...(groups?.length ? { groups } : {}),
    ...(entry.orderLabelEquivalence?.length
      ? { orderLabelEquivalence: [...entry.orderLabelEquivalence] as [string, string][] }
      : {}),
    texts: entry.progressFilter,
    filterOnly: true,
    ...(entry.daily !== undefined ? { daily: entry.daily } : {}),
  };
}

export function getProgressFieldConfig(universeData: UniverseData): ProgressFieldConfig | null {
  const fm = universeData.fieldMapping;
  if (!fm) return null;

  for (const key of PROGRESS_FIELD_PRIORITY) {
    const entry = fm[key];
    if (!entry) continue;
    const config = configFromFieldEntry(key, entry);
    if (config) return config;
  }

  for (const [key, entry] of Object.entries(fm)) {
    if (!entry.progressFilter) continue;
    const config = configFromProgressFilter(key, entry, universeData.characters);
    if (config) return config;
  }

  return null;
}

export function universeHasSpoilerProgress(universeData: UniverseData): boolean {
  return getProgressFieldConfig(universeData) !== null;
}

/**
 * True when the universe has a setup screen: only if it has a progress field
 * (firstAppearance, or arc for Naruto / Hunter x Hunter, or a field marked `progressFilter`
 * like League of Legends' release year) and/or a difficulty field.
 * Without any (Marvel Rivals, Dead by Daylight…), the game starts directly.
 */
export function universeNeedsSetup(universeData: UniverseData): boolean {
  return (
    getProgressFieldConfig(universeData) !== null || getDifficultyConfig(universeData) !== null
  );
}

/** Difficulty field (Comparaison + order), independent from spoiler progress. */
export function getDifficultyConfig(universeData: UniverseData): DifficultyConfig | null {
  const entry = universeData.fieldMapping?.[DIFFICULTY_FIELD_KEY];
  if (!entry || entry.fonction !== "Comparaison" || !fieldOrderHasItems(entry.order)) {
    return null;
  }
  return {
    key: DIFFICULTY_FIELD_KEY,
    label: entry.header,
    order: flattenFieldOrder(entry.order),
    ...(typeof entry.daily === "string" ? { daily: entry.daily } : {}),
  };
}

export function getCharacterDifficultyRank(
  character: Character,
  config: DifficultyConfig,
): number {
  const raw = character[config.key];
  if (raw === undefined || raw === null) return -1;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return rankInOrderedList(value, config.order);
}

/** Keep characters whose difficulty rank is ≤ selected max (inclusive). */
export function isCharacterWithinMaxDifficulty(
  character: Character,
  config: DifficultyConfig,
  maxDifficulty: string,
): boolean {
  const maxRank = rankInOrderedList(maxDifficulty, config.order);
  if (maxRank === -1) return false;
  const charRank = getCharacterDifficultyRank(character, config);
  if (charRank === -1) return false;
  return charRank <= maxRank;
}

/**
 * Resolve persisted max difficulty; default to hardest when config exists
 * but no valid saved value (migration / first run after feature).
 */
export function resolveMaxDifficulty(
  persisted: SpoilerProgressPersisted | null | undefined,
  config: DifficultyConfig | null,
): string | null {
  if (!config || config.order.length === 0) return null;
  if (persisted?.maxDifficulty) {
    const rank = rankInOrderedList(persisted.maxDifficulty, config.order);
    if (rank !== -1) return config.order[rank];
  }
  return config.order[config.order.length - 1];
}

export function getCharacterProgressRank(
  character: Character,
  config: ProgressFieldConfig,
): number {
  const raw = character[config.key];
  if (raw === undefined || raw === null) return -1;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return rankInOrderedList(value, config.order, config.orderLabelEquivalence);
}

function seenLabelRanks(
  seenLabels: string[],
  config: ProgressFieldConfig,
): Set<number> {
  const ranks = new Set<number>();
  for (const label of seenLabels) {
    const rank = rankInOrderedList(label, config.order, config.orderLabelEquivalence);
    if (rank !== -1) ranks.add(rank);
  }
  return ranks;
}

/** Labels from order[] up to and including cutoff (legacy migration). */
export function labelsUpToCutoff(
  cutoffLabel: string,
  config: ProgressFieldConfig,
): string[] {
  const cutoffRank = rankInOrderedList(
    cutoffLabel,
    config.order,
    config.orderLabelEquivalence,
  );
  if (cutoffRank === -1) return [];
  return config.order.slice(0, cutoffRank + 1);
}

export function selectionFromPersisted(
  persisted: SpoilerProgressPersisted,
  config: ProgressFieldConfig | null,
): SpoilerProgressSelection | null {
  if (persisted.allSeen || persisted.cutoffLabel === SPOILER_PROGRESS_NO_LIMIT) {
    return { mode: "all" };
  }
  if (persisted.seenLabels && persisted.seenLabels.length > 0) {
    return { mode: "seen", labels: [...persisted.seenLabels] };
  }
  if (persisted.cutoffLabel && config) {
    const labels = labelsUpToCutoff(persisted.cutoffLabel, config);
    if (labels.length > 0) return { mode: "seen", labels };
  }
  return null;
}

export function isProgressConfigured(
  config: ProgressFieldConfig | null,
  selection: SpoilerProgressSelection | null,
): boolean {
  if (!config) return true;
  if (!selection) return false;
  if (selection.mode === "all") return true;
  return selection.labels.length > 0;
}

/** True if character may be chosen as mystery target. */
export function isCharacterPlayable(
  character: Character,
  config: ProgressFieldConfig,
  selection: SpoilerProgressSelection,
): boolean {
  if (selection.mode === "all") return true;
  const seen = seenLabelRanks(selection.labels, config);
  const charRank = getCharacterProgressRank(character, config);
  if (charRank !== -1 && seen.has(charRank)) return true;
  // Perso présent dans plusieurs œuvres (ex. From Software : Patches) : jouable aussi si le joueur
  // a coché sa 1ʳᵉ apparition dans une autre œuvre (`progressAlso`).
  const also = character[PROGRESS_ALSO_KEY];
  if (!Array.isArray(also)) return false;
  return also.some((label) => {
    const rank = rankInOrderedList(String(label), config.order, config.orderLabelEquivalence);
    return rank !== -1 && seen.has(rank);
  });
}

/** Autres libellés de progression d'un perso récurrent (voir isCharacterPlayable). */
export const PROGRESS_ALSO_KEY = "progressAlso";

export function filterPlayableCharacters(
  characters: Character[],
  config: ProgressFieldConfig | null,
  selection: SpoilerProgressSelection | null,
  difficultyConfig: DifficultyConfig | null = null,
  maxDifficulty: string | null = null,
): Character[] {
  let pool = characters;

  if (config && selection) {
    if (selection.mode === "seen") {
      if (selection.labels.length === 0) return [];
      pool = pool.filter((c) => isCharacterPlayable(c, config, selection));
    }
  }

  if (difficultyConfig && maxDifficulty) {
    pool = pool.filter((c) =>
      isCharacterWithinMaxDifficulty(c, difficultyConfig, maxDifficulty),
    );
  }

  return pool;
}

export function loadSpoilerProgress(universeId: string): SpoilerProgressPersisted | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SPOILER_PROGRESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SpoilerProgressPersisted;
    if (parsed.universeId !== universeId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSpoilerProgress(state: SpoilerProgressPersisted): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SPOILER_PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function persistedFromSelection(
  universeId: string,
  selection: SpoilerProgressSelection,
  maxDifficulty?: string | null,
): SpoilerProgressPersisted {
  const difficulty =
    maxDifficulty && maxDifficulty.trim() ? { maxDifficulty: maxDifficulty.trim() } : {};
  if (selection.mode === "all") {
    return { universeId, allSeen: true, seenLabels: [], ...difficulty };
  }
  return { universeId, allSeen: false, seenLabels: [...selection.labels], ...difficulty };
}

export function clearGameStorageForUniverse(universeId: string): void {
  if (typeof window === "undefined") return;
  try {
    // Ancien format (une seule partie, tous univers confondus).
    const legacy = localStorage.getItem("worlddle-game");
    if (legacy && (JSON.parse(legacy) as { universeId?: string }).universeId === universeId) {
      localStorage.removeItem("worlddle-game");
    }
  } catch {
    // ignore
  }
  // Partie infinie de cet univers (le défi du jour, lui, est gardé).
  try {
    const key = "worlddle-game-v2";
    const all = JSON.parse(localStorage.getItem(key) || "{}") as Record<string, unknown>;
    if (universeId in all) {
      delete all[universeId];
      localStorage.setItem(key, JSON.stringify(all));
    }
  } catch {
    // ignore
  }
}

/** « 2009–2015 » quand un filtre `progressFilter` a une plage continue cochée. */
function contiguousRangeSummary(
  labels: string[],
  config: ProgressFieldConfig | null,
): string | null {
  if (!config?.texts || config.groups?.length) return null;
  const ranks = labels
    .map((l) => config.order.indexOf(l))
    .filter((r) => r !== -1)
    .sort((a, b) => a - b);
  if (ranks.length !== labels.length || ranks.length < 2) return null;
  if (ranks[ranks.length - 1] - ranks[0] !== ranks.length - 1) return null;
  return `${config.order[ranks[0]]}–${config.order[ranks[ranks.length - 1]]}`;
}

export function formatProgressSummary(
  selection: SpoilerProgressSelection,
  config: ProgressFieldConfig | null,
  maxDifficulty?: string | null,
): string {
  let base: string;
  if (selection.mode === "all") base = "Tout l'univers";
  else {
    const n = selection.labels.length;
    if (n === 0) base = "Rien de sélectionné";
    else if (n === 1) base = selection.labels[0];
    else if (config && n === config.order.length)
      base = config.texts?.allSelectedSummary ?? "Tout vu";
    else base = contiguousRangeSummary(selection.labels, config) ?? `${n} sélectionné${n > 1 ? "s" : ""}`;
  }
  if (maxDifficulty) return `${base} · ${maxDifficulty}`;
  return base;
}
