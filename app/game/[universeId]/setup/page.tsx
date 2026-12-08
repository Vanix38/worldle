import { notFound } from "next/navigation";
import { getUniverses, getUniverseData } from "@/lib/universes-data";
import { universeNeedsSetup } from "@/lib/spoiler-progress";
import { getGameModes } from "@/lib/game-modes";
import { SetupPageClient } from "./SetupPageClient";
import { SetupRedirect } from "./SetupRedirect";

export function generateStaticParams() {
  return getUniverses().map((u) => ({ universeId: u.id }));
}

export default async function SetupPage({
  params,
}: {
  params: Promise<{ universeId: string }>;
}) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  if (!universeData) notFound();
  if (!universeNeedsSetup(universeData)) {
    return <SetupRedirect universeId={universeId} />;
  }
  return (
    <SetupPageClient
      universeId={universeId}
      universeData={universeData}
      modes={getGameModes("dle", universeId)}
    />
  );
}
