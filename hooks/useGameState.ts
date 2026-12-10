"use client";

import { useCallback, useMemo } from "react";
import type { GameState, Character } from "@/types/game";
import type { UniverseId } from "@/types/game";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { getFeedback } from "@/lib/compare";
import type { AttributeFeedback } from "@/types/game";
import { useDailyGame } from "@/hooks/useDailyGame";

/** Parties infinies, par univers (le défi du jour est sous `${STORAGE_KEY}-daily`). */
const STORAGE_KEY = "worlddle-game-v2";

function getCharacterById(characters: Character[], id: string): Character | undefined {
  return characters.find((c) => c.id === id);
}

export interface GuessRowData {
  character: Character;
  feedback: AttributeFeedback[];
}

export function useGameState(universeId: UniverseId) {
  const { schema, characters: allCharacters } = useUniverseData();
  // Valeurs ramenées à la progression du joueur (ex. Ace « Vivant » avant Marineford).
  const {
    playableCharacters,
    spoilerSafeCharacters,
    dailyCharacters,
    dailyPoolCharacters,
    hydrated: spoilerHydrated,
  } = useSpoilerProgress();

  const rankingIds = useMemo(() => allCharacters.map((c) => c.id), [allCharacters]);
  const candidateIds = useMemo(() => playableCharacters.map((c) => c.id), [playableCharacters]);
  const dailyCandidateIds = useMemo(() => dailyPoolCharacters.map((c) => c.id), [dailyPoolCharacters]);

  const { state, update, newGame, daily } = useDailyGame<GameState>({
    kind: "dle",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: spoilerHydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ universeId, targetId, guesses: [], won: false }),
    isFinished: (s) => s.won || Boolean(s.gaveUp),
    isWon: (s) => s.won,
    getAttempts: (s) => s.guesses.length,
  });

  // Défi du jour : valeurs sans spoiler communes à tous ; mode infini : selon la progression du joueur.
  const characters = daily?.mode === "daily" ? dailyCharacters : spoilerSafeCharacters;
  const target = state ? getCharacterById(characters, state.targetId) : undefined;

  const guessRows: GuessRowData[] = [];
  if (state && target && schema.length) {
    for (const charId of state.guesses) {
      const character = getCharacterById(characters, charId);
      if (character) {
        guessRows.push({
          character,
          feedback: getFeedback(character, target, schema),
        });
      }
    }
  }

  const submitGuess = useCallback(
    (character: Character) => {
      if (!state || state.won || state.gaveUp || !target) return;
      if (state.guesses.includes(character.id)) return;
      update({
        ...state,
        guesses: [...state.guesses, character.id],
        won: character.id === state.targetId,
      });
    },
    [state, target, update]
  );

  /** Abandon : en mode infini on enchaîne sur une nouvelle partie, le défi du jour reste révélé. */
  const giveUp = useCallback(() => {
    if (!state || state.won || state.gaveUp) return;
    if (daily?.mode === "daily") update({ ...state, gaveUp: true });
    else newGame(state.targetId);
  }, [state, daily?.mode, update, newGame]);

  const startNewGame = useCallback(() => newGame(state?.targetId), [newGame, state?.targetId]);

  return {
    state,
    target,
    guessRows,
    schema,
    submitGuess,
    startNewGame,
    giveUp,
    daily,
  };
}
