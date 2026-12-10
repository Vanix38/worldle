import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getSkinLineData, getSkinLineUniverseIds } from "@/lib/skinlines-data";
import { getGameModes } from "@/lib/game-modes";
import { SkinLinePageClient } from "./SkinLinePageClient";

export function generateStaticParams() {
  const ids = new Set(getSkinLineUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function SkinLinePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getSkinLineData(universeId);
  if (!universeData || !data) notFound();
  return (
    <SkinLinePageClient
      universeId={universeId}
      universeData={universeData}
      data={data}
      modes={getGameModes("lignee", universeId)}
    />
  );
}
