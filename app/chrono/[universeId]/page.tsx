import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getChronoClueFields, getChronoUniverseIds } from "@/lib/chrono-data";
import { getGameModes } from "@/lib/game-modes";
import { ChronoPageClient } from "./ChronoPageClient";

export function generateStaticParams() {
  const ids = new Set(getChronoUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ChronoPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const fields = getChronoClueFields(universeId);
  if (!universeData || fields.length === 0) notFound();
  return (
    <ChronoPageClient
      universeId={universeId}
      universeData={universeData}
      fields={fields}
      modes={getGameModes("chrono", universeId)}
    />
  );
}
