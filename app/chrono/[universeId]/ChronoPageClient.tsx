"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { ChronoClueField } from "@/lib/chrono-fields";
import { ModePageShell } from "@/components/ModePageShell";
import { ChronoBoard } from "@/components/ChronoBoard";

interface ChronoPageClientProps {
  universeId: string;
  universeData: UniverseData;
  fields: ChronoClueField[];
  modes?: GameModes | null;
}

export function ChronoPageClient({ universeId, universeData, fields, modes }: ChronoPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <ChronoBoard universeId={universeId} fields={fields} modes={modes} />
    </ModePageShell>
  );
}
