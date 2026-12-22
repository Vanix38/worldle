import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getCarteData, getCarteUniverseIds } from "@/lib/carte-data";
import { getGameModes } from "@/lib/game-modes";
import { ModePageShell } from "@/components/ModePageShell";
import { CarteGuessBoard } from "@/components/CarteGuessBoard";

export function generateStaticParams() {
  const ids = new Set(getCarteUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function CartePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const carte = getCarteData(universeId);
  if (!universeData || !carte) notFound();
  const modes = getGameModes("carte", universeId);
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <CarteGuessBoard universeId={universeId} carte={carte} modes={modes} />
    </ModePageShell>
  );
}
