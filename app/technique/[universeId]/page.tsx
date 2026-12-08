import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getTechniqueData, getTechniqueUniverseIds } from "@/lib/techniques-data";
import { getGameModes } from "@/lib/game-modes";
import { TechniquePageClient } from "./TechniquePageClient";

export function generateStaticParams() {
  const ids = new Set(getTechniqueUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function TechniquePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const techniques = getTechniqueData(universeId);
  if (!universeData || !techniques) notFound();
  return (
    <TechniquePageClient
      universeId={universeId}
      universeData={universeData}
      techniques={techniques.characters}
      modes={getGameModes("technique", universeId)}
    />
  );
}
