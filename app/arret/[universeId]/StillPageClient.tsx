"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { StillsData } from "@/types/stills";
import { ModePageShell } from "@/components/ModePageShell";
import { StillGuessBoard } from "@/components/StillGuessBoard";

interface StillPageClientProps {
  universeId: string;
  universeData: UniverseData;
  data: StillsData;
  modes?: GameModes | null;
}

export function StillPageClient({ universeId, universeData, data, modes }: StillPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <StillGuessBoard universeId={universeId} answers={data.answers} stills={data.stills} modes={modes} />
    </ModePageShell>
  );
}
