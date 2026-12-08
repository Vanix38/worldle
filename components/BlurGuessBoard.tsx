"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaFlag, FaRedo } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

/** Flou (px) selon le nombre de mauvaises réponses ; au-delà de la liste, image nette. */
export const BLUR_STEPS = [30, 24, 19, 15, 12, 9, 7, 5, 3, 2, 1];

const STORAGE_KEY = "worlddle-flou";

interface BlurGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

function loadState(universeId: string): BlurGameState | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, BlurGameState>;
    return all[universeId] ?? null;
  } catch {
    return null;
  }
}

function saveState(universeId: string, state: BlurGameState) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, BlurGameState>;
    all[universeId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

interface BlurGuessBoardProps {
  universeId: string;
  /** Ids des persos qui ont une image (seuls ceux-là peuvent être à deviner). */
  imageIds: string[];
  modes?: GameModes | null;
}

export function BlurGuessBoard({ universeId, imageIds, modes }: BlurGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  const [state, setState] = useState<BlurGameState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);

  const candidates = useMemo(() => {
    const withImage = new Set(imageIds);
    return playableCharacters.filter((c) => withImage.has(c.id));
  }, [playableCharacters, imageIds]);

  const newGame = useCallback(
    (previousId?: string) => {
      if (candidates.length === 0) return;
      const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== previousId) : candidates;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const next: BlurGameState = { targetId: target.id, guessIds: [], won: false, gaveUp: false };
      setState(next);
      setVictoryDismissed(false);
      saveState(universeId, next);
    },
    [candidates, universeId]
  );

  useEffect(() => {
    if (!hydrated || state) return;
    const saved = loadState(universeId);
    if (saved && candidates.some((c) => c.id === saved.targetId)) setState(saved);
    else newGame();
  }, [hydrated, state, universeId, candidates, newGame]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const imageSrc = useCharacterImage(universeId, target?.id);

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const blur = finished ? 0 : BLUR_STEPS[wrongCount] ?? 0;
  const clearAfter = Math.max(0, BLUR_STEPS.length - wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: BlurGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    setState(next);
    saveState(universeId, next);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    setState(next);
    saveState(universeId, next);
  };

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun personnage avec une image." : "Chargement…")}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : clearAfter > 0
              ? stripAccents(`Image nette dans ${clearAfter} essai${clearAfter > 1 ? "s" : ""}`)
              : stripAccents("Image nette")}
        </span>
      </div>

      <div
        className="relative aspect-square w-full max-w-[18rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50 sm:max-w-[22rem]"
        role="img"
        aria-label={stripAccents(finished ? target.name : "Image floutée du personnage à deviner")}
      >
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt=""
            draggable={false}
            className="pointer-events-none h-full w-full select-none object-cover object-top transition-[filter] duration-700 ease-out"
            style={{ filter: `blur(${blur}px)`, transform: blur > 0 ? "scale(1.12)" : undefined }}
          />
        ) : null}
        {!finished ? (
          <div
            className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40"
            aria-hidden
          >
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / BLUR_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          <Button type="button" variant="primary" onClick={() => newGame(target.id)}>
            <span className="inline-flex items-center gap-2">
              <FaRedo className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Nouvelle partie")}
            </span>
          </Button>
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch
            universeId={universeId}
            onSubmit={handleGuess}
            guessedIds={state.guessIds}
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
            {stripAccents(
              `Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
            )}
          </p>
          <Button
            type="button"
            variant="primary"
            className="w-full"
            onClick={() => newGame(target.id)}
          >
            {stripAccents("Nouvelle partie")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
