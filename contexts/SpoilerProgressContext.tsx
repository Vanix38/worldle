"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Character } from "@/types/game";
import {
  filterPlayableCharacters,
  getDifficultyConfig,
  getProgressFieldConfig,
  loadSpoilerProgress,
  isProgressConfigured,
  resolveMaxDifficulty,
  selectionFromPersisted,
  type DifficultyConfig,
  type ProgressFieldConfig,
  type SpoilerProgressSelection,
} from "@/lib/spoiler-progress";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { applyValueTimelinesToAll } from "@/lib/value-timeline";
import { dailyMaxProgressRank, filterDailyPool, withInitialTimelineValues } from "@/lib/daily-pool";

export interface SpoilerProgressContextValue {
  progressField: ProgressFieldConfig | null;
  difficultyConfig: DifficultyConfig | null;
  /** null = not hydrated or not configured yet. */
  selection: SpoilerProgressSelection | null;
  /** Max difficulty label (inclusive); null if universe has no difficulty field. */
  maxDifficulty: string | null;
  playableCharacters: Character[];
  /**
   * Tous les persos, avec les valeurs à chronologie (ex. statut) ramenées à ce que
   * le joueur sait à sa progression. À utiliser pour la comparaison et l'affichage.
   */
  spoilerSafeCharacters: Character[];
  /**
   * Défi du jour (le même pour tous, sans les réglages du joueur) : tous les persos avec les
   * valeurs à chronologie à leur valeur de départ (voir lib/daily-pool.ts).
   */
  dailyCharacters: Character[];
  /** Persos qui peuvent être le défi du jour (Très facile → Difficile, sans spoiler). */
  dailyPoolCharacters: Character[];
  /** Même filtre pour d'autres listes (affiches, Nevrons…). */
  filterDailyPool: <T extends object>(items: T[]) => T[];
  /** Rang max de progression du défi du jour (null = pas de limite). */
  dailyMaxProgressRank: number | null;
  hydrated: boolean;
  /** Univers de ces réglages. */
  universeId: string;
  /**
   * Le mode infini demande d'abord l'écran de réglages (setup) : univers avec progression et/ou
   * difficulté, et rien d'enregistré pour lui. Le défi du jour, lui, n'en a jamais besoin.
   */
  setupRequired: boolean;
  setSelection: (selection: SpoilerProgressSelection) => void;
  setMaxDifficulty: (label: string) => void;
}

const SpoilerProgressContext = createContext<SpoilerProgressContextValue | null>(null);

export function SpoilerProgressProvider({ children }: { children: ReactNode }) {
  const { universeId, characters, fieldMapping } = useUniverseData();
  const universeStub = useMemo(
    () => ({ id: universeId, name: "", characters, fieldMapping }),
    [universeId, characters, fieldMapping],
  );
  const progressField = useMemo(
    () => getProgressFieldConfig(universeStub),
    [universeStub],
  );
  const difficultyConfig = useMemo(
    () => getDifficultyConfig(universeStub),
    [universeStub],
  );
  const [selection, setSelectionState] = useState<SpoilerProgressSelection | null>(null);
  const [maxDifficulty, setMaxDifficultyState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);

  useEffect(() => {
    const saved = loadSpoilerProgress(universeId);

    if (!progressField) {
      setSelectionState({ mode: "all" });
    } else if (!saved) {
      setSelectionState(null);
    } else {
      setSelectionState(selectionFromPersisted(saved, progressField));
    }

    setMaxDifficultyState(resolveMaxDifficulty(saved, difficultyConfig));
    setHasSaved(
      saved !== null &&
        (!progressField || isProgressConfigured(progressField, selectionFromPersisted(saved, progressField))),
    );
    setHydrated(true);
  }, [universeId, progressField, difficultyConfig]);

  const setSelection = useCallback((next: SpoilerProgressSelection) => {
    setSelectionState(next);
  }, []);

  const setMaxDifficulty = useCallback((label: string) => {
    setMaxDifficultyState(label);
  }, []);

  const spoilerSafeCharacters = useMemo(
    () => applyValueTimelinesToAll(characters, progressField, hydrated ? selection : null),
    [characters, progressField, selection, hydrated],
  );

  const dailyCharacters = useMemo(() => characters.map(withInitialTimelineValues), [characters]);
  const filterDaily = useCallback(
    <T extends object>(items: T[]) => filterDailyPool(items, progressField, difficultyConfig),
    [progressField, difficultyConfig],
  );
  const dailyPoolCharacters = useMemo(() => filterDaily(dailyCharacters), [filterDaily, dailyCharacters]);
  const dailyRank = useMemo(() => dailyMaxProgressRank(progressField), [progressField]);

  const playableCharacters = useMemo(() => {
    if (!hydrated) return spoilerSafeCharacters;
    if (progressField && selection === null) return spoilerSafeCharacters;
    return filterPlayableCharacters(
      spoilerSafeCharacters,
      progressField,
      selection ?? { mode: "all" },
      difficultyConfig,
      maxDifficulty,
    );
  }, [
    spoilerSafeCharacters,
    progressField,
    selection,
    difficultyConfig,
    maxDifficulty,
    hydrated,
  ]);

  const setupRequired = hydrated && Boolean(progressField || difficultyConfig) && !hasSaved;

  const value = useMemo<SpoilerProgressContextValue>(
    () => ({
      progressField,
      difficultyConfig,
      selection,
      maxDifficulty,
      playableCharacters,
      spoilerSafeCharacters,
      dailyCharacters,
      dailyPoolCharacters,
      filterDailyPool: filterDaily,
      dailyMaxProgressRank: dailyRank,
      hydrated,
      universeId,
      setupRequired,
      setSelection,
      setMaxDifficulty,
    }),
    [
      universeId,
      setupRequired,
      dailyCharacters,
      dailyPoolCharacters,
      filterDaily,
      dailyRank,
      progressField,
      difficultyConfig,
      selection,
      maxDifficulty,
      playableCharacters,
      spoilerSafeCharacters,
      hydrated,
      setSelection,
      setMaxDifficulty,
    ],
  );

  return (
    <SpoilerProgressContext.Provider value={value}>{children}</SpoilerProgressContext.Provider>
  );
}

/**
 * Défi du jour en cours : dans ce bloc, la recherche et les valeurs affichées suivent le pool
 * commun du défi (et plus les réglages du joueur).
 */
export function DailyPoolScope({ active, children }: { active: boolean; children: ReactNode }) {
  const ctx = useSpoilerProgress();
  const value = useMemo<SpoilerProgressContextValue>(
    () =>
      active
        ? {
            ...ctx,
            playableCharacters: ctx.dailyPoolCharacters,
            spoilerSafeCharacters: ctx.dailyCharacters,
          }
        : ctx,
    [active, ctx],
  );
  return <SpoilerProgressContext.Provider value={value}>{children}</SpoilerProgressContext.Provider>;
}

/** Comme useSpoilerProgress, mais null hors d'un univers (modes sans réglages). */
export function useOptionalSpoilerProgress(): SpoilerProgressContextValue | null {
  return useContext(SpoilerProgressContext);
}

export function useSpoilerProgress(): SpoilerProgressContextValue {
  const ctx = useContext(SpoilerProgressContext);
  if (!ctx) {
    throw new Error("useSpoilerProgress must be used within SpoilerProgressProvider");
  }
  return ctx;
}
