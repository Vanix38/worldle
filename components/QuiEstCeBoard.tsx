"use client";

import { useEffect, useMemo, useState } from "react";
import { FaCheck, FaQuestion, FaTimes } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { CHARACTER_IMAGE_EXTENSIONS, characterImageSrc } from "@/lib/character-image";
import { filterDailyPool } from "@/lib/daily-pool";
import { filterPlayableCharacters } from "@/lib/spoiler-progress";
import { stripAccents } from "@/lib/utils";
import {
  QUIESTCE_MIN_GRID,
  answerFor,
  availableQuestions,
  buildQuiEstCeGrid,
  buildQuiEstCeIndex,
  questionText,
  standingIds,
  type QuiEstCeAnswer,
  type QuiEstCeQuestion,
} from "@/lib/quiestce";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { ProgressSettingsLink } from "@/components/ProgressSettingsLink";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-quiestce";

const ANSWERS: Record<QuiEstCeAnswer, { label: string; className: string }> = {
  yes: { label: "Oui", className: "bg-emerald-500 text-gray-950" },
  no: { label: "Non", className: "bg-red-600 text-white" },
  unknown: { label: "Inconnu", className: "bg-gray-500 text-white" },
};

interface QuiEstCeState {
  targetId: string;
  /** Portraits de la grille, dans l'ordre d'affichage. */
  ids: string[];
  asked: QuiEstCeQuestion[];
  /** Portraits proposés à tort (chacun compte comme une question). */
  wrong: string[];
  won: boolean;
}

const scoreOf = (s: QuiEstCeState) => s.asked.length + s.wrong.length;
const questionKey = (q: QuiEstCeQuestion) => `${q.field}|${q.op}|${q.value}`;

interface QuiEstCeBoardProps {
  universeId: string;
  /** Persos qui ont une image (seuls montrés). */
  imageIds: string[];
  modes?: GameModes | null;
}

/**
 * Mode « Qui est-ce ? » : 24 portraits, un perso secret, des questions oui/non tirées des colonnes
 * de l'univers. Score = questions posées + mauvais portraits proposés.
 */
