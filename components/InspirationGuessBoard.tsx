"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { inspirationImageSrc, type InspirationClue, type InspirationEntry, type InspirationSettings } from "@/types/inspirations";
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

const STORAGE_KEY = "worlddle-inspiration";

/** Un indice de plus sur le perso à deviner toutes les 2 mauvaises réponses. */
const CLUE_STEP = 2;

interface InspirationGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface InspirationGuessBoardProps {
  universeId: string;
  entries: InspirationEntry[];
  settings?: InspirationSettings;
  /** Indices par id de perso à deviner. */
  clues: Record<string, InspirationClue[]>;
  modes?: GameModes | null;
}

/**
 * Mode « Inspiration » : on montre un perso d'une autre œuvre (ex. Superman) et il faut trouver
 * le perso de l'univers qui s'en inspire (Omni-Man). Indices sur la réponse au fil des erreurs.
 * Si le nom de la source donne la réponse (écrivains de Bungo Stray Dogs), il reste caché jusqu'à la fin.
 */
export function InspirationGuessBoard({ universeId, entries, settings, clues, modes }: InspirationGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const byTarget = useMemo(() => new Map(entries.map((e) => [e.characterId, e])), [entries]);
  const candidates = useMemo(
    () => playableCharacters.filter((c) => byTarget.has(c.id)),
    [playableCharacters, byTarget]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => byTarget.has(c.id)).map((c) => c.id),
    [dailyPoolCharacters, byTarget]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<InspirationGameState>({
    kind: "inspiration",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => byTarget.has(s.targetId),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const entry = state ? byTarget.get(state.targetId) : undefined;
  const targetImage = useCharacterImage(universeId, target?.id);

  const finished = Boolean(state?.won || state?.gaveUp);
  const sourceHidden = Boolean(settings?.hideSource) && !finished;
  const clueList = (state && clues[state.targetId]) || [];
  const wrongGuesses = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const revealed = finished ? clueList.length : Math.min(clueList.length, Math.floor(wrongGuesses / CLUE_STEP));

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: InspirationGameState = {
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

  if (!state || !target || !entry) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun personnage disponible à ta progression." : "Chargement…")}
      </p>
    );
  }

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents(settings?.question ?? "Quel personnage de la série s'inspire de celui-ci ?")}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : revealed < clueList.length
              ? stripAccents("Un indice toutes les 2 erreurs")
              : stripAccents("Tous les indices sont révélés")}
        </span>
      </div>

      <div className="flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-5 shadow-2xl shadow-black/50 sm:px-8 sm:py-6">
        <div className="relative flex h-72 w-full items-center justify-center overflow-hidden rounded-xl bg-black/60 sm:h-96">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={inspirationImageSrc(universeId, entry.characterId)}
            alt={stripAccents(sourceHidden ? "Portrait à identifier" : entry.source)}
            draggable={false}
            className="pointer-events-none h-full w-full select-none object-contain"
          />
        </div>
        <div className="flex flex-col items-center text-center">
          <span className="wd-title text-2xl leading-tight sm:text-4xl">{sourceHidden ? "???" : stripAccents(entry.source)}</span>
          <span className="mt-1 text-sm text-gray-400">{stripAccents(entry.franchise)}</span>
          {(entry.facts ?? []).map((fact) => (
            <p key={fact.label} className="mt-2 max-w-md text-sm text-gray-200">
              <span className="text-gray-400">{stripAccents(`${fact.label} :`)}</span> {stripAccents(fact.value)}
            </p>
          ))}
        </div>
        {clueList.length > 0 ? (
          <dl className="grid w-full max-w-md grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
            {clueList.map((c, i) => {
              const visible = i < revealed;
              const left = CLUE_STEP * (i + 1) - wrongGuesses;
              return (
                <div key={c.label} className="contents">
                  <dt className="text-right text-gray-400">{stripAccents(c.label)}</dt>
                  <dd
                    className={`rounded-lg border px-2 py-0.5 ${
                      visible ? "border-white/20 bg-white/5 font-medium text-white" : "border-dashed border-white/15 text-gray-500"
                    }`}
                  >
                    {visible ? stripAccents(c.value) : stripAccents(`Dans ${left} erreur${left > 1 ? "s" : ""}`)}
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : null}
      </div>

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
          {entry.note ? (
            <p className="max-w-md text-center text-sm text-gray-400">
              {stripAccents(settings?.hideSource ? entry.note : `D'après le wiki de la série : ${entry.note}.`)}
            </p>
          ) : null}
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
              `${settings?.hideSource ? `C'était bien ${entry.source}` : `${entry.source} a inspiré ${target.name}`} : trouvé en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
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
