"use client";

import { useEffect, useMemo, useState } from "react";
import { FaArrowDown, FaArrowUp, FaCheck, FaFlag } from "react-icons/fa";
import type { GameModes } from "@/types/game-modes";
import { stillImageSrc, type Still, type StillAnswer } from "@/types/stills";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { filterDailyPool } from "@/lib/daily-pool";
import { filterPlayableCharacters } from "@/lib/spoiler-progress";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-arret";
/** Au-delà de ce nombre de réponses, on choisit d'abord la saison (sinon tout tient à l'écran). */
const MAX_ANSWERS_OPEN = 64;
/** Au-delà de ce nombre de saisons, la liste se replie une fois la saison choisie (The Walking Dead : 29). */
const MAX_GROUPS_OPEN = 8;

interface StillGameState {
  /** Image à deviner. */
  targetId: string;
  /** Réponses proposées (libellés d'épisode ou de film), la plus récente en premier. */
  guesses: string[];
  won: boolean;
  gaveUp: boolean;
}

interface AnswerGroup {
  label: string;
  items: { answer: StillAnswer; index: number }[];
}

interface StillGuessBoardProps {
  universeId: string;
  answers: StillAnswer[];
  stills: Still[];
  modes?: GameModes | null;
}

/** Mode « Arrêt sur image » : trouver l'épisode ou le film, avec des flèches plus tôt / plus tard. */
export function StillGuessBoard({ universeId, answers, stills, modes }: StillGuessBoardProps) {
  const { progressField, selection, hydrated } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const byId = useMemo(() => new Map(stills.map((s) => [s.id, s])), [stills]);
  const answerIndex = useMemo(() => new Map(answers.map((a, i) => [a.label, i])), [answers]);
  const rankingIds = useMemo(() => stills.map((s) => s.id), [stills]);
  // Les images n'ont pas de difficulté : seule la progression (épisodes et films vus) compte.
  const candidateIds = useMemo(() => {
    if (!hydrated) return rankingIds;
    return filterPlayableCharacters(
      stills.map((s) => ({ ...s, name: "" })),
      progressField,
      selection ?? { mode: "all" }
    ).map((s) => s.id);
  }, [stills, rankingIds, hydrated, progressField, selection]);
  const dailyCandidateIds = useMemo(
    () => filterDailyPool(stills, progressField, null).map((s) => s.id),
    [stills, progressField]
  );

  const { state, update, newGame, daily } = useDailyGame<StillGameState>({
    kind: "arret",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guesses: [], won: false, gaveUp: false }),
    isValid: (s) => byId.has(s.targetId) && Array.isArray(s.guesses),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guesses.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);
  useEffect(() => {
    setSelected(null);
    setOpenGroup(null);
  }, [state?.targetId]);

  const groups = useMemo<AnswerGroup[]>(() => {
    const out: AnswerGroup[] = [];
    answers.forEach((answer, index) => {
      const last = out[out.length - 1];
      if (last?.label === answer.group) last.items.push({ answer, index });
      else out.push({ label: answer.group, items: [{ answer, index }] });
    });
    return out;
  }, [answers]);

  const target = state ? byId.get(state.targetId) : undefined;
  const targetIndex = target ? (answerIndex.get(target.firstAppearance) ?? -1) : -1;
  const targetAnswer = answers[targetIndex];

  if (!state || !target || !targetAnswer) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(
          hydrated && candidateIds.length === 0 ? "Aucune image jouable avec ces réglages." : "Chargement…"
        )}
      </p>
    );
  }

  const finished = state.won || state.gaveUp;
  const attempts = state.guesses.length;
  const hasEpisodes = answers.some((a) => a.number !== undefined);
  const hasFilms = answers.some((a) => a.number === undefined);
  const noun = !hasEpisodes ? "film" : hasFilms ? "épisode ou film" : "épisode";

  // Ce que les flèches laissent encore possible (bornes exclues).
  let after = -1;
  let before = answers.length;
  for (const label of state.guesses) {
    const i = answerIndex.get(label);
    if (i === undefined) continue;
    if (i < targetIndex) after = Math.max(after, i);
    if (i > targetIndex) before = Math.min(before, i);
  }
  const isPossible = (i: number) => i > after && i < before;

  const byGroup = answers.length > MAX_ANSWERS_OPEN && groups.length > 1;
  const possibleGroups = groups.filter((g) => g.items.some(({ index }) => isPossible(index)));
  // Une seule saison encore possible : elle s'ouvre toute seule.
  const shownGroup =
    possibleGroups.length === 1 ? possibleGroups[0].label : possibleGroups.some((g) => g.label === openGroup) ? openGroup : null;
  const collapsed = shownGroup !== null && possibleGroups.length > MAX_GROUPS_OPEN;
  const visibleGroups = byGroup ? groups.filter((g) => g.label === shownGroup) : groups;

  const fullName = (a: StillAnswer) =>
    // « Épisode 29 » ne dit pas la saison : on l'ajoute.
    /^[ée]pisode \d+$/i.test(a.label) && groups.length > 1 ? `${a.group}, ${a.label.toLowerCase()}` : a.label;

  const handleGuess = () => {
    if (finished || !selected || state.guesses.includes(selected)) return;
    const won = selected === target.firstAppearance;
    update({ ...state, guesses: [selected, ...state.guesses], won });
    setSelected(null);
    if (won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!finished) update({ ...state, gaveUp: true });
  };

  const selectedAnswer = selected ? answers[answerIndex.get(selected) ?? -1] : undefined;

  const renderAnswer = ({ answer, index }: AnswerGroup["items"][number]) => {
    const isSelected = selected === answer.label;
    const possible = isPossible(index);
    const cls = isSelected
      ? "border-white bg-white/20 text-white ring-2 ring-white/40"
      : possible
        ? "border-white/15 bg-gray-950/70 text-gray-100 hover:border-white/40 hover:bg-gray-900"
        : "border-white/5 bg-gray-950/40 text-gray-600";
    return (
      <button
        key={answer.label}
        type="button"
        disabled={!possible}
        aria-pressed={isSelected}
        aria-label={stripAccents(fullName(answer))}
        onClick={() => setSelected(isSelected ? null : answer.label)}
        className={`min-h-[2.5rem] rounded-lg border text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 disabled:cursor-default ${
          answer.number === undefined ? "px-3 py-1.5 text-left" : "min-w-[2.5rem] px-2 text-center tabular-nums"
        } ${cls}`}
      >
        {stripAccents(answer.number === undefined ? answer.label : String(answer.number))}
      </button>
    );
  };

  const reveal = (
    <>
      <strong className="text-white">{stripAccents(fullName(targetAnswer))}</strong>
      {targetAnswer.title ? <span className="block text-base text-gray-300">{stripAccents(`« ${targetAnswer.title} »`)}</span> : null}
    </>
  );

  return (
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />

      <div className="flex w-full max-w-2xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{attempts}</strong>
        </span>
        <span className="text-right">
          {stripAccents(
            finished ? (state.won ? "Trouvé !" : "Réponse révélée") : `De quel ${noun} vient cette image ?`
          )}
        </span>
      </div>

      <div className="wd-panel relative -mt-2 aspect-video w-full max-w-2xl overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900/60 shadow-2xl shadow-black/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={target.id}
          src={stillImageSrc(universeId, target.id)}
          alt={stripAccents(finished ? `Image : ${fullName(targetAnswer)}` : "Image à deviner")}
          draggable={false}
          className="pointer-events-none h-full w-full select-none object-cover"
        />
      </div>

      {finished ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")} {reveal}
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-2xl flex-col gap-4">
          {byGroup && collapsed ? (
            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setOpenGroup(null);
                  setSelected(null);
                }}
              >
                {stripAccents("← Changer de saison")}
              </Button>
            </div>
          ) : byGroup ? (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={stripAccents("Saison ou saga")}>
              {possibleGroups.map((g) => {
                const open = g.label === shownGroup;
                return (
                  <button
                    key={g.label}
                    type="button"
                    aria-pressed={open}
                    onClick={() => {
                      setOpenGroup(g.label);
                      setSelected(null);
                    }}
                    className={`rounded-full border px-3 py-1.5 text-xs transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 sm:text-sm ${
                      open
                        ? "border-white/70 bg-white/20 text-white"
                        : "border-white/15 bg-gray-950/70 text-gray-100 hover:border-white/40 hover:bg-gray-900"
                    }`}
                  >
                    {stripAccents(g.label)}
                  </button>
                );
              })}
            </div>
          ) : null}

          {byGroup && !shownGroup ? (
            <p className="text-center text-sm text-gray-400">{stripAccents("Choisis d'abord une saison ou une saga.")}</p>
          ) : null}

          {visibleGroups.map((g) => (
            <div key={g.label} className="flex flex-col gap-1.5" role="group" aria-label={stripAccents(g.label)}>
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{stripAccents(g.label)}</p>
              <div className="flex flex-wrap gap-1.5">{g.items.map(renderAnswer)}</div>
            </div>
          ))}

          <div className="sticky bottom-2 z-20 flex flex-col items-center gap-1">
            <Button type="button" onClick={handleGuess} disabled={!selectedAnswer} className="w-full max-w-sm shadow-lg shadow-black/50">
              {stripAccents(
                selectedAnswer ? `Valider : ${fullName(selectedAnswer)}` : `Choisis un ${noun}`
              )}
            </Button>
          </div>

          <div className="flex justify-center">
            <Button type="button" variant="ghost" size="sm" onClick={handleGiveUp}>
              <span className="inline-flex items-center gap-2">
                <FaFlag className="h-3.5 w-3.5" aria-hidden />
                {stripAccents("Abandonner")}
              </span>
            </Button>
          </div>
        </div>
      )}

      {attempts > 0 ? (
        <ul className="flex w-full max-w-2xl flex-col gap-2" aria-label={stripAccents("Propositions")}>
          {state.guesses.map((label) => {
            const index = answerIndex.get(label);
            if (index === undefined) return null;
            const ok = index === targetIndex;
            const later = index < targetIndex;
            const Icon = ok ? FaCheck : later ? FaArrowDown : FaArrowUp;
            return (
              <li
                key={label}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <span className={`font-medium ${ok ? "text-emerald-50" : "text-rose-50"}`}>
                  {stripAccents(fullName(answers[index]))}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-sm text-gray-200">
                  {stripAccents(ok ? "Trouvé" : later ? "C'est plus tard" : "C'est plus tôt")}
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal
        isOpen={state.won && !victoryDismissed}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center text-lg">{reveal}</p>
          <p className="text-center">{stripAccents(`Trouvé en ${attempts} essai${attempts > 1 ? "s" : ""} !`)}</p>
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      </Modal>
    </div>
  );
}
