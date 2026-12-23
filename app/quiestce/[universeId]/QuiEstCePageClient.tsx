"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { ModePageShell } from "@/components/ModePageShell";
import { QuiEstCeBoard } from "@/components/QuiEstCeBoard";

interface QuiEstCePageClientProps {
  universeId: string;
  universeData: UniverseData;
  imageIds: string[];
  modes?: GameModes | null;
}

export function QuiEstCePageClient({ universeId, universeData, imageIds, modes }: QuiEstCePageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <QuiEstCeBoard universeId={universeId} imageIds={imageIds} modes={modes} />
    </ModePageShell>
  );
}
