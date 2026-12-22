"use client";

import { useEffect, useMemo, useState } from "react";
import { FaCalendarAlt, FaFilm, FaFlag, FaUserAlt } from "react-icons/fa";
import type { IconType } from "react-icons";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { posterImageSrc, posterTitleImageSrc } from "@/types/posters";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { filterPlayableCharacters } from "@/lib/spoiler-progress";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { PixelatedImage } from "@/components/PixelatedImage";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-affiche";

/** Format des affiches (largeur / hauteur). */
const POSTER_ASPECT = 2 / 3;

/**
 * Gros pixels sur la largeur de l'affiche selon le nombre de mauvaises réponses
 * (au-delà : dernière étape, encore un peu pixelisée ; nette à la fin de la partie).
 */
const PIXEL_STEPS = [9, 11, 13, 15, 18, 21, 25, 30, 36, 44, 55, 70];

/** Indices débloqués après N mauvaises réponses (icône grisée tant qu'il est verrouillé, pas de cadenas). */
const CLUES: { after: number; label: string; icon: IconType; value: (p: Character) => string }[] = [
  { after: 3, label: "Année", icon: FaCalendarAlt, value: (p) => String(p.year ?? "?") },
  { after: 6, label: "Format", icon: FaFilm, value: (p) => `${p.type ?? "?"} · ${p.franchise ?? "?"}` },
  { after: 9, label: "Personnage", icon: FaUserAlt, value: (p) => String(p.character ?? "?") },
];

interface PosterGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface PosterGuessBoardProps {
  universeId: string;
  posters: Character[];
  /** Dossier d'images des affiches s'il diffère de l'univers (sous-univers Marvel → marvel-cineverse). */
  imageUniverse?: string;
  modes?: GameModes | null;
}

/** Mode « Affiche » : l'affiche (sans texte) se dé-pixelise à chaque erreur, il faut trouver le film ou la série. */
export function PosterGuessBoard({ universeId, posters, imageUniverse, modes }: PosterGuessBoardProps) {
  const imagesId = imageUniverse ?? universeId;
  const { progressField, selection, difficultyConfig, maxDifficulty, hydrated, filterDailyPool } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  /** Mêmes réglages que le jeu de base : œuvres vues (« Qu'as-tu déjà vu ? ») et difficulté max. */
  const candidates = useMemo(() => {
    if (!hydrated || (progressField && selection === null)) return posters;
    return filterPlayableCharacters(posters, progressField, selection ?? { mode: "all" }, difficultyConfig, maxDifficulty);
  }, [posters, hydrated, progressField, selection, difficultyConfig, maxDifficulty]);

  const rankingIds = useMemo(() => posters.map((p) => p.id), [posters]);
  const candidateIds = useMemo(() => candidates.map((p) => p.id), [candidates]);
  const dailyCandidateIds = useMemo(() => filterDailyPool(posters).map((p) => p.id), [filterDailyPool, posters]);
  const { state, update, newGame, daily } = useDailyGame<PosterGameState>({
    kind: "affiche",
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

  const byId = useMemo(() => new Map(posters.map((p) => [p.id, p])), [posters]);
  /** Recherche sur tous les films et séries (titre VF + titres originaux en alias), sans vignettes. */
  const options = useMemo<Character[]>(
    () => posters.map((p) => ({ id: p.id, name: p.name, aliases: p.aliases })),
    [posters]
  );

  const target = state ? byId.get(state.targetId) : undefined;
  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const blocks = finished ? null : PIXEL_STEPS[Math.min(wrongCount, PIXEL_STEPS.length - 1)];

  const handleGuess = (guess: Character) => {
    if (!state || finished) return;
    const next: PosterGameState = {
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
        {stripAccents(hydrated && candidates.length === 0 ? "Aucune affiche jouable avec ces réglages." : "Chargement…")}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("De quel film ou de quelle série vient cette affiche ? Elle se précise à chaque erreur.")}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">{finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}</span>
      </div>

      <div
        className="wd-panel relative aspect-[2/3] w-full max-w-[15rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900/60 shadow-2xl shadow-black/40 sm:max-w-[18rem]"
        role="img"
        aria-label={stripAccents(finished ? `Affiche de ${target.name}` : "Affiche à deviner")}
      >
        {finished ? (
          // Avec la réponse : la vraie affiche française, titre compris.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={posterTitleImageSrc(imagesId, target.id)}
            alt=""
            draggable={false}
            className="pointer-events-none h-full w-full select-none object-cover"
          />
        ) : (
          <PixelatedImage src={posterImageSrc(imagesId, target.id)} blocks={blocks} aspect={POSTER_ASPECT} />
        )}
      </div>

      <ul className="grid w-full max-w-md grid-cols-3 gap-2" aria-label={stripAccents("Indices")}>
        {CLUES.map((clue) => {
          const open = finished || wrongCount >= clue.after;
          const left = clue.after - wrongCount;
          const Icon = clue.icon;
          return (
            <li
              key={clue.label}
              className={`flex min-h-[5.5rem] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-xs ${
                open ? "border-white/25 bg-white/10 text-gray-100" : "border-white/10 bg-black/25 text-gray-500"
              }`}
            >
              <Icon className={`h-4 w-4 ${open ? "text-[var(--acc-link)]" : "opacity-40"}`} aria-hidden />
              <span className="font-semibold">{stripAccents(clue.label)}</span>
              {open ? (
                <span className="text-sm leading-tight text-white">{stripAccents(clue.value(target))}</span>
              ) : (
                <span>{stripAccents(`${left} essai${left > 1 ? "s" : ""}`)}</span>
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
            noun="titre"
            placeholder="Quel film ou quelle série ?"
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
            const p = byId.get(id);
            if (!p) return null;
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <span className={`font-medium ${ok ? "text-emerald-50" : "text-rose-50"}`}>{stripAccents(p.name)}</span>
                <span className="shrink-0 text-xs text-gray-300">
                  {stripAccents(`${p.type ?? ""} · ${p.year ?? ""}`)}
                </span>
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={posterTitleImageSrc(imagesId, target.id)}
              alt=""
              draggable={false}
              className="h-48 w-32 rounded-lg border border-white/15 object-cover"
            />
          </div>
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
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
