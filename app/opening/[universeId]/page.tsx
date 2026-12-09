import { notFound } from "next/navigation";
import { getUniverseData, getUniverseOpenings, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { OpeningPageClient } from "./OpeningPageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.openingMode)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function OpeningPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  const universeData = getUniverseData(universeId);
  const openings = getUniverseOpenings(universeId);
  if (!universe?.openingMode || !universeData || !openings) notFound();
  return (
    <OpeningPageClient
      universeId={universeId}
      universeData={universeData}
      openings={openings}
      modes={getGameModes("opening", universeId)}
    />
  );
}
