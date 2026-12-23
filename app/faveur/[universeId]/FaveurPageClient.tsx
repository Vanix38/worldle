"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { Boon } from "@/types/faveurs";
import { ModePageShell } from "@/components/ModePageShell";
import { FaveurGuessBoard } from "@/components/FaveurGuessBoard";

interface FaveurPageClientProps {
  universeId: string;
  universeData: UniverseData;
  boons: Boon[];
  modes?: GameModes | null;
}

export function FaveurPageClient({ universeId, universeData, boons, modes }: FaveurPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <FaveurGuessBoard universeId={universeId} boons={boons} modes={modes} />
    </ModePageShell>
  );
}
