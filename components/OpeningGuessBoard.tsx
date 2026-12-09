"use client";

import { useEffect, useMemo, useState } from "react";
import { FaArrowDown, FaArrowUp, FaCheck, FaFlag, FaForward } from "react-icons/fa";
import type { GameModes } from "@/types/game-modes";
import type { OpeningAnswer, OpeningTrack } from "@/lib/universes-data";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AudioClipPlayer, CLIP_STEPS } from "@/components/MusicGuessBoard";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-opening";
/** Après ce nombre d'erreurs, on affiche le numéro du générique (« Opening 12 »). */
const NUMBER_HINT_AFTER = 3;

interface OpeningGameState {
  targetId: string;
  /** Réponses proposées (labels d'arc / de saison), la plus récente en premier. */
  guesses: string[];
  skips: number;
  won: boolean;
  gaveUp: boolean;
}

function wrongCount(s: OpeningGameState): number {
  return (s.won ? s.guesses.length - 1 : s.guesses.length) + s.skips;
}

interface OpeningGuessBoardProps {
  universeId: string;
  answerLabel: string;
  note?: string;
  answers: OpeningAnswer[];
  tracks: OpeningTrack[];
  modes?: GameModes | null;
}

export function OpeningGuessBoard({ universeId, answerLabel, note, answers, tracks, modes }: OpeningGuessBoardProps) {
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const byId = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);
  const answerIndex = useMemo(() => new Map(answers.map((a, i) => [a.label, i])), [answers]);
  const trackIds = useMemo(() => tracks.map((t) => t.id), [tracks]);

  const { state, update, newGame, daily } = useDailyGame<OpeningGameState>({
    kind: "opening",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: true,
    rankingIds: trackIds,
    candidateIds: trackIds,
    create: (targetId) => ({ targetId, guesses: [], skips: 0, won: false, gaveUp: false }),
    isValid: (s) => byId.has(s.targetId) && Array.isArray(s.guesses),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guesses.length + s.skips,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const target = state ? byId.get(state.targetId) : undefined;
  const finished = Boolean(state?.won || state?.gaveUp);
  const wrong = state ? wrongCount(state) : 0;
  const step = Math.min(wrong, CLIP_STEPS.length - 1);
  const limit = finished ? null : CLIP_STEPS[step];
  const canListenMore = !finished && step < CLIP_STEPS.length - 1;

  // Position des bonnes réponses dans l'ordre chronologique, pour les flèches.
  const acceptedRange = useMemo(() => {
    if (!target) return null;
    const idx = target.accepted.map((l) => answerIndex.get(l)).filter((i): i is number => i !== undefined);
    return idx.length ? { min: Math.min(...idx), max: Math.max(...idx) } : null;
  }, [target, answerIndex]);

  const direction = (label: string): "ok" | "later" | "earlier" | null => {
    if (!target) return null;
    if (target.accepted.includes(label)) return "ok";
    const i = answerIndex.get(label);
    if (i === undefined || !acceptedRange) return null;
    return i < acceptedRange.min ? "later" : "earlier";
  };

  const groups = useMemo(() => {
    const out: { group: string | null; items: OpeningAnswer[] }[] = [];
    for (const a of answers) {
      const g = a.group ?? null;
      const last = out[out.length - 1];
      if (last && last.group === g) last.items.push(a);
      else out.push({ group: g, items: [a] });
    }
    return out;
  }, [answers]);

  const handleGuess = (label: string) => {
    if (!state || !target || finished || state.guesses.includes(label)) return;
    const won = target.accepted.includes(label);
    update({ ...state, guesses: [label, ...state.guesses], won });
    if (won) setVictoryDismissed(false);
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
        {stripAccents(tracks.length === 0 ? "Aucun générique disponible." : "Chargement…")}
      </p>
    );
  }

  const attempts = state.guesses.length + state.skips;
  const question = answerLabel === "saison" ? "De quelle saison vient ce générique ?" : "De quel arc vient ce générique ?";
  const showNumber = finished || wrong >= NUMBER_HINT_AFTER;

  return (
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{attempts}</strong>
        </span>
        <span className="text-right">
          {finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : stripAccents(question)}
        </span>
      </div>
      {note && !finished ? <p className="-mt-3 max-w-xl text-center text-xs text-gray-400">{stripAccents(note)}</p> : null}

      <div className="flex w-full max-w-xl flex-col items-center gap-2">
        <AudioClipPlayer src={target.src} limit={limit} barSeconds={CLIP_STEPS[CLIP_STEPS.length - 1]} steps={CLIP_STEPS} />
        {canListenMore ? (
          <Button type="button" variant="secondary" size="sm" onClick={handleSkip}>
            <span className="inline-flex items-center gap-2">
              <FaForward className="h-3.5 w-3.5" aria-hidden />
              {stripAccents(`Écouter plus (+${CLIP_STEPS[step + 1] - CLIP_STEPS[step]} s)`)}
            </span>
          </Button>
        ) : null}
        {!finished ? (
          <p className="text-xs text-gray-400">
            {showNumber
              ? stripAccents(`Indice : ${target.label}`)
              : stripAccents(`Indice (numéro du générique) dans ${NUMBER_HINT_AFTER - wrong} erreur${NUMBER_HINT_AFTER - wrong > 1 ? "s" : ""}`)}
          </p>
        ) : null}
      </div>

      {finished ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">
              {stripAccents(target.label)} · « {target.title} »
            </strong>
          </p>
          <p className="text-sm text-gray-300">
            {stripAccents(target.accepted.length > 1 ? "Arcs couverts : " : answerLabel === "saison" ? "Saison : " : "Arc : ")}
            <strong className="text-white">{stripAccents(target.accepted.join(", "))}</strong>
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      ) : null}

      <div className="flex w-full max-w-2xl flex-col gap-3">
        {groups.map(({ group, items }) => (
          <div key={group ?? "_"} className="flex flex-col gap-1.5">
            {group ? <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{stripAccents(group)}</p> : null}
            <div className="flex flex-wrap gap-1.5">
              {items.map((a) => {
                const guessed = state.guesses.includes(a.label);
                const reveal = finished && target.accepted.includes(a.label);
                const dir = guessed || reveal ? direction(a.label) : null;
                const cls =
                  dir === "ok"
                    ? "border-emerald-400 bg-emerald-900/60 text-white"
                    : dir
                      ? "border-red-400/60 bg-red-950/60 text-gray-300"
                      : "border-white/15 bg-gray-950/70 text-gray-100 hover:border-white/40 hover:bg-gray-900";
                return (
                  <button
                    key={a.label}
                    type="button"
                    disabled={finished || guessed}
                    onClick={() => handleGuess(a.label)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 disabled:cursor-default ${cls}`}
                  >
                    {dir === "ok" ? <FaCheck className="h-3 w-3" aria-hidden /> : null}
                    {dir === "later" ? <FaArrowDown className="h-3 w-3" aria-label={stripAccents("plus tard")} /> : null}
                    {dir === "earlier" ? <FaArrowUp className="h-3 w-3" aria-label={stripAccents("plus tôt")} /> : null}
                    {stripAccents(a.label)}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {!finished ? (
          <p className="text-center text-xs text-gray-400">
            {stripAccents(
              answerLabel === "saison"
                ? "Flèche ↓ : le générique vient d'une saison plus tardive ; ↑ : plus tôt."
                : "Flèche ↓ : le générique vient d'un arc plus tardif ; ↑ : plus tôt.",
            )}
          </p>
        ) : null}
      </div>

      {!finished ? (
        <Button type="button" variant="ghost" size="sm" onClick={handleGiveUp}>
          <span className="inline-flex items-center gap-2">
            <FaFlag className="h-3.5 w-3.5" aria-hidden />
            {stripAccents("Abandonner")}
          </span>
        </Button>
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
            {stripAccents(`${target.label} · « ${target.title} » trouvé en ${attempts} essai${attempts > 1 ? "s" : ""} !`)}
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
