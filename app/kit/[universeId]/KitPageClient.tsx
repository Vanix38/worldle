"use client";

import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { KitAbility } from "@/types/kits";
import { ModePageShell } from "@/components/ModePageShell";
import { KitGuessBoard } from "@/components/KitGuessBoard";

interface KitPageClientProps {
  universeId: string;
  universeData: UniverseData;
  kits: Record<string, KitAbility[]>;
  modes?: GameModes | null;
}

export function KitPageClient({ universeId, universeData, kits, modes }: KitPageClientProps) {
  return (
    <ModePageShell universeId={universeId} universeData={universeData} modes={modes}>
      <KitGuessBoard universeId={universeId} kits={kits} modes={modes} />
    </ModePageShell>
  );
}
