"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FaArrowRight, FaCheck, FaListUl, FaRedo, FaTimes, FaTrophy } from "react-icons/fa";
import type { GameModes } from "@/types/game-modes";
import type { Quiz, QuizAnswer, QuizOption, QuizQuestion } from "@/types/quiz";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { isQuizAnswerCorrect, quizAnswerText, quizSignature, shuffledQuizOptions } from "@/lib/quiz";
import { readQuizRecord, writeQuizRecord, type QuizGame } from "@/lib/quiz-storage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { LogoDifficultyBadge } from "@/components/logo-quiz/LogoDifficultyBadge";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

const TYPE_LABELS: Record<QuizQuestion["type"], string> = {
  qcm: "Une seule bonne réponse",
  multi: "Plusieurs bonnes réponses",
  vraifaux: "Vrai ou faux",
  texte: "Réponse à taper",
  association: "Associe les paires",
};

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500";

type ChoiceState = "idle" | "selected" | "right" | "wrong" | "missed" | "other";

const CHOICE_CLASSES: Record<ChoiceState, string> = {
  idle: "border-white/20 bg-gray-950/85 hover:border-white/60 hover:bg-gray-900",
  selected: "border-[var(--acc-link)] bg-gray-800",
  right: "border-emerald-400 bg-emerald-900/70",
  wrong: "border-red-400 bg-red-950/80",
  // Bonne réponse que le joueur n'a pas donnée.
  missed: "border-dashed border-emerald-400 bg-gray-950/85",
  other: "border-white/10 bg-gray-950/85",
};

function Portrait({ universeId, characterId, className }: { universeId: string; characterId: string; className: string }) {
  const src = useCharacterImage(universeId, characterId);
  if (!src) return <span className={`shrink-0 rounded-lg bg-white/5 ${className}`} aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" draggable={false} className={`shrink-0 select-none rounded-lg object-cover object-top ${className}`} />;
}

function StateIcon({ state }: { state: ChoiceState }) {
  if (state === "right" || state === "missed") {
    return <FaCheck className="h-4 w-4 shrink-0 text-emerald-300" aria-label={stripAccents("bonne réponse")} />;
  }
  if (state === "wrong") return <FaTimes className="h-4 w-4 shrink-0 text-red-300" aria-label={stripAccents("ta réponse")} />;
  return null;
}

interface AnswerProps<T extends QuizQuestion["type"]> {
  universeId: string;
  question: Extract<QuizQuestion, { type: T }>;
  options: QuizOption[];
  /** undefined = pas encore répondu. */
  answer: QuizAnswer | undefined;
  onAnswer: (answer: QuizAnswer) => void;
}

