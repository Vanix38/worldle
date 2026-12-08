import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getArenaData, getArenaUniverseIds } from "@/lib/arenas-data";
import { getGameModes } from "@/lib/game-modes";
import { BlurPageClient } from "../../flou/[universeId]/BlurPageClient";

/** Mode « Arène » : deviner le boss d'après son arène (image pixelisée qui se précise). */
export function generateStaticParams() {
  const ids = new Set(getArenaUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ArenaPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const arenaData = getArenaData(universeId);
  if (!universeData || !arenaData) notFound();
  const ids = new Set(universeData.characters.map((c) => c.id));
  const arenas = arenaData.arenas.filter((a) => ids.has(a.characterId));
  return (
    <BlurPageClient
      universeId={universeId}
      universeData={universeData}
      imageIds={arenas.map((a) => a.characterId)}
      modes={getGameModes("arene", universeId)}
      arenas={arenas}
    />
  );
}
