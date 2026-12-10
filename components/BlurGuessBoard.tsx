"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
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
import { PixelatedImage } from "@/components/PixelatedImage";
import { arenaImageSrc, type BossArena } from "@/types/arenas";

/**
 * Nombre de « gros pixels » sur la largeur de l'image selon le nombre de mauvaises réponses ;
 * au-delà de la liste, image nette.
 */
export const PIXEL_STEPS = [5, 6, 8, 10, 12, 15, 19, 24, 32, 44, 64];

const STORAGE_KEY = "worlddle-flou";
const ARENA_STORAGE_KEY = "worlddle-arene";

interface BlurGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface BlurGuessBoardProps {
  universeId: string;
  /** Ids des persos qui ont une image (seuls ceux-là peuvent être à deviner). */
  imageIds: string[];
  modes?: GameModes | null;
  /**
   * Mode « Arène » : l'image à deviner est l'arène du boss (data/arenas), pas son portrait.
   * Seuls les boss de cette liste peuvent être à deviner.
   */
  arenas?: BossArena[];
}

export function BlurGuessBoard({ universeId, imageIds, modes, arenas }: BlurGuessBoardProps) {
  const isArena = Boolean(arenas);
  const arenaById = useMemo(() => new Map((arenas ?? []).map((a) => [a.characterId, a])), [arenas]);
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(() => {
    const withImage = new Set(imageIds);
    return playableCharacters.filter((c) => withImage.has(c.id));
  }, [playableCharacters, imageIds]);
  const dailyCandidateIds = useMemo(() => {
    const withImage = new Set(imageIds);
    return dailyPoolCharacters.filter((c) => withImage.has(c.id)).map((c) => c.id);
  }, [dailyPoolCharacters, imageIds]);

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<BlurGameState>({
    kind: isArena ? "arene" : "flou",
    themeId: universeId,
    storageKey: isArena ? ARENA_STORAGE_KEY : STORAGE_KEY,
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

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const portraitSrc = useCharacterImage(universeId, target?.id, !isArena);
  const imageSrc = isArena ? (target ? arenaImageSrc(universeId, target.id) : null) : portraitSrc;
  const arena = target ? arenaById.get(target.id) : undefined;

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const blocks = finished ? null : PIXEL_STEPS[wrongCount] ?? null;
  const clearAfter = Math.max(0, PIXEL_STEPS.length - wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: BlurGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    update(next);
  };

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(
          hydrated && candidates.length === 0
            ? isArena
              ? "Aucun boss jouable avec ces réglages."
              : "Aucun personnage avec une image."
            : "Chargement…"
        )}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      {isArena ? (
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents("Quel boss affronte-t-on dans cette arène ? Chaque erreur rend l'image plus nette.")}
        </p>
      ) : null}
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
        className={`relative w-full overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50 ${
          isArena ? "aspect-video max-w-2xl" : "aspect-square max-w-[18rem] sm:max-w-[22rem]"
        }`}
        role="img"
        aria-label={stripAccents(
          finished ? target.name : isArena ? "Image pixelisée de l'arène du boss à deviner" : "Image pixelisée du personnage à deviner"
        )}
      >
        {imageSrc ? <PixelatedImage src={imageSrc} blocks={blocks} aspect={isArena ? 16 / 9 : 1} /> : null}
        {!finished ? (
          <div
            className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40"
            aria-hidden
          >
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / PIXEL_STEPS.length) * 100)}%` }}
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
          {arena ? (
            <div className="flex items-center gap-3">
              <CharacterAvatar character={target} size="md" />
              <span className="text-sm text-gray-300">
                {stripAccents("Arène :")} <strong className="text-gray-100">{stripAccents(arena.place)}</strong>
              </span>
            </div>
          ) : null}
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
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
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
