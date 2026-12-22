import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getFriseData, getFriseUniverseIds } from "@/lib/frise-data";
import { getGameModes } from "@/lib/game-modes";
import { FrisePageClient } from "./FrisePageClient";

export function generateStaticParams() {
  const ids = new Set(getFriseUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function FrisePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const frise = getFriseData(universeId);
  if (!universeData || !frise) notFound();
  return (
    <FrisePageClient
      universeId={universeId}
      universeData={universeData}
      frise={frise}
      modes={getGameModes("frise", universeId)}
    />
  );
}
