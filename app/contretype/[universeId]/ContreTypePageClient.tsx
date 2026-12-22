"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { ContreTypeData } from "@/types/contretype";
import { ModePageShell } from "@/components/ModePageShell";
import { ContreTypeBoard } from "@/components/ContreTypeBoard";

interface ContreTypePageClientProps {
  universeId: string;
  universeData: UniverseData;
  data: ContreTypeData;
  modes?: GameModes | null;
}

export function ContreTypePageClient({ universeId, universeData, data, modes }: ContreTypePageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <ContreTypeBoard universeId={universeId} data={data} modes={modes} />
    </ModePageShell>
  );
}
