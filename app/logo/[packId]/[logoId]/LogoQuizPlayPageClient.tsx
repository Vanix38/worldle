"use client";

import Link from "next/link";
import { stripAccents } from "@/lib/utils";
import type { LogoQuizPack, LogoQuizSection } from "@/types/logo-quiz";
import type { GameModes } from "@/types/game-modes";
import { GameModeSwitch } from "@/components/GameModeSwitch";
import { LogoQuizBoard } from "@/components/logo-quiz/LogoQuizBoard";
import { getUniverseSkin } from "@/lib/universe-skin";

interface LogoQuizPlayPageClientProps {
  pack: LogoQuizPack;
  logoId: string;
  modes?: GameModes | null;
}

/** Nom de section, précédé de son onglet quand il ne le dit pas déjà (« Silhouettes · Europe »). */
function sectionTitle(section: LogoQuizSection): string {
  const tab = section.group?.name;
  if (!tab || section.name.toLowerCase().startsWith(tab.toLowerCase())) return section.name;
  return `${tab} · ${section.name}`;
}

export function LogoQuizPlayPageClient({ pack, logoId, modes }: LogoQuizPlayPageClientProps) {
  const hasBackground = Boolean(pack.backgroundImage?.trim());
  // Pack relié à un univers : même habillage que les autres modes de cet univers.
  const skin = getUniverseSkin(pack.relatedUniverseIds?.[0]);
  const themed = skin !== "neon";
  const section = pack.sections?.find((s) => s.logos.some((l) => l.id === logoId));
  const sectionLogos = section?.logos ?? pack.logos;
  const logoIndex = sectionLogos.findIndex((l) => l.id === logoId);
  const title =
    logoIndex >= 0
      ? `${section ? sectionTitle(section) : pack.name} · ${logoIndex + 1}/${sectionLogos.length}`
      : pack.name;

  return (
    <div className="relative min-h-screen" data-skin={themed ? skin : undefined}>
      {themed ? (
        hasBackground ? (
          <>
            <div
              className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
              style={{ backgroundImage: `url(${pack.backgroundImage!.trim()})` }}
            />
            <div className="wd-bg-veil fixed inset-0 -z-10" aria-hidden />
          </>
        ) : (
          <>
            <div className="wd-skin-bg fixed inset-0 -z-10" aria-hidden />
            <div className="wd-bg-veil fixed inset-0 -z-10 opacity-60" aria-hidden />
          </>
        )
      ) : hasBackground ? (
        <>
          <div
            className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${pack.backgroundImage!.trim()})` }}
          />
          <div className="fixed inset-0 -z-10 bg-black/50" aria-hidden />
        </>
      ) : (
        <>
          <div className="fixed inset-0 -z-10 bg-gradient-to-br from-slate-950 via-gray-900 to-slate-950" />
          <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-gray-800/20 via-transparent to-transparent" />
        </>
      )}

      <div className="mx-auto min-w-0 max-w-full px-2 py-4 sm:px-4 sm:py-6 md:px-6">
        <header className={`mb-6 flex items-center gap-2 ${themed ? "flex-wrap sm:flex-nowrap" : ""}`}>
          <div className={`flex min-w-0 justify-start ${themed ? "flex-1 sm:w-28 sm:flex-none" : "flex-1"}`}>
            <Link
              href={`/logo/${pack.id}${section?.group ? `#${section.group.id}` : ""}`}
              className={`min-h-[2.75rem] min-w-[2.75rem] text-sm transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 ${themed ? "inline-flex items-center font-semibold text-[var(--acc-link)]" : "font-medium text-gray-400"}`}
            >
              {stripAccents("← Liste")}
            </Link>
          </div>
          <h1
            className={
              themed
                ? "wd-title order-first min-w-0 basis-full break-words py-1 text-center !text-[clamp(1.25rem,3vw,1.9rem)] sm:order-none sm:basis-auto sm:flex-1"
                : "min-w-0 flex-1 truncate text-center text-lg font-bold text-white sm:text-xl"
            }
          >
            {stripAccents(title)}
          </h1>
          <div
            className={`min-w-0 justify-end ${themed ? "hidden sm:flex sm:w-28 sm:flex-none" : "flex flex-1"}`}
            aria-hidden
          />
        </header>

        <GameModeSwitch modes={modes} className="-mt-3 mb-5" />

        <LogoQuizBoard key={logoId} pack={pack} logoId={logoId} modes={modes} />
      </div>
    </div>
  );
}
