import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getKitData, getKitUniverseIds } from "@/lib/kits-data";
import { getGameModes } from "@/lib/game-modes";
import { KitPageClient } from "./KitPageClient";

export function generateStaticParams() {
  const ids = new Set(getKitUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function KitPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getKitData(universeId);
  if (!universeData || !data) notFound();
  return (
    <KitPageClient
      universeId={universeId}
      universeData={universeData}
      kits={data.characters}
      modes={getGameModes("kit", universeId)}
    />
  );
}
