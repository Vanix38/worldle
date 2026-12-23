import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getQuizUniverseIds, getQuizzes } from "@/lib/quizzes-data";
import { getGameModes } from "@/lib/game-modes";
import { QuizPageClient } from "./QuizPageClient";

export function generateStaticParams() {
  const ids = new Set(getQuizUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .flatMap((u) => getQuizzes(u.id).map((q) => ({ universeId: u.id, quizId: q.id })));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder", quizId: "_placeholder" }];
}

export default async function QuizPage({ params }: { params: Promise<{ universeId: string; quizId: string }> }) {
  const { universeId, quizId } = await params;
  const universeData = getUniverseData(universeId);
  const quiz = getQuizzes(universeId).find((q) => q.id === quizId);
  if (!universeData || !quiz) notFound();
  return (
    <QuizPageClient
      universeId={universeId}
      universeData={universeData}
      quiz={quiz}
      modes={getGameModes("quiz", universeId)}
    />
  );
}
