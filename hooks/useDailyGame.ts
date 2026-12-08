"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { dailySeed, getParisDateKey, pickDailyId, seededRandom } from "@/lib/daily";

/** « daily » = défi du jour ; « infinite » = parties aléatoires, débloquées une fois le défi terminé. */
export type PlayMode = "daily" | "infinite";

export interface DailyInfo {
  mode: PlayMode;
  setMode: (mode: PlayMode) => void;
  /** Jour de Paris (AAAA-MM-JJ). */
  dateKey: string;
  /** Défi du jour terminé (trouvé ou abandonné) : le mode infini est débloqué. */
  dailyDone: boolean;
  dailyWon: boolean;
  /** Début du défi (première ouverture) et fin, en ms : temps de résolution. */
  startedAt: number | null;
  finishedAt: number | null;
}

interface DailyMeta {
  date: string;
  startedAt: number;
  finishedAt?: number;
}

interface Options<S extends { targetId: string }> {
  /** Type de mode (dle, flou...) : sert au créneau du défi et à la graine. */
  kind: string;
  /** Univers. */
  themeId: string;
  /** Clé localStorage des parties infinies ; le défi est rangé sous `${storageKey}-daily`. */
  storageKey: string;
  /** Les réglages du joueur (progression, difficulté) sont chargés. */
  ready: boolean;
  /** Tous les ids du thème, indépendants des réglages du joueur (classement du jour). */
  rankingIds: string[];
  /** Ids jouables chez ce joueur dans ce mode. */
  candidateIds: string[];
  /** Nouvelle partie pour cet id ; `rand` est déterministe pour le défi du jour. */
  create: (targetId: string, rand: () => number) => S;
  /** Partie sauvegardée encore utilisable (données présentes...). */
  isValid?: (state: S) => boolean;
  isFinished: (state: S) => boolean;
  isWon: (state: S) => boolean;
}

function readEntry<T>(key: string, themeId: string): T | null {
  try {
    const all = JSON.parse(localStorage.getItem(key) || "{}") as Record<string, T>;
    return all[themeId] ?? null;
  } catch {
    return null;
  }
}

