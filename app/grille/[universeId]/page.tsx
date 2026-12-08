import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { GridPageClient } from "./GridPageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.gridFields)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function GridPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const gridFields = getUniverses().find((u) => u.id === universeId)?.gridFields;
  if (!universeData || !gridFields) notFound();
  return (
    <GridPageClient
      universeId={universeId}
      universeData={universeData}
      fields={gridFields}
      modes={getGameModes("grille", universeId)}
    />
  );
}
