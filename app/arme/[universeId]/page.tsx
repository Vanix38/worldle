import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getItemData, getItemUniverseIds } from "@/lib/items-data";
import { getGameModes } from "@/lib/game-modes";
import { ItemPageClient } from "../../objet/[universeId]/ItemPageClient";

/** Mode « Armes » : même jeu que « Objets », sur data/weapons/<univers>.json. */
export function generateStaticParams() {
  const ids = new Set(getItemUniverseIds("arme"));
  const params = getUniverses()
    .filter((u) => ids.has(u.id))
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function WeaponPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universeData = getUniverseData(universeId);
  const weaponData = getItemData(universeId, "arme");
  if (!universeData || !weaponData) notFound();
  return (
    <ItemPageClient
      universeId={universeId}
      universeData={universeData}
      items={weaponData.items}
      modes={getGameModes("arme", universeId)}
      variant="arme"
    />
  );
}
