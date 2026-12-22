"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { RevealData, RevealKind } from "@/types/reveal";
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

interface RevealGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface RevealGuessBoardProps {
  kind: RevealKind;
  universeId: string;
  data: RevealData;
  modes?: GameModes | null;
}

/**
 * Modes à indices successifs (« Crescendo », « Parcours », « Équipe », « Journal du boss ») : deviner
 * le personnage à partir d'une liste d'indices. Un au départ, un de plus à chaque mauvaise réponse.
 */
export function RevealGuessBoard({ kind, universeId, data, modes }: RevealGuessBoardProps) {
  const clues = data.entries;
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(() => playableCharacters.filter((c) => clues[c.id]?.length), [playableCharacters, clues]);
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => clues[c.id]?.length).map((c) => c.id),
    [dailyPoolCharacters, clues]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<RevealGameState>({
    kind,
    themeId: universeId,
    storageKey: `worlddle-${kind}`,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => Boolean(clues[s.targetId]?.length),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const targetImage = useCharacterImage(universeId, target?.id);

  const finished = Boolean(state?.won || state?.gaveUp);
  const clueList = (state && clues[state.targetId]) || [];
  /** Bonne réponse : la cible, ou un personnage qui a exactement les mêmes indices. */
  const isRight = (id: string) =>
    Boolean(state && (id === state.targetId || data.accept?.[state.targetId]?.includes(id)));
  const wrongGuesses = state ? state.guessIds.filter((id) => !isRight(id)).length : 0;
  const used = Math.min(clueList.length, 1 + wrongGuesses);
  const revealed = finished ? clueList.length : used;
  const shownClues = data.compact ? clueList.slice(0, revealed) : clueList;
  const hiddenCount = clueList.length - shownClues.length;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: RevealGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: isRight(character.id),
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
        {stripAccents(hydrated && candidates.length === 0 ? "Personne à deviner avec tes réglages." : "Chargement…")}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents(data.question)}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : revealed < clueList.length
              ? stripAccents(data.progress ?? "Un indice de plus à chaque erreur")
              : stripAccents("Tous les indices sont révélés")}
        </span>
      </div>

      <ol
        className="flex w-full max-w-xl flex-col gap-2 rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-5 shadow-2xl shadow-black/50 sm:px-6"
        aria-label={stripAccents("Indices")}
      >
        {shownClues.map((c, i) => {
          const visible = i < revealed;
          const left = i - wrongGuesses;
          return (
            <li
              key={i}
              className={`flex ${c.image ? "items-center" : "items-baseline"} gap-3 rounded-xl border px-3 py-2 transition ${
                visible ? "border-white/20 bg-white/5" : "border-dashed border-white/15"
              }`}
            >
              <span className="w-20 shrink-0 text-right text-xs uppercase tracking-wide text-gray-400">
                {visible || !c.image ? stripAccents(c.label ?? `Indice ${i + 1}`) : null}
              </span>
              {visible && c.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.image} alt="" draggable={false} className="h-14 w-14 shrink-0 select-none object-contain sm:h-16 sm:w-16" />
              ) : null}
              {visible ? (
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-white sm:text-lg">{stripAccents(c.text)}</span>
                  {c.note ? <span className="block text-sm text-gray-300">{stripAccents(c.note)}</span> : null}
                </span>
              ) : (
                <span className="text-sm text-gray-500">{stripAccents(`Dans ${left} erreur${left > 1 ? "s" : ""}`)}</span>
              )}
            </li>
          );
        })}
        {hiddenCount > 0 ? (
          <li className="rounded-xl border border-dashed border-white/15 px-3 py-2 text-center text-sm text-gray-400">
            {stripAccents(`Encore ${hiddenCount} indice${hiddenCount > 1 ? "s" : ""}`)}
          </li>
        ) : null}
      </ol>

      {finished ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <div
            className="relative aspect-square w-40 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-xl shadow-black/50 sm:w-48"
            role="img"
            aria-label={stripAccents(target.name)}
          >
            {targetImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={targetImage}
                alt=""
                draggable={false}
                className="pointer-events-none h-full w-full select-none object-cover object-top"
              />
            ) : null}
          </div>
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
            const ok = isRight(id);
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
            {stripAccents(
              `${target.name} trouvé en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} et ${used} indice${used > 1 ? "s" : ""} !`
            )}
          </p>
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
