"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaArrowRight, FaTrophy } from "react-icons/fa";
import type { QuizSummary } from "@/types/quiz";
import { LogoDifficultyBadge } from "@/components/logo-quiz/LogoDifficultyBadge";
import { readQuizRecord, type QuizRecord } from "@/lib/quiz-storage";
import { stripAccents } from "@/lib/utils";

/** Liste des quiz d'un univers : généraux ou à thème, avec le meilleur score du joueur. */
export function QuizList({ universeId, quizzes }: { universeId: string; quizzes: QuizSummary[] }) {
  const [records, setRecords] = useState<Record<string, QuizRecord>>({});

  useEffect(() => {
    setRecords(Object.fromEntries(quizzes.map((q) => [q.id, readQuizRecord(universeId, q.id)])));
  }, [universeId, quizzes]);

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-center text-sm text-gray-300">{stripAccents("Choisis un quiz.")}</p>
      <ul className="w-full max-w-xl space-y-3">
        {quizzes.map((quiz) => {
          const { best, game } = records[quiz.id] ?? {};
          const started = game && game.answers.length > 0 && game.current < quiz.questionCount;
          return (
            <li key={quiz.id}>
              <Link
                href={`/quiz/${universeId}/${quiz.id}`}
                className="wd-panel group flex items-center gap-4 rounded-2xl border border-white/15 bg-gray-950/85 p-4 transition hover:border-white/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 sm:p-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.1em] text-[var(--acc-link)]">
                    {stripAccents(quiz.theme ?? "Général")}
                    <LogoDifficultyBadge difficulty={quiz.difficulty} variant="full" />
                  </span>
                  <span className="mt-1 block text-lg font-bold leading-tight text-white sm:text-xl">
                    {stripAccents(quiz.title)}
                  </span>
                  <span className="mt-1 block text-sm text-gray-300">{stripAccents(quiz.description)}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">
                    <span>{quiz.questionCount} questions</span>
                    {started ? <span>{stripAccents(`En cours : ${game.answers.length}/${quiz.questionCount}`)}</span> : null}
                    {best !== undefined ? (
                      <span className="inline-flex items-center gap-1.5">
                        <FaTrophy className="h-3 w-3 text-amber-300" aria-hidden />
                        {stripAccents("Record :")} <strong className="text-white">{best}/{quiz.questionCount}</strong>
                      </span>
                    ) : null}
                  </span>
                </span>
                <FaArrowRight className="h-4 w-4 shrink-0 text-gray-400 transition group-hover:text-white" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
