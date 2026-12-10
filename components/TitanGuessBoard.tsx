"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { titanImageSrc, type TitanData, type TitanForm } from "@/types/titans";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { maxSeenProgressRank } from "@/lib/value-timeline";
import { rankInOrderedList } from "@/lib/orderLabelEquivalence";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

/**
 * Zoom sur le Titan selon le nombre de mauvaises réponses (4 = on voit 1/4 de la largeur
 * et de la hauteur) ; au-delà de la liste, image entière.
 */
export const ZOOM_STEPS = [4, 3.5, 3.1, 2.7, 2.4, 2.1, 1.85, 1.6, 1.4, 1.2];

const STORAGE_KEY = "worlddle-titan";

interface TitanGameState {
  targetId: string;
  /** Numéro de l'image de Titan (son nom est la question bonus). */
  formNum: number;
  /** Point zoomé, en fraction de la largeur / hauteur (reste fixe pendant le dézoom). */
  focusX: number;
  focusY: number;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
  /** Manche bonus après la victoire : nom du Titan proposé (une seule tentative). */
  bonusGuess?: string;
}

const pick = <T,>(list: T[], rand: () => number = Math.random): T => list[Math.floor(rand() * list.length)];
const between = (min: number, max: number, rand: () => number = Math.random) => min + rand() * (max - min);

interface TitanGuessBoardProps {
  universeId: string;
  titans: TitanData["characters"];
  modes?: GameModes | null;
}

export function TitanGuessBoard({ universeId, titans, modes }: TitanGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, dailyMaxProgressRank, hydrated, progressField, selection } =
    useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  /**
   * Images déjà vues par le joueur : l'épisode de l'image doit être atteint (un Titan peut
   * apparaître bien après le perso, ex. Armin en Titan Colossal).
   */
  const formsUpTo = useCallback(
    (maxRank: number | null) => {
      const seen = (f: TitanForm) =>
        maxRank === null ||
        !f.episode ||
        !progressField ||
        rankInOrderedList(f.episode, progressField.order, progressField.orderLabelEquivalence) <= maxRank;
      return Object.fromEntries(Object.entries(titans).map(([id, list]) => [id, list.filter(seen)]));
    },
    [titans, progressField]
  );
  const forms = useMemo(() => formsUpTo(maxSeenProgressRank(progressField, selection)), [formsUpTo, progressField, selection]);
  /** Défi du jour : images jusqu'à la limite sans spoiler commune à tous. */
  const dailyForms = useMemo(() => formsUpTo(dailyMaxProgressRank), [formsUpTo, dailyMaxProgressRank]);
  /** Noms de Titan proposés en bonus (tous ceux de l'univers). */
  const titanNames = useMemo(
    () => [...new Set(Object.values(titans).flat().map((f) => f.titan))].sort((a, b) => a.localeCompare(b, "fr")),
    [titans]
  );

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (forms[c.id]?.length ?? 0) > 0),
    [playableCharacters, forms]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => (dailyForms[c.id]?.length ?? 0) > 0).map((c) => c.id),
    [dailyPoolCharacters, dailyForms]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<TitanGameState>({
    kind: "titan",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand, mode) => ({
      targetId,
      formNum: pick((mode === "daily" ? dailyForms : forms)[targetId], rand).num,
      // Plutôt vers le centre et le haut : la tête du Titan.
      focusX: between(0.3, 0.7, rand),
      focusY: between(0.2, 0.6, rand),
      guessIds: [],
      won: false,
      gaveUp: false,
    }),
    isValid: (s) => Boolean(titans[s.targetId]?.some((x) => x.num === s.formNum)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const form = state ? titans[state.targetId]?.find((f) => f.num === state.formNum) : undefined;

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  /** Champion trouvé, apparence pas encore proposée. */
  const bonusPending = Boolean(state?.won && state.bonusGuess === undefined);
  const bonusOk = state?.bonusGuess !== undefined && state.bonusGuess === form?.titan;
  const bonusGuessName = state?.bonusGuess ?? "";
  const zoom = finished ? 1 : ZOOM_STEPS[wrongCount] ?? 1;
  const fullAfter = Math.max(0, ZOOM_STEPS.length - wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: TitanGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleBonus = (name: string) => {
    if (!state || !bonusPending) return;
    const next = { ...state, bonusGuess: name };
    update(next);
    setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    update(next);
  };

  if (!state || !target || !form) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun Titan disponible à ta progression." : "Chargement…")}
      </p>
    );
  }

  const bonusMissText = `Bonus raté : tu as dit ${bonusGuessName}`;

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("Qui se cache derrière ce Titan ? Chaque erreur dézoome l'image.")}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : fullAfter > 0
              ? stripAccents(`Image entière dans ${fullAfter} essai${fullAfter > 1 ? "s" : ""}`)
              : stripAccents("Image entière")}
        </span>
      </div>

      <div
        className="relative aspect-square w-full max-w-md overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50"
        role="img"
        aria-label={stripAccents(
          finished
            ? bonusPending
              ? target.name
              : `${form.titan}, ${target.name}`
            : "Morceau du Titan à deviner"
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={titanImageSrc(universeId, target.id, form.num)}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover transition-transform duration-700 ease-out"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: `${state.focusX * 100}% ${state.focusY * 100}%`,
          }}
        />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / ZOOM_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      {finished ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          {bonusPending ? (
            <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-white/10 bg-gray-950/70 px-4 py-3">
              <p className="text-center text-sm font-semibold text-gray-100">
                {stripAccents("Bonus : quel est ce Titan ?")}
              </p>
              <div
                className="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-3"
                role="group"
                aria-label={stripAccents("Titan")}
              >
                {titanNames.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleBonus(name)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs leading-tight text-gray-100 transition hover:border-[var(--acc-link,#a99bff)] hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--acc-link,#a99bff)]"
                  >
                    {stripAccents(name)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {state.won ? (
                <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
                  {stripAccents(bonusOk ? "Bonus réussi !" : bonusMissText)}
                </p>
              ) : null}
              <p className="text-center text-sm text-gray-300">{stripAccents(form.titan)}</p>
            </>
          )}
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
        isOpen={Boolean(state.won && state.bonusGuess !== undefined && !victoryDismissed)}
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
          <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
            {stripAccents(bonusOk ? "Bonus réussi : bon Titan !" : bonusMissText)}
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(form.titan)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
