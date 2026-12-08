import { notFound } from "next/navigation";
import { getUniverseData, getUniverseFruits, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { FruitPageClient } from "./FruitPageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.fruitMode)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function FruitPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  const universeData = getUniverseData(universeId);
  if (!universe?.fruitMode || !universeData) notFound();
  return (
    <FruitPageClient
      universeId={universeId}
      universeData={universeData}
      fruits={getUniverseFruits(universeId)}
      modes={getGameModes("fruit", universeId)}
    />
  );
}
