"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { Election } from "@/types/elections";
import { ModePageShell } from "@/components/ModePageShell";
import { ElectionGuessBoard } from "@/components/ElectionGuessBoard";

interface ElectionPageClientProps {
  universeId: string;
  universeData: UniverseData;
  elections: Election[];
  modes?: GameModes | null;
}

export function ElectionPageClient({ universeId, universeData, elections, modes }: ElectionPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <ElectionGuessBoard universeId={universeId} elections={elections} modes={modes} />
    </ModePageShell>
  );
}
