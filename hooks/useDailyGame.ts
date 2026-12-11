"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useOptionalSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { setupPageHref } from "@/lib/setup-return";
import { dailySeed, getParisDateKey, pickDailyId, seededRandom } from "@/lib/daily";
import {
  getLocalPlayer,
  leaderboardEnabled,
  PLAYER_CHANGE_EVENT,
  startDaily,
  submitDailyResult,
  type DailyRank,
  type LocalPlayer,
} from "@/lib/leaderboard";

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
  /** Classement du défi (pseudo + envoi du résultat), null si le classement est désactivé. */
  ranking: DailyRanking | null;
}

export interface DailyRanking {
  player: LocalPlayer | null;
  /** Place obtenue, une fois le résultat envoyé. */
  result: DailyRank | null;
  /** Défi commencé sans chrono serveur (hors ligne...) : il ne peut pas être classé. */
  unranked: boolean;
  pending: boolean;
  error: string | null;
  /** Renvoie le résultat (après une erreur). */
  submit: () => void;
  themeId: string;
}

interface DailyMeta {
  date: string;
  startedAt: number;
  finishedAt?: number;
  /** Début du chrono serveur (classement). */
  startId?: string;
  /** Place obtenue au classement. */
  rank?: DailyRank;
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
  /** Ids jouables chez ce joueur dans ce mode (mode infini : suit ses réglages). */
  candidateIds: string[];
  /**
   * Ids qui peuvent être le défi du jour dans ce mode, les mêmes pour tout le monde (pool commun,
   * sans les réglages du joueur, voir lib/daily-pool.ts). Défaut : `candidateIds` (modes sans
   * persos, ex. objets, openings).
   */
  dailyCandidateIds?: string[];
  /** Nouvelle partie pour cet id ; `rand` est déterministe pour le défi du jour. */
  create: (targetId: string, rand: () => number, mode: PlayMode) => S;
  /** Partie sauvegardée encore utilisable (données présentes...). */
  isValid?: (state: S) => boolean;
  isFinished: (state: S) => boolean;
  isWon: (state: S) => boolean;
  /** Nombre d'essais (classement). */
  getAttempts: (state: S) => number;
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
  const dailyIds = options.dailyCandidateIds ?? candidateIds;
  const dailyKey = `${storageKey}-daily`;
  const dateKey = useParisDateKey();

  // Fonctions passées en ligne par les plateaux : on garde la dernière sans relancer les effets.
  const fns = useRef(options);
  fns.current = options;

  // Écran de réglages (setup) : jamais pour le défi du jour, seulement en passant au mode infini
  // (Vanix, 12-11), dans les modes dont le mode infini suit les réglages du joueur (ceux qui ont
  // un pool du défi à part, `dailyCandidateIds`).
  const spoiler = useOptionalSpoilerProgress();
  const setupRequired = options.dailyCandidateIds !== undefined && Boolean(spoiler?.setupRequired);
  const setupRequiredRef = useRef(setupRequired);
  setupRequiredRef.current = setupRequired;
  const router = useRouter();
  const pathname = usePathname();

  const candidateSet = useMemo(() => new Set(candidateIds), [candidateIds]);
  const dailySet = useMemo(() => new Set(dailyIds), [dailyIds]);
  const isPlayable = useCallback(
    (s: S) => candidateSet.has(s.targetId) && (fns.current.isValid?.(s) ?? true),
    [candidateSet]
  );

  const [mode, setModeState] = useState<PlayMode | null>(null);
  const [daily, setDaily] = useState<S | null>(null);
  const [meta, setMeta] = useState<DailyMeta | null>(null);
  const [infinite, setInfinite] = useState<S | null>(null);

  // Défi du jour : repris s'il est sauvegardé pour aujourd'hui, sinon tiré. Le tirage ne dépend
  // pas des réglages du joueur : tout le monde a le même défi.
  useEffect(() => {
    if (!ready || !dateKey || dailySet.size === 0) return;
    const { create, isFinished, isValid } = fns.current;
    const pick = pickDailyId(kind, themeId, dateKey, rankingIds, (x) => dailySet.has(x));
    const saved = readEntry<S & DailyMeta>(dailyKey, themeId);
    let next: S | null = null;
    let nextMeta: DailyMeta | null = null;
    if (saved && saved.date === dateKey && (isValid?.(saved) ?? true)) {
      // Un défi déjà terminé le reste ; un défi en cours n'est repris que s'il est toujours celui du jour.
      if (isFinished(saved) || saved.targetId === pick) {
        const { date, startedAt, finishedAt, startId, rank, ...rest } = saved;
        next = rest as unknown as S;
        nextMeta = { date, startedAt: startedAt ?? Date.now(), finishedAt, startId, rank };
      }
    }
    if (!next && pick) {
      next = create(pick, seededRandom(dailySeed(kind, themeId, dateKey)), "daily");
      nextMeta = { date: dateKey, startedAt: Date.now() };
      writeEntry(dailyKey, themeId, { ...next, ...nextMeta });
    }
    setDaily(next);
    setMeta(nextMeta);
    const done = next ? isFinished(next) : false;
    // Défi déjà fini : on reprend le mode infini, sauf s'il faut d'abord les réglages (on reste
    // sur le défi terminé, le bouton « Jouer en mode infini » mène au setup).
    setModeState((prev) => (done ? prev ?? (setupRequiredRef.current ? "daily" : "infinite") : "daily"));
  }, [ready, dateKey, kind, themeId, dailyKey, rankingIds, dailySet]);

