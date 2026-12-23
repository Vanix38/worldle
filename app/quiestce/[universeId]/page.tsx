import { notFound } from "next/navigation";
import { getUniverseData } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { getQuiEstCeImageIds, getQuiEstCeUniverseIds } from "@/lib/quiestce-data";
import { QuiEstCePageClient } from "./QuiEstCePageClient";

export function generateStaticParams() {
  const params = getQuiEstCeUniverseIds().map((universeId) => ({ universeId }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function QuiEstCePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const imageIds = getQuiEstCeImageIds(universeId);
  if (!universeData || !imageIds) notFound();
  return (
    <QuiEstCePageClient
      universeId={universeId}
      universeData={universeData}
      imageIds={imageIds}
      modes={getGameModes("quiestce", universeId)}
    />
  );
}
