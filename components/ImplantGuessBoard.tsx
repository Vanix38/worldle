"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag, FaMicrochip } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { ImplantModeData } from "@/types/implants";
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

const STORAGE_KEY = "worlddle-implant";

interface ImplantGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

function fieldText(value: unknown): string {
  if (Array.isArray(value)) return value.filter((v) => typeof v === "string").join(", ");
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

interface ImplantGuessBoardProps {
  universeId: string;
  implants: ImplantModeData;
  modes?: GameModes | null;
}

/**
 * Mode « Implant » : la fiche du charcudoc liste les implants du perso à deviner ; chaque
 * erreur révèle un indice de plus (rôle, faction...). Chaque proposition montre ses propres
 * implants, en vert ceux qu'elle a en commun avec la cible.
 */
export function ImplantGuessBoard({ universeId, implants: data, modes }: ImplantGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const { implants, hints } = data;
  const targetSet = useMemo(() => new Set(data.targetIds), [data.targetIds]);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => targetSet.has(c.id)),
    [playableCharacters, targetSet]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => targetSet.has(c.id)).map((c) => c.id),
    [dailyPoolCharacters, targetSet]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<ImplantGameState>({
    kind: "implant",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => targetSet.has(s.targetId),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const targetImplants = state ? implants[state.targetId] ?? [] : [];

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const shownHints = finished ? hints.length : Math.min(hints.length, wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: ImplantGameState = {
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

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun perso disponible." : "Chargement…")}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("Fiche du charcudoc : à qui appartiennent ces implants ? Chaque erreur révèle un indice.")}
      </p>

      <section
        className="w-full max-w-md rounded-2xl border-2 border-white/15 bg-gray-950/80 p-4 shadow-2xl shadow-black/50"
        aria-label={stripAccents("Fiche du charcudoc")}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--acc-link,#a99bff)]">
            {stripAccents("Fiche patient")}
          </h2>
          <span className="text-xs text-gray-400">
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
        </div>

        {finished ? (
          <div className="mb-4 flex items-center gap-3">
            <CharacterAvatar character={target} size="lg" />
            <p className="text-lg text-gray-200">
              {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
              <strong className="text-white">{stripAccents(target.name)}</strong>
            </p>
          </div>
        ) : null}

        <p className="mb-2 text-xs uppercase tracking-wider text-gray-400">
          {stripAccents(targetImplants.length > 1 ? `Implants (${targetImplants.length})` : "Implant")}
        </p>
        <ul className="mb-4 flex flex-wrap gap-2">
          {targetImplants.map((name) => (
            <li
              key={name}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--acc-link,#a99bff)] bg-white/10 px-3 py-1 text-sm font-medium text-white"
            >
              <FaMicrochip className="h-3.5 w-3.5 text-[var(--acc-link,#a99bff)]" aria-hidden />
              {stripAccents(name)}
            </li>
          ))}
        </ul>

        <dl className="flex flex-col gap-1.5 text-sm">
          {hints.map((hint, i) => {
            const shown = i < shownHints;
            const left = i + 1 - wrongCount;
            return (
              <div
                key={hint.key}
                className="flex items-baseline justify-between gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5"
              >
                <dt className="shrink-0 text-gray-400">{stripAccents(hint.label)}</dt>
                <dd className={`text-right ${shown ? "font-semibold text-white" : "text-gray-500"}`}>
                  {shown ? (
                    stripAccents(fieldText(target[hint.key]) || "?")
                  ) : (
                    stripAccents(`dans ${left} essai${left > 1 ? "s" : ""}`)
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      {finished ? (
        <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
      ) : (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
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
            const own = implants[id] ?? [];
            return (
              <li
                key={id}
                className={`flex flex-col gap-2 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <div className="flex items-center gap-3">
                  <CharacterAvatar character={c} size="sm" />
                  <span className="font-medium text-white">{stripAccents(c.name)}</span>
                </div>
                {!ok ? (
                  <div className="flex flex-wrap gap-1.5" aria-label={stripAccents("Ses implants")}>
                    {own.length === 0 ? (
                      <span className="text-xs text-gray-400">{stripAccents("Aucun implant connu")}</span>
                    ) : (
                      // En vert : implants en commun avec la cible.
                      own.map((name) => (
                        <span
                          key={name}
                          className={`rounded-full border px-2 py-0.5 text-xs ${
                            targetImplants.includes(name)
                              ? "border-emerald-400 bg-emerald-700/60 text-white"
                              : "border-white/15 bg-black/30 text-gray-400"
                          }`}
                        >
                          {stripAccents(name)}
                        </span>
                      ))
                    )}
                  </div>
                ) : null}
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
              `Tu as reconnu ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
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
