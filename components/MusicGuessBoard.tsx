"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaFlag, FaForward, FaPause, FaPlay, FaVolumeUp } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-musique";

/** Durée écoutable (s) : 1 s au début, puis plus à chaque mauvaise réponse ou « Écouter plus ». */
export const CLIP_STEPS = [1, 2, 4, 7, 11, 16];

interface MusicGameState {
  targetId: string;
  guessIds: string[];
  /** « Écouter plus » sans proposer de nom (compte comme un essai). */
  skips: number;
  won: boolean;
  gaveUp: boolean;
}

function wrongCount(s: MusicGameState): number {
  return s.guessIds.filter((id) => id !== s.targetId).length + s.skips;
}

export interface AudioClipPlayerProps {
  src: string;
  /** Limite d'écoute en secondes, null = tout l'extrait. */
  limit: number | null;
  /** Durée de la barre (secondes) : la dernière étape. */
  barSeconds: number;
  /** Étapes affichées sur la barre. */
  steps: number[];
}

export function AudioClipPlayer({ src, limit, barSeconds, steps }: AudioClipPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const [volume, setVolume] = useState(0.7);

  const total = limit ?? duration ?? barSeconds;
  const scale = limit === null ? total : barSeconds;

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setPlaying(false);
    setPosition(0);
  }, []);

  const tick = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const t = audio.currentTime;
    if ((limit !== null && t >= limit) || audio.ended) {
      stop();
      return;
    }
    setPosition(t);
    frameRef.current = requestAnimationFrame(tick);
  }, [limit, stop]);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      stop();
      return;
    }
    audio.currentTime = 0;
    audio.volume = volume;
    try {
      await audio.play();
      setPlaying(true);
      frameRef.current = requestAnimationFrame(tick);
    } catch {
      setPlaying(false);
    }
  };

  // Nouvelle musique ou nouvelle limite : on repart de zéro.
  useEffect(() => stop, [src, limit, stop]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const pct = (s: number) => `${Math.min(100, (s / scale) * 100)}%`;

  return (
    <div className="w-full rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-5 shadow-2xl shadow-black/50 sm:px-6">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={stop}
      />
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={stripAccents(playing ? "Arrêter" : "Écouter")}
          className="wd-btn-primary flex h-14 w-14 shrink-0 items-center justify-center rounded-full shadow-lg transition hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
        >
          {playing ? <FaPause className="h-5 w-5" aria-hidden /> : <FaPlay className="ml-1 h-5 w-5" aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-white/10">
            {/* Partie débloquée */}
            <div className="absolute inset-y-0 left-0 bg-white/20" style={{ width: pct(total) }} />
            {/* Lecture */}
            <div
              className="absolute inset-y-0 left-0 bg-[var(--acc-link,#a99bff)]"
              style={{ width: pct(position) }}
            />
            {limit !== null
              ? steps.slice(0, -1).map((s) => (
                  <span key={s} className="absolute inset-y-0 w-px bg-black/60" style={{ left: pct(s) }} aria-hidden />
                ))
              : null}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-gray-400">
            <span>{position.toFixed(1)} s</span>
            <span>{stripAccents(limit === null ? "Extrait complet" : `${limit} s débloquée${limit > 1 ? "s" : ""}`)}</span>
          </div>
        </div>
      </div>
      <label className="mt-3 flex items-center gap-2 text-gray-400">
        <FaVolumeUp className="h-4 w-4 shrink-0" aria-hidden />
        <span className="sr-only">Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          className="h-1 w-32 accent-[var(--acc-link,#a99bff)]"
        />
      </label>
    </div>
  );
}

interface MusicGuessBoardProps {
  universeId: string;
  /** URL de l'extrait par id de personnage (seuls ceux-là peuvent être à deviner). */
  tracks: Record<string, string>;
  modes?: GameModes | null;
}

export function MusicGuessBoard({ universeId, tracks, modes }: MusicGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(() => playableCharacters.filter((c) => Boolean(tracks[c.id])), [playableCharacters, tracks]);
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => Boolean(tracks[c.id])).map((c) => c.id),
    [dailyPoolCharacters, tracks]
  );

  // Si toutes les musiques sont celles d'un même rôle (ex. les tueurs de DBD), on ne propose que ce rôle.
  const guessRole = useMemo(() => {
    const roles = new Set(characters.filter((c) => tracks[c.id]).map((c) => String(c.role ?? "")));
    if (roles.size !== 1) return undefined;
    const [role] = [...roles];
    return role || undefined;
  }, [characters, tracks]);

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<MusicGameState>({
    kind: "musique",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], skips: 0, won: false, gaveUp: false }),
    isValid: (s) => Boolean(tracks[s.targetId]) && typeof s.skips === "number",
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length + s.skips,
  });
  const guessOptions = useMemo(() => {
    if (!guessRole) return undefined;
    const pool = daily?.mode === "daily" ? dailyPoolCharacters : playableCharacters;
    return pool.filter((c) => String(c.role ?? "") === guessRole);
  }, [guessRole, daily?.mode, dailyPoolCharacters, playableCharacters]);

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const imageSrc = useCharacterImage(universeId, target?.id);

  const finished = Boolean(state?.won || state?.gaveUp);
  const step = state ? Math.min(wrongCount(state), CLIP_STEPS.length - 1) : 0;
  const limit = finished ? null : CLIP_STEPS[step];
  const canListenMore = !finished && step < CLIP_STEPS.length - 1;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: MusicGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleSkip = () => {
    if (!state || !canListenMore) return;
    update({ ...state, skips: state.skips + 1 });
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucune musique disponible." : "Chargement…")}
      </p>
    );
  }

  const attempts = state.guessIds.length + state.skips;

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{attempts}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : stripAccents("À qui est cette musique de terreur ?")}
        </span>
      </div>

      <div className="flex w-full max-w-xl flex-col items-center gap-2">
        <AudioClipPlayer
          src={tracks[state.targetId]}
          limit={limit}
          barSeconds={CLIP_STEPS[CLIP_STEPS.length - 1]}
          steps={CLIP_STEPS}
        />
        {canListenMore ? (
          <Button type="button" variant="secondary" size="sm" onClick={handleSkip}>
            <span className="inline-flex items-center gap-2">
              <FaForward className="h-3.5 w-3.5" aria-hidden />
              {stripAccents(`Écouter plus (+${CLIP_STEPS[step + 1] - CLIP_STEPS[step]} s)`)}
            </span>
          </Button>
        ) : null}
      </div>

      {finished ? (
        <div
          className="relative aspect-square w-40 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-xl shadow-black/50 sm:w-48"
          role="img"
          aria-label={stripAccents(target.name)}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt=""
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-cover object-top"
            />
          ) : null}
        </div>
      ) : null}

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch
            universeId={universeId}
            onSubmit={handleGuess}
            guessedIds={state.guessIds}
            options={guessOptions}
            size="lg"
            className="w-full"
          />
          <Button type="button" variant="ghost" size="sm" onClick={handleGiveUp}>
            <span className="inline-flex items-center gap-2">
              <FaFlag className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Abandonner")}
            </span>
          </Button>
        </div>
      )}

      {state.guessIds.length > 0 ? (
        <ul className="flex w-full max-w-md flex-col gap-2" aria-label={stripAccents("Propositions")}>
          {state.guessIds.map((id) => {
            const c = byId.get(id);
            if (!c) return null;
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <CharacterAvatar character={c} size="sm" />
                <span className="font-medium text-white">{stripAccents(c.name)}</span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal
        isOpen={Boolean(state.won && !victoryDismissed)}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center">
            {stripAccents(`Tu as trouvé ${target.name} en ${attempts} essai${attempts > 1 ? "s" : ""} !`)}
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
