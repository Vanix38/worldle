import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getInspirationClues, getInspirationData, getInspirationUniverseIds } from "@/lib/inspirations-data";
import { getGameModes } from "@/lib/game-modes";
import { InspirationPageClient } from "./InspirationPageClient";

export function generateStaticParams() {
  const ids = new Set(getInspirationUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function InspirationPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getInspirationData(universeId);
  if (!universeData || !data) notFound();
  return (
    <InspirationPageClient
      universeId={universeId}
      universeData={universeData}
      entries={data.entries}
      settings={{ question: data.question, hideSource: data.hideSource }}
      clues={getInspirationClues(universeId, data)}
      modes={getGameModes("inspiration", universeId)}
    />
  );
}
