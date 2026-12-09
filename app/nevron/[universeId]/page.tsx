import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getNevronData, getNevronUniverseIds } from "@/lib/nevrons-data";
import { getGameModes } from "@/lib/game-modes";
import { NevronPageClient } from "./NevronPageClient";

/** Mode « Nevrons » : deviner le nom d'un monstre d'après son image (nette, sans flou). */
export function generateStaticParams() {
  const ids = new Set(getNevronUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function NevronPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const nevronData = getNevronData(universeId);
  if (!universeData || !nevronData) notFound();
  return (
    <NevronPageClient
      universeId={universeId}
      universeData={universeData}
      nevrons={nevronData.nevrons}
      modes={getGameModes("nevron", universeId)}
    />
  );
}
