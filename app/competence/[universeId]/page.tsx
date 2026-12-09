import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getAbilityData, getAbilityUniverseIds } from "@/lib/abilities-data";
import { getGameModes } from "@/lib/game-modes";
import { AbilityPageClient } from "./AbilityPageClient";

export function generateStaticParams() {
  const ids = new Set(getAbilityUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function AbilityPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const abilities = getAbilityData(universeId);
  if (!universeData || !abilities) notFound();
  return (
    <AbilityPageClient
      universeId={universeId}
      universeData={universeData}
      abilities={abilities.characters}
      abilityKeys={abilities.keys}
      noun={abilities.noun}
      glyph={abilities.glyph}
      modes={getGameModes("competence", universeId)}
    />
  );
}
