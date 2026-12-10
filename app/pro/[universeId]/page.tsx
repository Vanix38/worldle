import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getProData, getProUniverseIds } from "@/lib/pros-data";
import { getGameModes } from "@/lib/game-modes";
import { ProPageClient } from "./ProPageClient";

/** Mode « Joueurs pros » : deviner un joueur professionnel d'après sa photo (pixelisée), mode libre uniquement. */
export function generateStaticParams() {
  const ids = new Set(getProUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ProPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const proData = getProData(universeId);
  if (!universeData || !proData) notFound();
  return (
    <ProPageClient
      universeId={universeId}
      universeData={universeData}
      players={proData.players}
      modes={getGameModes("pro", universeId)}
    />
  );
}
