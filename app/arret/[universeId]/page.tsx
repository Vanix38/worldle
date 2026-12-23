import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getStillsData, getStillsUniverseIds } from "@/lib/stills-data";
import { getGameModes } from "@/lib/game-modes";
import { StillPageClient } from "./StillPageClient";

/** Mode « Arrêt sur image » : deviner l'épisode ou le film d'où vient une image. */
export function generateStaticParams() {
  const ids = new Set(getStillsUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function StillPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getStillsData(universeId);
  if (!universeData || !data) notFound();
  return (
    <StillPageClient
      universeId={universeId}
      universeData={universeData}
      data={data}
      modes={getGameModes("arret", universeId)}
    />
  );
}