export function QuiEstCeBoard({ universeId, imageIds, modes }: QuiEstCeBoardProps) {
  const { characters, fieldMapping } = useUniverseData();
  const {
    playableCharacters,
    spoilerSafeCharacters,
    dailyCharacters,
    dailyPoolCharacters,
    progressField,
    selection,
    hydrated,
  } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const [openField, setOpenField] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const images = useMemo(() => new Set(imageIds), [imageIds]);
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);

  // Portraits possibles, par ordre de préférence : d'abord les persos qui peuvent être à deviner,
  // puis, pour compléter la grille, des persos plus difficiles mais tout aussi sans spoiler.
  const dailyPools = useMemo(
    () => [dailyPoolCharacters, filterDailyPool(dailyCharacters, progressField, null)].map((p) => p.filter((c) => images.has(c.id))),
    [dailyPoolCharacters, dailyCharacters, progressField, images]
  );
  const infinitePools = useMemo(
    () =>
      [playableCharacters, filterPlayableCharacters(spoilerSafeCharacters, progressField, selection)].map((p) =>
        p.filter((c) => images.has(c.id))
      ),
    [playableCharacters, spoilerSafeCharacters, progressField, selection, images]
  );
  const dailyCandidateIds = useMemo(() => targetIds(dailyPools), [dailyPools]);
  const candidateIds = useMemo(() => targetIds(infinitePools), [infinitePools]);

  const { state, update, newGame, daily } = useDailyGame<QuiEstCeState>({
    kind: "quiestce",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand, mode) => {
      const pools = mode === "daily" ? dailyPools : infinitePools;
      const target = pools.flat().find((c) => c.id === targetId);
      const ids = target ? buildQuiEstCeGrid(target, pools, fieldMapping, rand) : [targetId];
      return { targetId, ids, asked: [], wrong: [], won: false };
    },
    isValid: (s) =>
      Array.isArray(s.ids) &&
      Array.isArray(s.asked) &&
      Array.isArray(s.wrong) &&
      s.ids.length >= QUIESTCE_MIN_GRID &&
      s.ids.includes(s.targetId) &&
      s.ids.every((id) => images.has(id)),
    isFinished: (s) => s.won,
    isWon: (s) => s.won,
    // Trouvé du premier coup sans question : 1 (le classement commence à 1).
    getAttempts: (s) => (s.won ? Math.max(1, scoreOf(s)) : scoreOf(s)),
  });

  const isDaily = daily?.mode === "daily";
  useEffect(() => setVictoryDismissed(true), [daily?.mode]);
  useEffect(() => {
    setSelected(null);
    setOpenField(null);
  }, [daily?.mode, state?.targetId]);

  const byId = useMemo(
    () => new Map((isDaily ? dailyCharacters : spoilerSafeCharacters).map((c) => [c.id, c])),
    [isDaily, dailyCharacters, spoilerSafeCharacters]
  );
  const ids = state?.ids;
  const index = useMemo(
    () => buildQuiEstCeIndex((ids ?? []).flatMap((id) => byId.get(id) ?? []), fieldMapping),
    [ids, byId, fieldMapping]
  );

  const target = state ? byId.get(state.targetId) : undefined;
  if (!state || !target) {
    const empty = hydrated && daily?.mode === "infinite" && candidateIds.length === 0;
    return (
      <div className="flex flex-col items-center gap-5">
        {empty ? <DailyModeBar daily={daily} /> : null}
        <p className="py-16 text-center text-gray-400">
          {stripAccents(empty ? "Pas assez de personnages avec tes réglages." : "Chargement…")}
        </p>
        {empty ? <ProgressSettingsLink universeId={universeId} /> : null}
      </div>
    );
  }

  const finished = state.won;
  const score = scoreOf(state);
  const standing = standingIds(index, state.ids, state.targetId, state.asked, state.wrong);
  const standingSet = new Set(standing);
  const fields = finished ? [] : availableQuestions(index, standing);
  const field = fields.find((f) => f.field === openField) ?? fields[0];
  const selectedCharacter = selected && !finished && standingSet.has(selected) ? byId.get(selected) : undefined;
  const lastQuestion = state.asked[state.asked.length - 1];
  const lastAnswer = lastQuestion ? answerFor(index, state.targetId, lastQuestion) : null;

  const ask = (question: QuiEstCeQuestion) => {
    if (finished) return;
    setSelected(null);
    update({ ...state, asked: [...state.asked, question] });
  };

  const propose = (id: string) => {
    if (finished || !standingSet.has(id)) return;
    setSelected(null);
    if (id === state.targetId) {
      update({ ...state, won: true });
      setVictoryDismissed(false);
    } else {
      update({ ...state, wrong: [...state.wrong, id] });
    }
  };

  const points = Math.max(1, score);

  return (
    <DailyPoolScope active={isDaily}>
      <div className="flex flex-col items-center gap-4">
        <DailyModeBar daily={daily} />

        <div className="flex w-full items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Portraits restants :")} <strong className="text-white">{standing.length}</strong>
          </span>
          <span>
            {stripAccents("Score :")} <strong className="text-white">{score}</strong>
          </span>
        </div>

        {finished ? (
          <div className="flex flex-col items-center gap-3">
            <p className="text-center text-lg font-bold text-white">{stripAccents(`C'était ${target.name} !`)}</p>
            <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        ) : (
          <section
            aria-label={stripAccents("Questions")}
            className="w-full rounded-2xl border border-white/15 bg-gray-950/85 p-3 shadow-xl shadow-black/40 sm:p-4"
          >
            <div className="min-h-[1.75rem] text-center text-sm text-gray-200" aria-live="polite">
              {lastQuestion && lastAnswer ? (
                <span className="inline-flex flex-wrap items-center justify-center gap-2">
                  <span className="font-semibold text-white">{stripAccents(questionText(index, lastQuestion))}</span>
                  <AnswerBadge answer={lastAnswer} />
                </span>
              ) : (
                stripAccents("Un personnage est caché dans la grille. Pose des questions pour le trouver !")
              )}
            </div>

            {field ? (
              <>
                <div className="mt-3 flex flex-wrap justify-center gap-1.5" role="group" aria-label={stripAccents("Sujet de la question")}>
                  {fields.map((f) => (
                    <button
                      key={f.field}
                      type="button"
                      aria-pressed={f.field === field.field}
                      onClick={() => setOpenField(f.field)}
                      className={`min-h-[2.25rem] rounded-full border px-3 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:text-sm ${
                        f.field === field.field
                          ? "border-transparent bg-[var(--acc)] text-[var(--acc-ink)]"
                          : "border-white/20 bg-white/5 text-gray-200 hover:border-white/50 hover:text-white"
                      }`}
                    >
                      {stripAccents(f.header)}
                    </button>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2 border-t border-white/10 pt-3">
                  {field.options.map((o) => (
                    <button
                      key={questionKey(o.question)}
                      type="button"
                      aria-label={stripAccents(questionText(index, o.question))}
                      onClick={() => ask(o.question)}
                      className="min-h-[2.75rem] rounded-xl border border-white/25 bg-gray-800 px-3.5 py-1.5 text-sm font-semibold text-white transition hover:border-[var(--acc)] hover:bg-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      {stripAccents(o.label)} ?
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-center text-sm text-gray-300">
                {stripAccents(
                  standing.length === 1
                    ? "Il ne reste qu'un portrait : touche-le !"
                    : "Plus aucune question ne les départage : choisis un portrait."
                )}
              </p>
            )}
          </section>
        )}

        <ul className="grid w-full grid-cols-4 gap-1.5 sm:grid-cols-6 sm:gap-2.5">
          {state.ids.map((id) => {
            const c = byId.get(id);
            if (!c) return null;
            return (
              <li key={id}>
                <PortraitCard
                  universeId={universeId}
                  character={c}
                  flipped={finished ? id !== state.targetId : !standingSet.has(id)}
                  wrong={state.wrong.includes(id)}
                  found={finished && id === state.targetId}
                  selected={selectedCharacter?.id === id}
                  disabled={finished || !standingSet.has(id)}
                  onSelect={() => setSelected(selected === id ? null : id)}
                />
              </li>
            );
          })}
        </ul>

        {state.asked.length + state.wrong.length > 0 ? (
          <div className="w-full rounded-2xl border border-white/10 bg-gray-950/70 p-3 text-sm">
            <h2 className="font-semibold text-white">{stripAccents("Tes questions")}</h2>
            <ol className="mt-2 space-y-1.5">
              {state.asked.map((q, i) => (
                <li key={`${questionKey(q)}-${i}`} className="flex items-center justify-between gap-3 text-gray-200">
                  <span className="min-w-0">{stripAccents(questionText(index, q))}</span>
                  <AnswerBadge answer={answerFor(index, state.targetId, q)} />
                </li>
              ))}
              {state.wrong.map((id) => (
                <li key={id} className="flex items-center justify-between gap-3 text-gray-200">
                  <span className="min-w-0">{stripAccents(`Portrait proposé : ${byId.get(id)?.name ?? "?"}`)}</span>
                  <AnswerBadge answer="no" />
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {selectedCharacter ? (
          <div className="fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border-2 border-[var(--acc)] bg-gray-950/95 p-2.5 shadow-2xl shadow-black/70">
            <CharacterAvatar key={selectedCharacter.id} character={selectedCharacter} size="md" />
            <p className="min-w-0 flex-1 text-sm font-semibold leading-tight text-white">
              {stripAccents(`C'est ${selectedCharacter.name} ?`)}
              <span className="block text-xs font-normal text-gray-400">{stripAccents("Une erreur compte 1 question.")}</span>
            </p>
            <Button type="button" size="sm" onClick={() => propose(selectedCharacter.id)}>
              {stripAccents("Valider")}
            </Button>
            <button
              type="button"
              aria-label={stripAccents("Annuler")}
              onClick={() => setSelected(null)}
              className="flex h-10 w-8 shrink-0 items-center justify-center rounded-lg text-gray-300 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <FaTimes className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ) : null}

        <Modal
          isOpen={finished && !victoryDismissed}
          onClose={() => setVictoryDismissed(true)}
          title={stripAccents("Bravo !")}
          closeLabel={stripAccents("Fermer la boîte de dialogue")}
          contentClassName="text-gray-100"
        >
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 text-center">
              <CharacterAvatar character={target} size="lg" />
              <p>
                {stripAccents("C'était")} <strong>{stripAccents(target.name)}</strong>.{" "}
                {stripAccents(`Score : ${points}`)}
                <span className="block text-sm text-gray-400">
                  {stripAccents(
                    `${state.asked.length} question${state.asked.length > 1 ? "s" : ""}, ${state.wrong.length} erreur${state.wrong.length > 1 ? "s" : ""}`
                  )}
                </span>
              </p>
            </div>
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}

/** Persos qui peuvent être à deviner ; aucun s'il n'y a pas assez de portraits pour une grille. */
function targetIds(pools: Character[][]): string[] {
  const portraits = new Set(pools.flat().map((c) => c.id));
  if (portraits.size < QUIESTCE_MIN_GRID) return [];
  return (pools.find((p) => p.length > 0) ?? []).map((c) => c.id);
}

function AnswerBadge({ answer }: { answer: QuiEstCeAnswer }) {
  const { label, className } = ANSWERS[answer];
  return (
    <strong className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${className}`}>
      {stripAccents(label)}
    </strong>
  );
}

function PortraitCard({
  universeId,
  character,
  flipped,
  wrong,
  found,
  selected,
  disabled,
  onSelect,
}: {
  universeId: string;
  character: Character;
  flipped: boolean;
  wrong: boolean;
  found: boolean;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const [ext, setExt] = useState(0);
  const name = stripAccents(character.name);
  const face = "absolute inset-0 overflow-hidden rounded-lg border-2 [backface-visibility:hidden] sm:rounded-xl";
  const nameClass = "line-clamp-2 break-words text-center text-[0.65rem] font-semibold leading-tight sm:text-xs";
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={flipped ? `${name} (${stripAccents("éliminé")})` : name}
      className="group block aspect-[3/4] w-full rounded-xl [perspective:700px] focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <span
        className={`relative block h-full w-full transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${
          flipped ? "[transform:rotateY(180deg)]" : ""
        }`}
      >
        <span
          className={`${face} bg-gray-900 ${
            found
              ? "border-emerald-400 shadow-lg shadow-emerald-500/40"
              : selected
                ? "border-[var(--acc)] ring-2 ring-[var(--acc)]"
                : "border-white/20 group-enabled:group-hover:border-white/70"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={characterImageSrc(universeId, character.id, ext)}
            alt=""
            draggable={false}
            onError={() => setExt((i) => (i < CHARACTER_IMAGE_EXTENSIONS.length - 1 ? i + 1 : i))}
            className="h-full w-full select-none object-cover object-top"
          />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/75 to-transparent px-1 pb-1 pt-5 text-white">
            <span className={nameClass}>{name}</span>
          </span>
          {found ? (
            <FaCheck className="absolute right-1.5 top-1.5 h-5 w-5 rounded-full bg-emerald-500 p-1 text-white" aria-hidden />
          ) : null}
        </span>
        <span
          className={`${face} flex flex-col items-center justify-center gap-2 px-1 [transform:rotateY(180deg)] ${
            wrong ? "border-red-500/70 bg-red-950/90 text-red-200" : "border-white/10 bg-gray-950/85 text-gray-500"
          }`}
        >
          {wrong ? <FaTimes className="h-5 w-5" aria-hidden /> : <FaQuestion className="h-5 w-5 opacity-60" aria-hidden />}
          <span className={nameClass}>{name}</span>
        </span>
      </span>
    </button>
  );
}