function writeEntry<T>(key: string, themeId: string, value: T) {
  try {
    const all = JSON.parse(localStorage.getItem(key) || "{}") as Record<string, T>;
    all[themeId] = value;
    localStorage.setItem(key, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

/** Jour de Paris, mis à jour quand minuit passe pendant que la page est ouverte. */
function useParisDateKey(): string {
  const [dateKey, setDateKey] = useState("");
  useEffect(() => {
    const tick = () => setDateKey(getParisDateKey());
    tick();
    const timer = window.setInterval(tick, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return dateKey;
}

/**
 * Partie d'un mode de jeu avec défi du jour + mode infini (générique, tous les modes).
 * Le défi du jour est sauvegardé avec sa date : on le reprend en revenant, et il reste
 * terminé jusqu'à minuit. Le mode infini n'est accessible qu'une fois le défi terminé.
 */
export function useDailyGame<S extends { targetId: string }>(options: Options<S>) {
  const { kind, themeId, storageKey, ready, rankingIds, candidateIds } = options;
  const dailyKey = `${storageKey}-daily`;
  const dateKey = useParisDateKey();

  // Fonctions passées en ligne par les plateaux : on garde la dernière sans relancer les effets.
  const fns = useRef(options);
  fns.current = options;

  const candidateSet = useMemo(() => new Set(candidateIds), [candidateIds]);
  const isPlayable = useCallback(
    (s: S) => candidateSet.has(s.targetId) && (fns.current.isValid?.(s) ?? true),
    [candidateSet]
  );

  const [mode, setModeState] = useState<PlayMode | null>(null);
  const [daily, setDaily] = useState<S | null>(null);
  const [meta, setMeta] = useState<DailyMeta | null>(null);
  const [infinite, setInfinite] = useState<S | null>(null);

  // Défi du jour : repris s'il est sauvegardé pour aujourd'hui, sinon tiré.
  useEffect(() => {
    if (!ready || !dateKey || candidateIds.length === 0) return;
    const { create, isFinished, isValid } = fns.current;
    const saved = readEntry<S & DailyMeta>(dailyKey, themeId);
    let next: S | null = null;
    let nextMeta: DailyMeta | null = null;
    if (saved && saved.date === dateKey && (isValid?.(saved) ?? true)) {
      // Un défi déjà terminé le reste même si les réglages ont changé depuis.
      if (isFinished(saved) || candidateSet.has(saved.targetId)) {
        const { date, startedAt, finishedAt, ...rest } = saved;
        next = rest as unknown as S;
        nextMeta = { date, startedAt: startedAt ?? Date.now(), finishedAt };
      }
    }
    if (!next) {
      const id = pickDailyId(kind, themeId, dateKey, rankingIds, (x) => candidateSet.has(x));
      if (id) {
        next = create(id, seededRandom(dailySeed(kind, themeId, dateKey)));
        nextMeta = { date: dateKey, startedAt: Date.now() };
        writeEntry(dailyKey, themeId, { ...next, ...nextMeta });
      }
    }
    setDaily(next);
    setMeta(nextMeta);
    const done = next ? isFinished(next) : false;
    setModeState((prev) => (done ? prev ?? "infinite" : "daily"));
  }, [ready, dateKey, kind, themeId, dailyKey, rankingIds, candidateIds.length, candidateSet]);

  const newInfiniteGame = useCallback(
    (previousId?: string) => {
      if (candidateIds.length === 0) return;
      const pool = candidateIds.length > 1 ? candidateIds.filter((id) => id !== previousId) : candidateIds;
      const id = pool[Math.floor(Math.random() * pool.length)];
      const next = fns.current.create(id, Math.random);
      setInfinite(next);
      writeEntry(storageKey, themeId, next);
    },
    [candidateIds, storageKey, themeId]
  );

  // Mode infini : partie sauvegardée reprise, sinon nouvelle partie.
  useEffect(() => {
    if (mode !== "infinite" || infinite || !ready) return;
    const saved = readEntry<S>(storageKey, themeId);
    if (saved && isPlayable(saved)) setInfinite(saved);
    else newInfiniteGame();
  }, [mode, infinite, ready, storageKey, themeId, isPlayable, newInfiniteGame]);

  // Réglages changés : la partie infinie en cours n'est plus jouable.
  useEffect(() => {
    if (infinite && ready && !isPlayable(infinite)) newInfiniteGame();
  }, [infinite, ready, isPlayable, newInfiniteGame]);

  const dailyDone = daily ? options.isFinished(daily) : false;
  const dailyWon = daily ? options.isWon(daily) : false;

  const setMode = useCallback(
    (next: PlayMode) => {
      if (next === "infinite" && !dailyDone) return;
      setModeState(next);
    },
    [dailyDone]
  );

  const state = mode === "daily" ? daily : mode === "infinite" ? infinite : null;

  /** Enregistre l'état de la partie affichée. */
  const update = useCallback(
    (next: S) => {
      if (mode === "daily") {
        const base = meta ?? { date: dateKey, startedAt: Date.now() };
        const nextMeta =
          base.finishedAt === undefined && fns.current.isFinished(next) ? { ...base, finishedAt: Date.now() } : base;
        setDaily(next);
        setMeta(nextMeta);
        writeEntry(dailyKey, themeId, { ...next, ...nextMeta });
      } else if (mode === "infinite") {
        setInfinite(next);
        writeEntry(storageKey, themeId, next);
      }
    },
    [mode, meta, dailyKey, storageKey, themeId, dateKey]
  );

  /** Nouvelle partie aléatoire (mode infini seulement). */
  const newGame = useCallback(
    (previousId?: string) => {
      if (mode !== "infinite") return;
      newInfiniteGame(previousId);
    },
    [mode, newInfiniteGame]
  );

  const info: DailyInfo | null = mode
    ? {
        mode,
        setMode,
        dateKey,
        dailyDone,
        dailyWon,
        startedAt: meta?.startedAt ?? null,
        finishedAt: meta?.finishedAt ?? null,
      }
    : null;

  return { state, update, newGame, daily: info };
}
