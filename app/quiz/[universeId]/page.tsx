import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getQuizSummaries, getQuizUniverseIds } from "@/lib/quizzes-data";
import { getGameModes } from "@/lib/game-modes";
import { QuizListPageClient } from "./QuizListPageClient";

export function generateStaticParams() {
  const ids = new Set(getQuizUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function QuizListPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const quizzes = getQuizSummaries(universeId);
  if (!universeData || quizzes.length === 0) notFound();
  return (
    <QuizListPageClient
      universeId={universeId}
      universeData={universeData}
      quizzes={quizzes}
      modes={getGameModes("quiz", universeId)}
    />
  );
}
