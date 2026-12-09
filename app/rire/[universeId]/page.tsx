import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { getLaughUniverseIds, getUniverseLaughs } from "@/lib/laughs-data";
import { LaughPageClient } from "./LaughPageClient";

export function generateStaticParams() {
  const ids = new Set(getLaughUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function LaughPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const laughs = getUniverseLaughs(universeId);
  if (!universeData || Object.keys(laughs).length === 0) notFound();
  return (
    <LaughPageClient
      universeId={universeId}
      universeData={universeData}
      laughs={laughs}
      modes={getGameModes("rire", universeId)}
    />
  );
}
