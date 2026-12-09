import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getArenaData, getArenaUniverseIds } from "@/lib/arenas-data";
import { getGameModes } from "@/lib/game-modes";
import { getNevronData } from "@/lib/nevrons-data";
import { nevronImageSrc } from "@/types/nevrons";
import { BlurPageClient } from "../../flou/[universeId]/BlurPageClient";

/** Mode « Arène » : deviner le boss d'après son arène (image pixelisée qui se précise). */
export function generateStaticParams() {
  const ids = new Set(getArenaUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function ArenaPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const arenaData = getArenaData(universeId);
  if (!universeData || !arenaData) notFound();
  // Boss retirés du jeu de base (monstres de Clair Obscur) : repris du mode « Nevrons »
  // pour rester devinables dans l'Arène, avec leur image dans nevrons/.
  const ids = new Set(universeData.characters.map((c) => c.id));
  const monsters = (getNevronData(universeId)?.nevrons ?? [])
    .filter((n) => !ids.has(n.id) && arenaData.arenas.some((a) => a.characterId === n.id))
    .map((n) => ({ ...n, imageUrl: nevronImageSrc(universeId, n.id) }));
  const arenaUniverse = monsters.length > 0 ? { ...universeData, characters: [...universeData.characters, ...monsters] } : universeData;
  const known = new Set(arenaUniverse.characters.map((c) => c.id));
  const arenas = arenaData.arenas.filter((a) => known.has(a.characterId));
  return (
    <BlurPageClient
      universeId={universeId}
      universeData={arenaUniverse}
      imageIds={arenas.map((a) => a.characterId)}
      modes={getGameModes("arene", universeId)}
      arenas={arenas}
    />
  );
}
