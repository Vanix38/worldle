import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getPerkData, getPerkUniverseIds } from "@/lib/perks-data";
import { getGameModes } from "@/lib/game-modes";
import { PerkPageClient } from "./PerkPageClient";

export function generateStaticParams() {
  const ids = new Set(getPerkUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function PerkPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const perks = getPerkData(universeId);
  if (!universeData || !perks) notFound();
  return (
    <PerkPageClient
      universeId={universeId}
      universeData={universeData}
      perks={perks.characters}
      modes={getGameModes("perk", universeId)}
    />
  );
}
