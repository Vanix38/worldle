import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getItemData, getItemUniverseIds } from "@/lib/items-data";
import { getGameModes } from "@/lib/game-modes";
import { ItemPageClient } from "./ItemPageClient";

export function generateStaticParams() {
  const ids = new Set(getItemUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ItemPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const itemData = getItemData(universeId);
  if (!universeData || !itemData) notFound();
  return (
    <ItemPageClient
      universeId={universeId}
      universeData={universeData}
      items={itemData.items}
      modes={getGameModes("objet", universeId)}
    />
  );
}
