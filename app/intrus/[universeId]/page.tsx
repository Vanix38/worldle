import { notFound } from "next/navigation";
import { getUniverseData } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { getIntrusConfig, getIntrusUniverseIds } from "@/lib/intrus-data";
import { IntrusPageClient } from "./IntrusPageClient";

export function generateStaticParams() {
  const params = getIntrusUniverseIds().map((universeId) => ({ universeId }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function IntrusPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const config = getIntrusConfig(universeId);
  if (!universeData || !config) notFound();
  return (
    <IntrusPageClient
      universeId={universeId}
      universeData={universeData}
      fields={config.fields}
      imageIds={config.imageIds}
      modes={getGameModes("intrus", universeId)}
    />
  );
}
