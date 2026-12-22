import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getElectionData, getElectionUniverseIds } from "@/lib/elections-data";
import { getGameModes } from "@/lib/game-modes";
import { ElectionPageClient } from "./ElectionPageClient";

/** Mode « Soirée électorale » : deviner le candidat surligné dans les résultats d'une présidentielle. */
export function generateStaticParams() {
  const ids = new Set(getElectionUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ElectionPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getElectionData(universeId);
  if (!universeData || !data) notFound();
  return (
    <ElectionPageClient
      universeId={universeId}
      universeData={universeData}
      elections={data.elections}
      modes={getGameModes("election", universeId)}
    />
  );
}