  const newInfiniteGame = useCallback(
    (previousId?: string) => {
      if (candidateIds.length === 0) return;
      const pool = candidateIds.length > 1 ? candidateIds.filter((id) => id !== previousId) : candidateIds;
      const id = pool[Math.floor(Math.random() * pool.length)];
      const next = fns.current.create(id, Math.random, "infinite");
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
      // Défi du jour d'abord ; une fois terminé, on ne revient plus dessus avant minuit.
      if (next === "infinite" ? !dailyDone : dailyDone) return;
      if (next === "infinite" && setupRequired && spoiler) {
        router.push(setupPageHref(spoiler.universeId, pathname));
        return;
      }
      setModeState(next);
    },
    [dailyDone, setupRequired, spoiler, router, pathname]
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

  // --- Classement ---------------------------------------------------------------------------
  const saveMeta = useCallback(
    (patch: Partial<DailyMeta>) => {
      setMeta((prev) => {
        if (!prev || !daily) return prev;
        const merged = { ...prev, ...patch };
        writeEntry(dailyKey, themeId, { ...daily, ...merged });
        return merged;
      });
    },
    [daily, dailyKey, themeId]
  );

  // Chrono serveur : (re)lancé à chaque affichage du défi du jour tant qu'aucun essai n'est
  // fait. Ouvrir un mode sans jouer (ou le laisser dans un onglet en arrière-plan) ne compte
  // donc pas : le temps part du dernier affichage avant le premier essai.
  const startRequested = useRef<string | null>(null);
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") setShownAt(Date.now());
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
  useEffect(() => {
    if (!leaderboardEnabled || mode !== "daily" || !daily || !meta) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    if (meta.date !== getParisDateKey() || fns.current.isFinished(daily)) return;
    const untouched = fns.current.getAttempts(daily) === 0;
    if (meta.startId && !untouched) return;
    const key = `${themeId}|${meta.date}|${shownAt}`;
    if (startRequested.current === key) return;
    startRequested.current = key;
    const requestedAt = Date.now();
    startDaily(themeId, kind)
      .then((startId) => saveMeta({ startId, startedAt: requestedAt }))
      .catch(() => {
        startRequested.current = null;
      });
  }, [mode, daily, meta, themeId, kind, saveMeta, shownAt]);

  const [player, setPlayer] = useState<LocalPlayer | null>(null);
  useEffect(() => {
    const sync = () => setPlayer(getLocalPlayer());
    sync();
    window.addEventListener(PLAYER_CHANGE_EVENT, sync);
    return () => window.removeEventListener(PLAYER_CHANGE_EVENT, sync);
  }, []);
  const [rankPending, setRankPending] = useState(false);
  const [rankError, setRankError] = useState<string | null>(null);

  const submitRank = useCallback(
    async () => {
      if (!daily || !meta?.startId || meta.rank || rankPending) return;
      setRankPending(true);
      setRankError(null);
      try {
        const current = getLocalPlayer();
        if (!current) return;
        const rank = await submitDailyResult(current, meta.startId, fns.current.getAttempts(daily), daily.targetId);
        saveMeta({ rank });
      } catch (e) {
        setRankError(e instanceof Error ? e.message : "Erreur du classement.");
        setPlayer(getLocalPlayer());
      } finally {
        setRankPending(false);
      }
    },
    [daily, meta, rankPending, saveMeta]
  );

  // Avec un pseudo, le résultat part tout seul quand le défi est réussi (ou quand le pseudo
  // est donné après coup, le jour même).
  const autoSubmitted = useRef<string | null>(null);
  useEffect(() => {
    if (!leaderboardEnabled || !dailyWon || !player || !meta?.startId || meta.rank) return;
    if (autoSubmitted.current === player.id) return;
    autoSubmitted.current = player.id;
    void submitRank();
  }, [dailyWon, player, meta, submitRank]);

  const ranking: DailyRanking | null = leaderboardEnabled
    ? {
        player,
        result: meta?.rank ?? null,
        unranked: !meta?.startId,
        pending: rankPending,
        error: rankError,
        submit: () => void submitRank(),
        themeId,
      }
    : null;

  const info: DailyInfo | null = mode
    ? {
        mode,
        setMode,
        dateKey,
        dailyDone,
        dailyWon,
        startedAt: meta?.startedAt ?? null,
        finishedAt: meta?.finishedAt ?? null,
        ranking,
      }
    : null;

  return { state, update, newGame, daily: info };
}
