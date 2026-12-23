import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getCastingData, getCastingUniverseIds } from "@/lib/casting-data";
import { getGameModes } from "@/lib/game-modes";
import { CastingPageClient } from "./CastingPageClient";

export function generateStaticParams() {
  const ids = new Set(getCastingUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function CastingPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getCastingData(universeId);
  if (!universeData || !data) notFound();
  return (
    <CastingPageClient
      universeId={universeId}
      universeData={universeData}
      entries={data.entries}
      modes={getGameModes("casting", universeId)}
    />
  );
}
