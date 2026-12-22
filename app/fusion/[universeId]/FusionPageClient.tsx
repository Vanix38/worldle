"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { Fusion } from "@/types/fusions";
import { ModePageShell } from "@/components/ModePageShell";
import { FusionGuessBoard } from "@/components/FusionGuessBoard";

interface FusionPageClientProps {
  universeId: string;
  universeData: UniverseData;
  fusions: Record<string, Fusion>;
  modes?: GameModes | null;
}

export function FusionPageClient({ universeId, universeData, fusions, modes }: FusionPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <FusionGuessBoard universeId={universeId} fusions={fusions} modes={modes} />
    </ModePageShell>
  );
}
