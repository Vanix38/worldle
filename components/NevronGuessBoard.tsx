"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag, FaLock } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { nevronImageSrc } from "@/types/nevrons";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { filterPlayableCharacters } from "@/lib/spoiler-progress";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-nevron";

/**
 * Indices débloqués après N mauvaises réponses (l'image, elle, reste nette du début à la fin).
 */
const CLUES: { after: number; label: string; value: (n: Character) => string }[] = [
  { after: 3, label: "1ʳᵉ apparition", value: (n) => String(n.firstAppearance ?? "?") },
  {
    after: 6,
    label: "Faiblesse",
    value: (n) => (Array.isArray(n.weakness) ? n.weakness.join(", ") : String(n.weakness ?? "Aucune")),
  },
  { after: 9, label: "Rôle", value: (n) => String(n.hint1 ?? "?") },
];

interface NevronGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

function NevronThumb({ universeId, id, className = "h-10 w-10" }: { universeId: string; id: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={nevronImageSrc(universeId, id)}
      alt=""
      draggable={false}
      className={`${className} shrink-0 rounded-md border border-white/15 bg-black/20 object-contain`}
    />
  );
}

interface NevronGuessBoardProps {
  universeId: string;
  nevrons: Character[];
  modes?: GameModes | null;
}

/** Mode « Nevrons » : l'image du monstre est montrée telle quelle, il faut trouver son nom. */
export function NevronGuessBoard({ universeId, nevrons, modes }: NevronGuessBoardProps) {
  const { progressField, selection, difficultyConfig, maxDifficulty, hydrated, filterDailyPool } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  /** Mêmes réglages que le jeu de base : zones vues (« Qu'as-tu déjà vu ? ») et difficulté max. */
  const candidates = useMemo(() => {
    if (!hydrated || (progressField && selection === null)) return nevrons;
    return filterPlayableCharacters(nevrons, progressField, selection ?? { mode: "all" }, difficultyConfig, maxDifficulty);
  }, [nevrons, hydrated, progressField, selection, difficultyConfig, maxDifficulty]);

  const rankingIds = useMemo(() => nevrons.map((n) => n.id), [nevrons]);
  const candidateIds = useMemo(() => candidates.map((n) => n.id), [candidates]);
  const dailyCandidateIds = useMemo(() => filterDailyPool(nevrons).map((n) => n.id), [filterDailyPool, nevrons]);
  const { state, update, newGame, daily } = useDailyGame<NevronGameState>({
    kind: "nevron",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(nevrons.map((n) => [n.id, n])), [nevrons]);
  /** Recherche sur tous les monstres (nom VF + nom anglais en alias), sans vignettes : elles donneraient la réponse. */
  const options = useMemo<Character[]>(
    () => nevrons.map((n) => ({ id: n.id, name: n.name, aliases: n.aliases })),
    [nevrons]
  );

  const target = state ? byId.get(state.targetId) : undefined;
  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);

  const handleGuess = (guess: Character) => {
    if (!state || finished) return;
    const next: NevronGameState = {
      ...state,
      guessIds: [guess.id, ...state.guessIds],
      won: guess.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun Nevron jouable avec ces réglages." : "Chargement…")}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("Quel est ce Nevron ? Des indices se débloquent au fil des erreurs.")}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">{finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}</span>
      </div>

      <div
        className="wd-panel relative aspect-square w-full max-w-[18rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900/60 shadow-2xl shadow-black/40 sm:max-w-[22rem]"
        role="img"
        aria-label={stripAccents(finished ? target.name : "Nevron à deviner")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={nevronImageSrc(universeId, target.id)}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full select-none object-contain p-3"
        />
      </div>

      <ul className="grid w-full max-w-md gap-1.5" aria-label={stripAccents("Indices")}>
        {CLUES.map((clue) => {
          const open = finished || wrongCount >= clue.after;
          const left = clue.after - wrongCount;
          return (
            <li
              key={clue.label}
              className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-1.5 text-sm ${
                open ? "border-white/20 bg-white/10 text-gray-100" : "border-white/10 bg-black/20 text-gray-400"
              }`}
            >
              <span className="font-semibold">{stripAccents(clue.label)}</span>
              {open ? (
                <span className="text-right">{stripAccents(clue.value(target))}</span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs">
                  <FaLock className="h-3 w-3" aria-hidden />
                  {stripAccents(`dans ${left} essai${left > 1 ? "s" : ""}`)}
                </span>
              )}
            </li>
          );
        })}
      </ul>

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
            options={options}
            noun="Nevron"
            placeholder="Quel Nevron cherches-tu ?"
            hideSuggestionAvatars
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
            const n = byId.get(id);
            if (!n) return null;
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <NevronThumb universeId={universeId} id={n.id} />
                {/* text-rose/emerald-50 (pas text-white) : reste clair aussi dans le skin clair de Clair Obscur. */}
                <span className={`font-medium ${ok ? "text-emerald-50" : "text-rose-50"}`}>{stripAccents(n.name)}</span>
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
          <div className="flex justify-center">
            <NevronThumb universeId={universeId} id={target.id} className="h-24 w-24" />
          </div>
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
            )}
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
