import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getStatsData, getStatsUniverseIds } from "@/lib/stats-data";
import { getGameModes } from "@/lib/game-modes";
import { PlusMoinsPageClient } from "./PlusMoinsPageClient";

export function generateStaticParams() {
  const ids = new Set(getStatsUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function PlusMoinsPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getStatsData(universeId);
  if (!universeData || !data) notFound();
  return (
    <PlusMoinsPageClient
      universeId={universeId}
      universeData={universeData}
      data={data}
      modes={getGameModes("plusmoins", universeId)}
    />
  );
}
