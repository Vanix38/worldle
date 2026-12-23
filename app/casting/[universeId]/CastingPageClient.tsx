"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { CastingEntry } from "@/types/casting";
import { ModePageShell } from "@/components/ModePageShell";
import { CastingGuessBoard } from "@/components/CastingGuessBoard";

interface CastingPageClientProps {
  universeId: string;
  universeData: UniverseData;
  entries: CastingEntry[];
  modes?: GameModes | null;
}

export function CastingPageClient({ universeId, universeData, entries, modes }: CastingPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <CastingGuessBoard universeId={universeId} entries={entries} modes={modes} />
    </ModePageShell>
  );
}
