"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { StatsData } from "@/types/stats";
import { ModePageShell } from "@/components/ModePageShell";
import { PlusMoinsBoard } from "@/components/PlusMoinsBoard";

interface PlusMoinsPageClientProps {
  universeId: string;
  universeData: UniverseData;
  data: StatsData;
  modes?: GameModes | null;
}

export function PlusMoinsPageClient({ universeId, universeData, data, modes }: PlusMoinsPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <PlusMoinsBoard universeId={universeId} data={data} modes={modes} />
    </ModePageShell>
  );
}
