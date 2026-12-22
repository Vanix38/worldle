import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getPosterData, getPosterUniverseIds } from "@/lib/posters-data";
import { getGameModes } from "@/lib/game-modes";
import { PosterPageClient } from "./PosterPageClient";

/** Mode « Affiche » : deviner le film ou la série d'après son affiche (sans texte), pixelisée. */
export function generateStaticParams() {
  const ids = new Set(getPosterUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function PosterPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const posterData = getPosterData(universeId);
  if (!universeData || !posterData) notFound();
  return (
    <PosterPageClient
      universeId={universeId}
      universeData={universeData}
      posters={posterData.posters}
      imageUniverse={posterData.imageUniverse}
      modes={getGameModes("affiche", universeId)}
    />
  );
}
