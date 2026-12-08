"use client";

import Link from "next/link";
import { stripAccents } from "@/lib/utils";
import type { LogoQuizPack } from "@/types/logo-quiz";
import type { GameModes } from "@/types/game-modes";
import { GameModeSwitch } from "@/components/GameModeSwitch";
import { LogoQuizPackList } from "@/components/logo-quiz/LogoQuizPackList";
import { getUniverseSkin } from "@/lib/universe-skin";

interface LogoQuizPackPageClientProps {
  pack: LogoQuizPack;
  modes?: GameModes | null;
}

export function LogoQuizPackPageClient({ pack, modes }: LogoQuizPackPageClientProps) {
  const hasBackground = Boolean(pack.backgroundImage?.trim());
  // Pack relié à un univers : même habillage que les autres modes de cet univers.
  const skin = getUniverseSkin(pack.relatedUniverseIds?.[0]);
  const themed = skin !== "neon";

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
          <div className="fixed inset-0 -z-10 bg-gray-950/75" aria-hidden />
          <div
            className="fixed inset-0 -z-10 bg-gradient-to-b from-gray-950/40 via-transparent to-gray-950/80"
            aria-hidden
          />
        </>
      ) : (
        <>
          <div className="fixed inset-0 -z-10 bg-gradient-to-br from-slate-950 via-gray-900 to-slate-950" />
          <div className="fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-gray-800/20 via-transparent to-transparent" />
        </>
      )}

      <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-8">
        <header className={`mb-5 flex items-center gap-2 sm:mb-6 ${themed ? "flex-wrap sm:flex-nowrap" : ""}`}>
          <div className={`flex min-w-0 justify-start ${themed ? "flex-1 sm:w-28 sm:flex-none" : "flex-1"}`}>
            <Link
              href="/"
              className={`rounded-lg px-2 py-2 text-sm font-medium transition ${themed ? "font-semibold text-[var(--acc-link)]" : "text-gray-300"} hover:bg-white/5 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500`}
            >
              {stripAccents("← Accueil")}
            </Link>
          </div>
          <h1
            className={
              themed
                ? "wd-title order-first min-w-0 basis-full break-words py-1 text-center sm:order-none sm:basis-auto sm:flex-1"
                : "min-w-0 flex-1 truncate text-center text-xl font-bold tracking-tight text-white sm:text-2xl"
            }
          >
            {stripAccents(pack.name)}
          </h1>
          <div
            className={`min-w-0 justify-end ${themed ? "hidden sm:flex sm:w-28 sm:flex-none" : "flex flex-1"}`}
            aria-hidden
          />
        </header>

        <GameModeSwitch modes={modes} className="mb-5" />

        <div
          className={
            themed
              ? "wd-panel p-4 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-6"
              : "rounded-2xl border border-white/10 bg-gray-950/70 p-4 shadow-2xl shadow-black/40 backdrop-blur-md sm:p-6"
          }
        >
          {pack.description ? (
            <p className="mb-5 text-center text-sm leading-relaxed text-gray-300 sm:text-base">
              {stripAccents(pack.description)}
            </p>
          ) : null}

          <LogoQuizPackList pack={pack} />
        </div>
      </div>
    </div>
  );
}
