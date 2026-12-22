"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { FriseModeData } from "@/types/frise";
import { ModePageShell } from "@/components/ModePageShell";
import { FriseBoard } from "@/components/FriseBoard";

interface FrisePageClientProps {
  universeId: string;
  universeData: UniverseData;
  frise: FriseModeData;
  modes?: GameModes | null;
}

export function FrisePageClient({ universeId, universeData, frise, modes }: FrisePageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <FriseBoard universeId={universeId} frise={frise} modes={modes} />
    </ModePageShell>
  );
}
