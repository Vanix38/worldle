import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getFusionData, getFusionUniverseIds } from "@/lib/fusions-data";
import { getGameModes } from "@/lib/game-modes";
import { FusionPageClient } from "./FusionPageClient";

export function generateStaticParams() {
  const ids = new Set(getFusionUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function FusionPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getFusionData(universeId);
  if (!universeData || !data) notFound();
  return (
    <FusionPageClient
      universeId={universeId}
      universeData={universeData}
      fusions={data.fusions}
      modes={getGameModes("fusion", universeId)}
    />
  );
}
