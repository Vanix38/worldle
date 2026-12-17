import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getIconicWeaponData, getIconicWeaponUniverseIds } from "@/lib/iconic-weapons-data";
import { getGameModes } from "@/lib/game-modes";
import { IconicWeaponPageClient } from "./IconicWeaponPageClient";

/** Mode « Arme iconique » : deviner à quel personnage appartient une arme iconique. */
export function generateStaticParams() {
  const ids = new Set(getIconicWeaponUniverseIds());
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function IconicWeaponPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const data = getIconicWeaponData(universeId);
  if (!universeData || !data) notFound();
  const known = new Set(universeData.characters.map((c) => c.id));
  const weapons = { ...data, weapons: data.weapons.filter((w) => known.has(w.characterId)) };
  return (
    <IconicWeaponPageClient
      universeId={universeId}
      universeData={universeData}
      weapons={weapons}
      modes={getGameModes("iconique", universeId)}
    />
  );
}
