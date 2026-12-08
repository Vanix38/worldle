import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getImplantData, getImplantUniverseIds } from "@/lib/implants-data";
import { getGameModes } from "@/lib/game-modes";
import { ImplantPageClient } from "./ImplantPageClient";

export function generateStaticParams() {
  const ids = new Set(getImplantUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ImplantPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const implants = getImplantData(universeId);
  if (!universeData || !implants) notFound();
  return (
    <ImplantPageClient
      universeId={universeId}
      universeData={universeData}
      implants={implants.characters}
      modes={getGameModes("implant", universeId)}
    />
  );
}
