import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getSplashData, getSplashUniverseIds } from "@/lib/splashes-data";
import { getGameModes } from "@/lib/game-modes";
import { PuzzlePageClient } from "./PuzzlePageClient";

export function generateStaticParams() {
  const ids = new Set(getSplashUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function PuzzlePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const splashes = getSplashData(universeId);
  if (!universeData || !splashes) notFound();
  return (
    <PuzzlePageClient
      universeId={universeId}
      universeData={universeData}
      splashes={splashes.characters}
      modes={getGameModes("puzzle", universeId)}
    />
  );
}
