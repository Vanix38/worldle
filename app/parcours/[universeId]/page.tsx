import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getRevealData, getRevealUniverseIds } from "@/lib/reveal-data";
import { getGameModes } from "@/lib/game-modes";
import { ModePageShell } from "@/components/ModePageShell";
import { RevealGuessBoard } from "@/components/RevealGuessBoard";

export function generateStaticParams() {
  const ids = new Set(getRevealUniverseIds("parcours"));
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ParcoursPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getRevealData("parcours", universeId);
  if (!universeData || !data) notFound();
  const modes = getGameModes("parcours", universeId);
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <RevealGuessBoard kind="parcours" universeId={universeId} data={data} modes={modes} />
    </ModePageShell>
  );
}
