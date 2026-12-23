"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { QuizSummary } from "@/types/quiz";
import { ModePageShell } from "@/components/ModePageShell";
import { QuizList } from "@/components/QuizList";

interface QuizListPageClientProps {
  universeId: string;
  universeData: UniverseData;
  quizzes: QuizSummary[];
  modes?: GameModes | null;
}

export function QuizListPageClient({ universeId, universeData, quizzes, modes }: QuizListPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <QuizList universeId={universeId} quizzes={quizzes} />
    </ModePageShell>
  );
}
