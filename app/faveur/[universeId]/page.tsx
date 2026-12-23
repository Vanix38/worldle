import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getBoonData, getBoonUniverseIds } from "@/lib/faveurs-data";
import { getGameModes } from "@/lib/game-modes";
import { FaveurPageClient } from "./FaveurPageClient";

export function generateStaticParams() {
  const ids = new Set(getBoonUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function FaveurPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getBoonData(universeId);
  if (!universeData || !data) notFound();
  return (
    <FaveurPageClient
      universeId={universeId}
      universeData={universeData}
      boons={data.boons}
      modes={getGameModes("faveur", universeId)}
    />
  );
}