/** QCM (une réponse, validée au clic) et réponses multiples (à cocher puis valider). */
function ChoiceAnswer({ universeId, question, options, answer, onAnswer }: AnswerProps<"qcm" | "multi">) {
  const [selected, setSelected] = useState<string[]>([]);
  const multi = question.type === "multi";
  const answered = answer !== undefined;
  const given = answered ? (Array.isArray(answer) ? answer : [answer]) : selected;
  const right = question.type === "multi" ? question.answers : [question.answer];

  const click = (label: string) => {
    if (!multi) onAnswer(label);
    else setSelected((s) => (s.includes(label) ? s.filter((l) => l !== label) : [...s, label]));
  };

  return (
    <>
      <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
        {options.map((option) => {
          const isGiven = given.includes(option.label);
          const isRight = right.includes(option.label);
          const state: ChoiceState = !answered
            ? isGiven ? "selected" : "idle"
            : isRight ? (isGiven ? "right" : "missed") : isGiven ? "wrong" : "other";
          return (
            <button
              key={option.label}
              type="button"
              disabled={answered}
              aria-pressed={multi ? isGiven : undefined}
              onClick={() => click(option.label)}
              className={`flex min-h-[3.5rem] items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${FOCUS} ${CHOICE_CLASSES[state]}`}
            >
              {option.character ? <Portrait universeId={universeId} characterId={option.character} className="h-11 w-11" /> : null}
              <span className="min-w-0 flex-1 font-semibold leading-tight text-white">{stripAccents(option.label)}</span>
              {multi && !answered ? (
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${isGiven ? "border-[var(--acc-link)] text-white" : "border-white/40"}`}
                  aria-hidden
                >
                  {isGiven ? <FaCheck className="h-3 w-3" /> : null}
                </span>
              ) : null}
              <StateIcon state={state} />
            </button>
          );
        })}
      </div>
      {multi && !answered ? (
        <Button type="button" disabled={selected.length === 0} onClick={() => onAnswer(selected)}>
          Valider
        </Button>
      ) : null}
    </>
  );
}

function TrueFalseAnswer({ question, answer, onAnswer }: AnswerProps<"vraifaux">) {
  const answered = answer !== undefined;
  return (
    <div className="grid w-full grid-cols-2 gap-2.5">
      {[true, false].map((value) => {
        const isRight = question.answer === value;
        const isGiven = answer === value;
        const state: ChoiceState = !answered ? "idle" : isRight ? (isGiven ? "right" : "missed") : isGiven ? "wrong" : "other";
        return (
          <button
            key={String(value)}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(value)}
            className={`flex min-h-[4rem] items-center justify-center gap-2.5 rounded-xl border-2 px-3 py-2 text-lg font-bold text-white transition ${FOCUS} ${CHOICE_CLASSES[state]}`}
          >
            {value ? "Vrai" : "Faux"}
            <StateIcon state={state} />
          </button>
        );
      })}
    </div>
  );
}

function TextAnswer({ question, answer, onAnswer }: AnswerProps<"texte">) {
  const [text, setText] = useState("");
  if (answer !== undefined) {
    if (answer === null) return null;
    const state: ChoiceState = isQuizAnswerCorrect(question, answer) ? "right" : "wrong";
    return (
      <p className={`flex min-h-[3.5rem] w-full items-center gap-3 rounded-xl border-2 px-4 py-2 font-semibold text-white ${CHOICE_CLASSES[state]}`}>
        <span className="min-w-0 flex-1 break-words">{stripAccents(String(answer))}</span>
        <StateIcon state={state} />
      </p>
    );
  }
  return (
    <form
      className="flex w-full flex-col gap-2.5 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onAnswer(text.trim());
      }}
    >
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label={stripAccents("Ta réponse")}
        placeholder={stripAccents("Ta réponse")}
        maxLength={60}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        className={`min-h-[3.5rem] min-w-0 flex-1 rounded-xl border-2 border-white/25 bg-gray-950/90 px-4 text-base text-white placeholder:text-gray-400 ${FOCUS}`}
      />
      <Button type="submit" disabled={!text.trim()}>
        Valider
      </Button>
    </form>
  );
}

/** Chaque proposition touchée remplit la ligne active ; toucher une ligne remplie la vide. */
function MatchAnswer({ universeId, question, options, answer, onAnswer }: AnswerProps<"association">) {
  const [slots, setSlots] = useState<(string | null)[]>(() => question.pairs.map(() => null));
  const [picked, setPicked] = useState<number | null>(null);
  const answered = answer !== undefined;
  const given = answered ? (Array.isArray(answer) ? answer : question.pairs.map(() => null)) : slots;
  const active = picked ?? slots.indexOf(null);
  const optionByLabel = new Map(options.map((o) => [o.label, o]));

  const clickRow = (i: number) => {
    setSlots((s) => s.map((v, k) => (k === i ? null : v)));
    setPicked(i);
  };
  const place = (label: string) => {
    if (active < 0) return;
    setSlots((s) => s.map((v, k) => (k === active ? label : v)));
    setPicked(null);
  };

  return (
    <>
      <ul className="w-full space-y-2.5">
        {question.pairs.map((pair, i) => {
          const value = given[i];
          const ok = value === pair.right.label;
          const state: ChoiceState = answered ? (ok ? "right" : "wrong") : i === active ? "selected" : "idle";
          const shown = value ? optionByLabel.get(value) : undefined;
          return (
            <li key={pair.left.label}>
              <button
                type="button"
                disabled={answered}
                onClick={() => clickRow(i)}
                aria-label={stripAccents(`${pair.left.label} : ${value ?? "à compléter"}`)}
                className={`flex min-h-[3.75rem] w-full items-center gap-2 rounded-xl border-2 px-2.5 py-2 text-left transition sm:gap-3 sm:px-3 ${FOCUS} ${CHOICE_CLASSES[state]}`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                  {pair.left.character ? <Portrait universeId={universeId} characterId={pair.left.character} className="h-10 w-10" /> : null}
                  <span className="min-w-0 break-words text-sm font-semibold leading-tight text-white sm:text-base">{stripAccents(pair.left.label)}</span>
                </span>
                <FaArrowRight className="h-3 w-3 shrink-0 text-gray-400" aria-hidden />
                <span className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                  {shown?.character ? <Portrait universeId={universeId} characterId={shown.character} className="h-10 w-10" /> : null}
                  <span className="min-w-0 break-words text-sm leading-tight sm:text-base">
                    {value ? (
                      <span className={answered && !ok ? "text-red-200 line-through" : "font-semibold text-white"}>{stripAccents(value)}</span>
                    ) : (
                      <span className="text-gray-400">…</span>
                    )}
                    {answered && !ok ? (
                      <span className="block font-semibold text-emerald-200">{stripAccents(pair.right.label)}</span>
                    ) : null}
                  </span>
                </span>
                {answered ? <StateIcon state={state} /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {!answered ? (
        <>
          <div className="flex w-full flex-wrap justify-center gap-2">
            {options.map((option) => {
              const used = slots.includes(option.label);
              return (
                <button
                  key={option.label}
                  type="button"
                  disabled={used}
                  onClick={() => place(option.label)}
                  className={`flex min-h-[2.75rem] items-center gap-2 rounded-full border-2 px-3.5 py-1 text-sm font-semibold text-white transition disabled:opacity-30 ${FOCUS} ${CHOICE_CLASSES.idle}`}
                >
                  {option.character ? <Portrait universeId={universeId} characterId={option.character} className="h-7 w-7" /> : null}
                  {stripAccents(option.label)}
                </button>
              );
            })}
          </div>
          <Button type="button" disabled={slots.includes(null)} onClick={() => onAnswer(slots as string[])}>
            Valider
          </Button>
        </>
      ) : null}
    </>
  );
}

function resultMessage(score: number, total: number): string {
  const ratio = score / total;
  if (ratio === 1) return "Sans faute !";
  if (ratio >= 0.8) return "Excellent !";
  if (ratio >= 0.5) return "Pas mal !";
  if (ratio >= 0.25) return "Il y a des bases, retente ta chance.";
  return "Aïe… Relis les réponses et retente ta chance.";
}

interface QuizBoardProps {
  universeId: string;
  quiz: Quiz;
  modes?: GameModes | null;
}

/** Mode « Quiz » (toujours libre) : une question à la fois, un seul essai, correction tout de suite. */
export function QuizBoard({ universeId, quiz, modes }: QuizBoardProps) {
  const total = quiz.questions.length;
  const signature = useMemo(() => quizSignature(quiz), [quiz]);
  const [game, setGame] = useState<QuizGame | null>(null);
  const [best, setBest] = useState<number | undefined>();
  const nextRef = useRef<HTMLButtonElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const newGame = useCallback(
    (): QuizGame => ({ signature, seed: String(Math.random()), answers: [], current: 0 }),
    [signature]
  );

  useEffect(() => {
    const record = readQuizRecord(universeId, quiz.id);
    setBest(record.best);
    setGame(record.game?.signature === signature ? record.game : newGame());
  }, [universeId, quiz.id, signature, newGame]);

  const update = (next: QuizGame, nextBest = best) => {
    setGame(next);
    setBest(nextBest);
    writeQuizRecord(universeId, quiz.id, { game: next, best: nextBest });
  };

  const answered = game !== null && game.answers.length > game.current;
  // Le clavier passe à la suite avec Entrée ; preventScroll : la correction ne fait pas sauter la page.
  useEffect(() => {
    if (answered) nextRef.current?.focus({ preventScroll: true });
  }, [answered]);

  if (!game) return <p className="py-16 text-center text-gray-400">Chargement…</p>;

  const results = game.answers.map((a, i) => isQuizAnswerCorrect(quiz.questions[i], a));
  const score = results.filter(Boolean).length;

  const listLink = (
    <Link
      href={`/quiz/${universeId}`}
      className={`inline-flex min-h-[2.75rem] items-center gap-2 text-sm text-[var(--acc-link)] transition hover:text-white ${FOCUS}`}
    >
      <FaListUl className="h-3 w-3" aria-hidden />
      Tous les quiz
    </Link>
  );

  if (game.current >= total) {
    return (
      <div className="flex flex-col items-center gap-5">
        <div className="wd-panel w-full max-w-xl rounded-2xl border border-white/10 bg-gray-950/85 p-5 text-center" role="status">
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gray-400">{stripAccents(quiz.title)}</p>
          <LogoDifficultyBadge difficulty={quiz.difficulty} variant="full" className="mt-2" />
          <p className="mt-1 text-4xl font-extrabold text-white">
            {score}
            <span className="text-2xl text-gray-400">/{total}</span>
          </p>
          <p className="mt-2 text-gray-300">{stripAccents(resultMessage(score, total))}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-gray-300">
            <FaTrophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
            {stripAccents("Record :")} <strong className="text-white">{best ?? score}/{total}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Button type="button" onClick={() => update(newGame())}>
            <span className="inline-flex items-center gap-2">
              <FaRedo className="h-3.5 w-3.5" aria-hidden />
              Rejouer
            </span>
          </Button>
          {listLink}
        </div>

        <ol className="w-full max-w-xl space-y-2">
          {quiz.questions.map((q, i) => (
            <li
              key={q.id}
              className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 ${
                results[i] ? "border-emerald-400/60 bg-emerald-950/85" : "border-red-400/50 bg-red-950/85"
              }`}
            >
              {results[i] ? (
                <FaCheck className="mt-1 h-3.5 w-3.5 shrink-0 text-emerald-300" aria-label={stripAccents("Trouvé")} />
              ) : (
                <FaTimes className="mt-1 h-3.5 w-3.5 shrink-0 text-red-300" aria-label={stripAccents("Raté")} />
              )}
              <div className="min-w-0 text-sm leading-snug">
                <p className="text-gray-200">{stripAccents(q.question)}</p>
                <p className="mt-0.5 font-semibold text-white">{stripAccents(quizAnswerText(q))}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="w-full max-w-xl">
          <GameModeSuggestions modes={modes} />
        </div>
      </div>
    );
  }

  const question = quiz.questions[game.current];
  const answer = answered ? game.answers[game.current] : undefined;
  const correct = results[game.current];
  const options = shuffledQuizOptions(question, game.seed);
  const giveAnswer = (value: QuizAnswer) => {
    if (!answered) update({ ...game, answers: [...game.answers, value] });
  };
  const next = () => {
    const finished = game.current + 1 >= total;
    update({ ...game, current: game.current + 1 }, finished ? Math.max(best ?? 0, score) : best);
    // Mobile : la question suivante arrive en haut de l'écran, sans repasser par les boutons des modes.
    if (finished) window.scrollTo({ top: 0 });
    else topRef.current?.scrollIntoView({ block: "start" });
  };

  const common = { universeId, options, answer, onAnswer: giveAnswer };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4">
      <div ref={topRef} className="w-full scroll-mt-16">
        <p className="flex items-center justify-center gap-2.5 text-sm font-semibold text-white">
          {stripAccents(quiz.title)}
          <LogoDifficultyBadge difficulty={quiz.difficulty} variant="full" />
        </p>
        <div className="flex items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            Question <strong className="text-white">{game.current + 1}/{total}</strong>
          </span>
          {listLink}
          <span>
            Score : <strong className="text-white">{score}</strong>
          </span>
        </div>
        <div className="mt-1 flex gap-1" aria-hidden>
          {quiz.questions.map((q, i) => (
            <span
              key={q.id}
              className={`h-1.5 flex-1 rounded-full ${
                i < results.length ? (results[i] ? "bg-emerald-400" : "bg-red-400") : i === game.current ? "bg-white/80" : "bg-white/20"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="wd-panel flex w-full flex-col items-center gap-3 rounded-2xl border border-white/15 bg-gray-950/85 p-4 text-center sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-gray-400">{stripAccents(TYPE_LABELS[question.type])}</p>
        {question.characters?.length ? (
          <div className="flex gap-3">
            {question.characters.map((id) => (
              <Portrait key={id} universeId={universeId} characterId={id} className="h-20 w-20 sm:h-24 sm:w-24" />
            ))}
          </div>
        ) : null}
        <h2 className="text-balance text-lg font-bold leading-snug text-white sm:text-xl">{stripAccents(question.question)}</h2>
      </div>

      {/* key : la saisie en cours repart de zéro à chaque question et à chaque partie. */}
      <div key={`${game.seed}|${question.id}`} className="flex w-full flex-col items-center gap-3">
        {question.type === "qcm" || question.type === "multi" ? (
          <ChoiceAnswer {...common} question={question} />
        ) : question.type === "vraifaux" ? (
          <TrueFalseAnswer {...common} question={question} />
        ) : question.type === "texte" ? (
          <TextAnswer {...common} question={question} />
        ) : (
          <MatchAnswer {...common} question={question} />
        )}
      </div>

      {answered ? (
        <>
          <div
            role="status"
            className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-sm leading-snug sm:text-base ${
              correct ? "border-emerald-400/60 bg-emerald-950/85 text-emerald-50" : "border-red-400/60 bg-red-950/85 text-red-50"
            }`}
          >
            {question.answerCharacters?.map((id) => (
              <Portrait key={id} universeId={universeId} characterId={id} className="h-14 w-14" />
            ))}
            <div className="min-w-0">
              <p className="font-bold">
                {stripAccents(
                  correct
                    ? "Bonne réponse !"
                    : question.type === "association"
                      ? "Raté !"
                      : `Raté ! Réponse : ${quizAnswerText(question)}`
                )}
              </p>
              <p className="mt-1">{stripAccents(question.explanation)}</p>
            </div>
          </div>
          <Button ref={nextRef} type="button" onClick={next}>
            <span className="inline-flex items-center gap-2">
              {stripAccents(game.current + 1 < total ? "Question suivante" : "Voir mon score")}
              <FaArrowRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </Button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => giveAnswer(null)}
          className={`min-h-[2.75rem] px-3 text-sm text-gray-300 underline underline-offset-4 transition hover:text-white ${FOCUS}`}
        >
          Je ne sais pas
        </button>
      )}
    </div>
  );
}
