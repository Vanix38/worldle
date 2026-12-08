import { notFound } from "next/navigation";
import { getUniverseData, getUniverseMusic, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { MusicPageClient } from "./MusicPageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.musicMode)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function MusicPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  const universeData = getUniverseData(universeId);
  if (!universe?.musicMode || !universeData) notFound();
  return (
    <MusicPageClient
      universeId={universeId}
      universeData={universeData}
      tracks={getUniverseMusic(universeId)}
      modes={getGameModes("musique", universeId)}
    />
  );
}
