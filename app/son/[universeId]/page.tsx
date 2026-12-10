import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getAbilitySounds, getAbilitySoundUniverseIds } from "@/lib/ability-sounds-data";
import { getGameModes } from "@/lib/game-modes";
import { SoundPageClient } from "./SoundPageClient";

export function generateStaticParams() {
  const ids = new Set(getAbilitySoundUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function SoundPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const sounds = getAbilitySounds(universeId);
  if (!universeData || Object.keys(sounds).length === 0) notFound();
  return (
    <SoundPageClient
      universeId={universeId}
      universeData={universeData}
      sounds={sounds}
      modes={getGameModes("son", universeId)}
    />
  );
}
