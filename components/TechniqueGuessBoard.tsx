"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag, FaLightbulb } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { techniqueVideoSrc, type TechniqueData } from "@/types/techniques";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";
import { BlurredVideo } from "@/components/BlurredVideo";

/**
 * Flou (px pour 500 px de large) selon le nombre de mauvaises réponses ;
 * au-delà de la liste, vidéo nette.
 */
const BLUR_STEPS = [30, 24, 19, 15, 12, 9, 7, 5, 3.5, 2];

/** Le nom de la technique est donné en indice après ce nombre de mauvaises réponses. */
const HINT_AFTER = 5;

const STORAGE_KEY = "worlddle-technique";

interface TechniqueGameState {
  targetId: string;
  /** Fichier vidéo de la technique à deviner. */
  file: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

const pick = <T,>(list: T[], rand: () => number = Math.random): T => list[Math.floor(rand() * list.length)];

interface TechniqueGuessBoardProps {
  universeId: string;
  techniques: TechniqueData["characters"];
  modes?: GameModes | null;
}

export function TechniqueGuessBoard({ universeId, techniques, modes }: TechniqueGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (techniques[c.id]?.length ?? 0) > 0),
    [playableCharacters, techniques]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => (techniques[c.id]?.length ?? 0) > 0).map((c) => c.id),
    [dailyPoolCharacters, techniques]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<TechniqueGameState>({
    kind: "technique",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand) => ({
      targetId,
      file: pick(techniques[targetId], rand).file,
      guessIds: [],
      won: false,
      gaveUp: false,
    }),
    isValid: (s) => Boolean(techniques[s.targetId]?.some((t) => t.file === s.file)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const technique = state ? techniques[state.targetId]?.find((t) => t.file === state.file) : undefined;

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const blur = finished ? null : BLUR_STEPS[wrongCount] ?? null;
  const clearAfter = Math.max(0, BLUR_STEPS.length - wrongCount);
  const hintShown = finished || wrongCount >= HINT_AFTER;
  const hintIn = Math.max(0, HINT_AFTER - wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: TechniqueGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target || !technique) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucune technique disponible." : "Chargement…")}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("Qui utilise cette technique ?")}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : clearAfter > 0
              ? stripAccents(`Vidéo nette dans ${clearAfter} essai${clearAfter > 1 ? "s" : ""}`)
              : stripAccents("Vidéo nette")}
        </span>
      </div>

      <div
        className="relative aspect-video w-full max-w-xl overflow-hidden rounded-2xl border-2 border-white/15 bg-black shadow-2xl shadow-black/50"
        role="img"
        aria-label={stripAccents(
          finished ? `${technique.name}, ${target.name}` : "Vidéo floutée de la technique à deviner"
        )}
      >
        <BlurredVideo src={techniqueVideoSrc(universeId, technique.file)} blur={blur} />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / BLUR_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      <div
        className={`flex w-full max-w-xl items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
          hintShown ? "border-amber-300/50 bg-amber-950/40 text-amber-100" : "border-white/10 bg-gray-950/60 text-gray-400"
        }`}
      >
        <FaLightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden />
        {hintShown ? (
          <span>
            {stripAccents("Technique :")} <strong className="text-white">{stripAccents(technique.name)}</strong>
          </span>
        ) : (
          <span>{stripAccents(`Nom de la technique dans ${hintIn} essai${hintIn > 1 ? "s" : ""}`)}</span>
        )}
      </div>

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
          <p className="text-center text-sm text-gray-300">{stripAccents(technique.name)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
