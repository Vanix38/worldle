"use client";

import Link from "next/link";
import { stripAccents } from "@/lib/utils";
import type { UniverseData } from "@/types/game";
import { UniverseDataProvider } from "@/contexts/UniverseDataContext";
import { GameBoard } from "@/components/GameBoard";
import { SpoilerProgressGate } from "@/components/SpoilerProgressGate";
import { ProgressSettingsLink } from "@/components/ProgressSettingsLink";
import { getUniverseSkin } from "@/lib/universe-skin";
import type { GameModes } from "@/types/game-modes";
import { GameModeSwitch } from "@/components/GameModeSwitch";

interface GamePageClientProps {
  universeId: string;
  universeData: UniverseData;
  modes?: GameModes | null;
}

export function GamePageClient({ universeId, universeData, modes }: GamePageClientProps) {
  const hasBackground = Boolean(universeData.backgroundImage?.trim());
  const skin = getUniverseSkin(universeId);

  return (
    <UniverseDataProvider universeData={universeData}>
      <div className="relative min-h-screen" data-skin={skin === "neon" ? undefined : skin}>
        {/* Fond */}
        {hasBackground ? (
          <>
            <div
              className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
              style={{ backgroundImage: `url(${universeData.backgroundImage!.trim()})` }}
            />
            <div className="wd-bg-veil fixed inset-0 -z-10" aria-hidden />
          </>
        ) : (
          <>
            <div className="wd-skin-bg fixed inset-0 -z-10" aria-hidden />
            <div className="wd-bg-veil fixed inset-0 -z-10 opacity-60" aria-hidden />
          </>
        )}

        <div className="mx-auto min-w-0 max-w-[1400px] px-2 py-4 sm:px-4 sm:py-6 md:px-6">
          <header className="mb-3 flex flex-wrap items-center gap-x-2 sm:mb-5 sm:flex-nowrap">
            <div className="flex flex-none justify-start sm:min-w-0 sm:flex-1">
              <Link
                href="/"
                aria-label={stripAccents("Accueil")}
                className="inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center text-sm font-semibold text-[var(--acc-link)] transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
              >
                <span aria-hidden className="text-lg sm:text-sm">←</span>
                <span className="hidden sm:inline">&nbsp;{stripAccents("Accueil")}</span>
              </Link>
            </div>
            {/* Mobile : flèche et titre sur la même ligne (le pr-11 recentre le titre). */}
            <h1 className="wd-title min-w-0 flex-1 truncate py-1 pr-11 text-center text-xl sm:flex-[2] sm:pr-0 sm:text-3xl">
              {stripAccents(universeData.name)}
            </h1>
            <div className="flex min-w-0 basis-full justify-center max-sm:empty:hidden sm:flex-1 sm:basis-auto sm:justify-end">
              <ProgressSettingsLink universeId={universeId} />
            </div>
          </header>

          <GameModeSwitch modes={modes} className="mb-3 sm:-mt-2 sm:mb-5" />

          <SpoilerProgressGate universeId={universeId}>
            <GameBoard universeId={universeId} modes={modes} />
          </SpoilerProgressGate>
        </div>
      </div>
    </UniverseDataProvider>
  );
}
