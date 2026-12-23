"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { Quiz } from "@/types/quiz";
import { ModePageShell } from "@/components/ModePageShell";
import { QuizBoard } from "@/components/QuizBoard";

interface QuizPageClientProps {
  universeId: string;
  universeData: UniverseData;
  quiz: Quiz;
  modes?: GameModes | null;
}

export function QuizPageClient({ universeId, universeData, quiz, modes }: QuizPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <QuizBoard universeId={universeId} quiz={quiz} modes={modes} />
    </ModePageShell>
  );
}
