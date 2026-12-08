"use client";

import Link from "next/link";
import { stripAccents } from "@/lib/utils";
import type { UniverseData } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { TitanData } from "@/types/titans";
import { UniverseDataProvider } from "@/contexts/UniverseDataContext";
import { GameModeSwitch } from "@/components/GameModeSwitch";
import { TitanGuessBoard } from "@/components/TitanGuessBoard";
import { SpoilerProgressGate } from "@/components/SpoilerProgressGate";
import { getUniverseSkin } from "@/lib/universe-skin";

interface TitanPageClientProps {
  universeId: string;
  universeData: UniverseData;
  titans: TitanData["characters"];
  modes?: GameModes | null;
}

export function TitanPageClient({ universeId, universeData, titans, modes }: TitanPageClientProps) {
  const hasBackground = Boolean(universeData.backgroundImage?.trim());
  const skin = getUniverseSkin(universeId);

  return (
    <UniverseDataProvider universeData={universeData}>
      <div className="relative min-h-screen" data-skin={skin === "neon" ? undefined : skin}>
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

        <div className="mx-auto min-w-0 max-w-3xl px-2 py-4 sm:px-4 sm:py-6 md:px-6">
          <header className="mb-5 flex flex-wrap items-center gap-x-2 sm:flex-nowrap">
            <div className="flex min-w-0 flex-1 justify-start">
              <Link
                href="/"
                className="inline-flex min-h-[2.75rem] min-w-[2.75rem] items-center text-sm font-semibold text-[var(--acc-link)] transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
              >
                {stripAccents("← Accueil")}
              </Link>
            </div>
            <h1 className="wd-title order-first min-w-0 basis-full truncate py-1 text-center text-xl sm:order-none sm:basis-auto sm:flex-[2] sm:text-3xl">
              {stripAccents(universeData.name)}
            </h1>
            <div className="flex min-w-0 flex-1 justify-end" aria-hidden />
          </header>

          <GameModeSwitch modes={modes} className="-mt-2 mb-5" />

          {/* Les Titans révèlent beaucoup de l'intrigue : progression obligatoire, comme le dle. */}
          <SpoilerProgressGate universeId={universeId}>
            <TitanGuessBoard universeId={universeId} titans={titans} modes={modes} />
          </SpoilerProgressGate>
        </div>
      </div>
    </UniverseDataProvider>
  );
}
