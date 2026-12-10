"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { FruitClue } from "@/lib/universes-data";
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

const STORAGE_KEY = "worlddle-fruit";

interface FruitGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

/** « Ryu Ryu no Mi modèle Ptéranodon » -> nom japonais + modèle (affiché en dessous). */
function splitFruitName(name: string): { base: string; model?: string } {
  const m = name.match(/^(.*?)\s+mod[eè]le\s+(.+)$/i);
  return m ? { base: m[1], model: m[2] } : { base: name };
}

/** Indices révélés : un de plus toutes les 2 mauvaises réponses. */
const CLUE_STEP = 2;

function FruitCard({ clue, revealed, wrong }: { clue: FruitClue; revealed: number; wrong: number }) {
  const extra: { label: string; value?: string }[] = [
    { label: "Type", value: clue.type },
    { label: "Pouvoir", value: clue.power },
    { label: "Affiliation", value: clue.affiliation },
  ];
  return (
    <div className="flex w-full flex-col items-center gap-4 rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-6 shadow-2xl shadow-black/50 sm:px-8 sm:py-8">
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-400">
        {stripAccents(clue.fruits.length > 1 ? "Fruits du démon" : "Fruit du démon")}
      </span>
      <ul className="flex flex-col items-center gap-3">
        {clue.fruits.map((f) => {
          const { base, model } = splitFruitName(f);
          return (
            <li key={f} className="flex flex-col items-center text-center">
              <span className="wd-title text-2xl leading-tight sm:text-4xl">{base}</span>
              {model ? (
                <span className="mt-1 text-sm text-gray-300 sm:text-base">{stripAccents(`Modèle ${model}`)}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
      <dl className="grid w-full max-w-md grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
        {extra.map((e, i) => {
          const visible = i < revealed;
          return (
            <div key={e.label} className="contents">
              <dt className="text-right text-gray-400">{stripAccents(e.label)}</dt>
              <dd
                className={`rounded-lg border px-2 py-0.5 ${
                  visible ? "border-white/20 bg-white/5 font-medium text-white" : "border-dashed border-white/15 text-gray-500"
                }`}
              >
                {visible
                  ? stripAccents(e.value || "—")
                  : (() => {
                      const left = CLUE_STEP * (i + 1) - wrong;
                      return stripAccents(`Dans ${left} erreur${left > 1 ? "s" : ""}`);
                    })()}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

interface FruitGuessBoardProps {
  universeId: string;
  /** Fruits par id de personnage (seuls ces persos peuvent être à deviner). */
  fruits: Record<string, FruitClue>;
  modes?: GameModes | null;
}

export function FruitGuessBoard({ universeId, fruits, modes }: FruitGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => Boolean(fruits[c.id])),
    [playableCharacters, fruits]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => Boolean(fruits[c.id])).map((c) => c.id),
    [dailyPoolCharacters, fruits]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<FruitGameState>({
    kind: "fruit",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => Boolean(fruits[s.targetId]),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const imageSrc = useCharacterImage(universeId, target?.id);

  const finished = Boolean(state?.won || state?.gaveUp);
  const clue = state ? fruits[state.targetId] : undefined;
  const wrongGuesses = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const revealed = finished ? 3 : Math.min(3, Math.floor(wrongGuesses / CLUE_STEP));

  /** Bonne réponse : le perso a mangé le(s) même(s) fruit(s) (ex. Mera Mera no Mi : Ace ou Sabo). */
  const isCorrect = (id: string) => {
    if (!state) return false;
    if (id === state.targetId) return true;
    const own = fruits[id]?.fruits ?? [];
    return Boolean(clue) && clue!.fruits.every((f) => own.includes(f));
  };

  /** Autres persos qui ont aussi eu ce fruit (affichés avec la réponse). */
  const otherHolders = useMemo(() => {
    if (!clue || !state) return [];
    return (daily?.mode === "daily" ? dailyPoolCharacters : playableCharacters).filter(
      (c) => c.id !== state.targetId && clue.fruits.every((f) => fruits[c.id]?.fruits.includes(f))
    );
  }, [daily?.mode, dailyPoolCharacters, clue, state, playableCharacters, fruits]);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: FruitGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: isCorrect(character.id),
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
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun fruit du démon disponible." : "Chargement…")}
      </p>
    );
  }


  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : revealed < 3
              ? stripAccents("Un indice toutes les 2 erreurs")
              : stripAccents("Tous les indices sont révélés")}
        </span>
      </div>

      <div className="flex w-full max-w-xl flex-col gap-3">
        {clue ? <FruitCard clue={clue} revealed={revealed} wrong={wrongGuesses} /> : null}
      </div>


      {finished ? (
        <div
          className="relative aspect-square w-40 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-xl shadow-black/50 sm:w-48"
          role="img"
          aria-label={stripAccents(target.name)}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt=""
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-cover object-top"
            />
          ) : null}
        </div>
      ) : null}

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          {otherHolders.length > 0 ? (
            <p className="text-center text-sm text-gray-400">
              {stripAccents(`Aussi accepté : ${otherHolders.map((c) => c.name).join(", ")}`)}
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
            const ok = isCorrect(id);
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
