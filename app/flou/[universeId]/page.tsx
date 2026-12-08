import { notFound } from "next/navigation";
import { getCharacterImageIds, getUniverseData, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { BlurPageClient } from "./BlurPageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.blurMode)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function BlurPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  const universeData = getUniverseData(universeId);
  if (!universe?.blurMode || !universeData) notFound();
  return (
    <BlurPageClient
      universeId={universeId}
      universeData={universeData}
      imageIds={getCharacterImageIds(universeId)}
      modes={getGameModes("flou", universeId)}
    />
  );
}
