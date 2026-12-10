import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getLoreClues, getLoreData, getLoreUniverseIds } from "@/lib/lore-data";
import { getGameModes } from "@/lib/game-modes";
import { LorePageClient } from "./LorePageClient";

export function generateStaticParams() {
  const ids = new Set(getLoreUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function LorePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getLoreData(universeId);
  if (!universeData || !data) notFound();
  return (
    <LorePageClient
      universeId={universeId}
      universeData={universeData}
      clues={getLoreClues(universeId, data)}
      modes={getGameModes("lore", universeId)}
    />
  );
}
