"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  FaBook,
  FaColumns,
  FaObjectGroup,
  FaTrophy,
} from "react-icons/fa";
import { Button } from "@/components/ui/Button";
import { RulesModal } from "@/components/RulesModal";
import { OnboardingModal } from "@/components/OnboardingModal";
import { PlayerPseudoButton } from "@/components/PlayerPseudo";
import { ColumnsModal } from "@/components/ColumnsModal";
import { SpecificSymbolsLegendModal } from "@/components/SpecificSymbolsLegendModal";
import { PageTransition } from "./PageTransition";
import { stripAccents } from "@/lib/utils";

interface GameLayoutProps {
  children: React.ReactNode;
}

export function GameLayout({ children }: GameLayoutProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const [hasSpecificSymbols, setHasSpecificSymbols] = useState(false);
  const pathname = usePathname();
  const basePath = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/^\/+|\/+$/g, "");
  const prefix = basePath ? `/${basePath}` : "";
  const pathSansBase =
    prefix && pathname.startsWith(prefix) ? pathname.slice(prefix.length) || "/" : pathname;
  const gameUniverseMatch = pathSansBase.match(/^\/game\/([^/]+)/);
  const columnsUniverseId = gameUniverseMatch?.[1] ?? null;
  const onLeaderboard = /^\/classement(\/|$)/.test(pathSansBase);

  useEffect(() => {
    if (!columnsUniverseId) {
      setColumnsOpen(false);
      setSymbolsOpen(false);
      setHasSpecificSymbols(false);
      return;
    }

    let cancelled = false;
    const bp = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/^\/+|\/+$/g, "");
    const segments = [
      bp,
      "api",
      "universe",
      encodeURIComponent(columnsUniverseId),
      "specific-symbols",
    ].filter(Boolean);
    const path = `/${segments.join("/")}`.replace(/\/{2,}/g, "/");

    void fetch(path)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { symbols?: unknown[] } | null) => {
        if (cancelled) return;
        setHasSpecificSymbols(Array.isArray(data?.symbols) && data.symbols.length > 0);
      })
      .catch(() => {
        if (!cancelled) setHasSpecificSymbols(false);
      });

    return () => {
      cancelled = true;
    };
  }, [columnsUniverseId]);

  useEffect(() => {
    if (!columnsUniverseId) {
      setColumnsOpen(false);
      setSymbolsOpen(false);
    }
  }, [columnsUniverseId]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-ocean-600 focus:px-4 focus:py-2 focus:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
      >
        Aller au contenu
      </a>

      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-gray-950/85 backdrop-blur">
        <nav
          className="mx-auto flex max-w-5xl items-center gap-1.5 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3"
          aria-label="Navigation principale"
        >
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2.5 font-display text-lg font-bold text-white transition hover:text-ocean-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 sm:text-xl"
          >
            <span className="wd-logo-mark" aria-hidden>
              <i className="bg-emerald-400" />
              <i className="bg-amber-400" />
              <i className="bg-red-400" />
              <i className="bg-ocean-500" />
            </span>
            Worlddle
          </Link>

          <div className="min-w-0 flex-1" aria-hidden />

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <Link
              href="/classement"
              title={stripAccents("Classement")}
              aria-label={stripAccents("Classement")}
              aria-current={onLeaderboard ? "page" : undefined}
              className={`wd-btn inline-flex min-h-[2.5rem] shrink-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900 sm:px-3 ${
                onLeaderboard ? "bg-white/10 text-white" : "text-gray-300 hover:bg-gray-700/50 hover:text-white"
              }`}
            >
              <FaTrophy className="h-4 w-4 text-[#ffd23f]" aria-hidden />
              {/* Sur mobile, dans le jeu (boutons Symboles + Colonnes en plus), seulement le trophée. */}
              <span className={columnsUniverseId ? "hidden sm:inline" : undefined}>{stripAccents("Classement")}</span>
            </Link>
            {columnsUniverseId && hasSpecificSymbols ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSymbolsOpen(true)}
                title={stripAccents("Symboles")}
                className="inline-flex size-9 shrink-0 items-center justify-center px-0 sm:size-auto sm:gap-1.5 sm:px-3"
                aria-label={stripAccents("Légende des symboles de l'univers")}
              >
                <FaObjectGroup className="h-4 w-4 opacity-90" aria-hidden />
                <span className="hidden sm:inline">{stripAccents("Symboles")}</span>
              </Button>
            ) : null}
            {columnsUniverseId ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setColumnsOpen(true)}
                title={stripAccents("Colonnes")}
                className="inline-flex size-9 shrink-0 items-center justify-center px-0 sm:size-auto sm:gap-1.5 sm:px-3"
                aria-label={stripAccents("Description des colonnes de l'univers")}
              >
                <FaColumns className="h-4 w-4 opacity-90" aria-hidden />
                <span className="hidden sm:inline">{stripAccents("Colonnes")}</span>
              </Button>
            ) : null}
            <PlayerPseudoButton />
            <Button
              variant="ghost"
              size="sm"
              title={stripAccents("Règles")}
              onClick={() => setRulesOpen(true)}
              className="inline-flex size-9 shrink-0 items-center justify-center px-0 sm:size-auto sm:gap-1.5 sm:px-3"
              aria-label={stripAccents("Comment jouer ?")}
            >
              <FaBook className="h-4 w-4 opacity-90" aria-hidden />
              <span className="hidden sm:inline">{stripAccents("Règles")}</span>
            </Button>
          </div>
        </nav>
      </header>

      <main
        id="main-content"
        className="min-h-[calc(100vh-8rem)] min-w-0 max-w-full overflow-x-auto lg:overflow-x-hidden"
      >
        <PageTransition>{children}</PageTransition>
      </main>

          <footer className="border-t border-white/[0.08] bg-gray-950/80 py-5">
        <div className="mx-auto max-w-5xl px-4 text-center text-sm text-gray-500 sm:px-6">
          {stripAccents("Worlddle – Devine le personnage ou l'icône")}
        </div>
      </footer>

      <RulesModal isOpen={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ColumnsModal
        universeId={columnsUniverseId}
        isOpen={columnsOpen}
        onClose={() => setColumnsOpen(false)}
      />
      <SpecificSymbolsLegendModal
        universeId={columnsUniverseId}
        isOpen={symbolsOpen}
        onClose={() => setSymbolsOpen(false)}
      />
      <OnboardingModal />
    </>
  );
}
