import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getContreTypeData, getContreTypeUniverseIds } from "@/lib/contretype-data";
import { getGameModes } from "@/lib/game-modes";
import { ContreTypePageClient } from "./ContreTypePageClient";

export function generateStaticParams() {
  const ids = new Set(getContreTypeUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ContreTypePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getContreTypeData(universeId);
  if (!universeData || !data) notFound();
  return (
    <ContreTypePageClient
      universeId={universeId}
      universeData={universeData}
      data={data}
      modes={getGameModes("contretype", universeId)}
    />
  );
}
