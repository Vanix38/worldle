import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getThumbnailData, getThumbnailUniverseIds } from "@/lib/thumbnails-data";
import { getGameModes } from "@/lib/game-modes";
import { ModePageShell } from "@/components/ModePageShell";
import { ThumbnailGuessBoard } from "@/components/ThumbnailGuessBoard";

export function generateStaticParams() {
  const ids = new Set(getThumbnailUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function MiniaturePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getThumbnailData(universeId);
  if (!universeData || !data) notFound();
  const modes = getGameModes("miniature", universeId);
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <ThumbnailGuessBoard universeId={universeId} data={data} modes={modes} />
    </ModePageShell>
  );
}
