import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getNenData, getNenUniverseIds } from "@/lib/nen-data";
import { getGameModes } from "@/lib/game-modes";
import { NenPageClient } from "./NenPageClient";

export function generateStaticParams() {
  const ids = new Set(getNenUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function NenPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const nen = getNenData(universeId);
  if (!universeData || !nen) notFound();
  return (
    <NenPageClient
      universeId={universeId}
      universeData={universeData}
      nen={nen}
      modes={getGameModes("nen", universeId)}
    />
  );
}
