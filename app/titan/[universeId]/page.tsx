import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getTitanData, getTitanUniverseIds } from "@/lib/titans-data";
import { getGameModes } from "@/lib/game-modes";
import { TitanPageClient } from "./TitanPageClient";

export function generateStaticParams() {
  const ids = new Set(getTitanUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function TitanPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const titans = getTitanData(universeId);
  if (!universeData || !titans) notFound();
  return (
    <TitanPageClient
      universeId={universeId}
      universeData={universeData}
      titans={titans.characters}
      modes={getGameModes("titan", universeId)}
    />
  );
}
