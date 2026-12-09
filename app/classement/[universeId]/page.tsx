import { notFound } from "next/navigation";
import { getUniverseData, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import type { GameModeKind } from "@/types/game-modes";
import { DAILY_SLOTS } from "@/lib/daily";
import { LeaderboardPageClient } from "./LeaderboardPageClient";

export function generateStaticParams() {
  return getUniverses().map((u) => ({ universeId: u.id }));
}

export default async function LeaderboardPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  if (!universe) notFound();
  const modes = getGameModes("dle", universeId);
  // Modes à défi du jour de cet univers : les modes « Libre » (Puzzle, Armes, Grille, Logos) n'ont pas de classement
  // (un mode a un défi du jour s'il a un créneau dans DAILY_SLOTS).
  const links = modes ? [modes.current, ...modes.others] : [];
  const kinds: { kind: GameModeKind; href: string }[] = [
    { kind: "dle", href: `/game/${universeId}` },
    ...links
      .filter((l) => l.kind !== "dle" && l.kind in DAILY_SLOTS && l.id === universeId)
      .map((l) => ({ kind: l.kind, href: l.href })),
  ];
  return (
    <LeaderboardPageClient
      universeId={universeId}
      name={universe.name}
      backgroundImage={getUniverseData(universeId)?.backgroundImage?.trim() || null}
      kinds={kinds}
    />
  );
}
