"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaLayerGroup, FaTrophy } from "react-icons/fa";
import type { GameModeKind } from "@/types/game-modes";
import { formatDailyDate } from "@/lib/daily";
import {
  formatDuration,
  getDailyLeaderboard,
  getUniverseRanking,
  leaderboardEnabled,
  type AggregateRankingRow,
  type LeaderboardRow,
} from "@/lib/leaderboard";
import { cartePointsFromAttempts } from "@/lib/carte";
import { getUniverseSkin } from "@/lib/universe-skin";
import { stripAccents } from "@/lib/utils";
import { GameModeIcon, gameModeLabel } from "@/components/GameModeSwitch";
import { DaySelector, PillTabs, RankingTable, useLeaderboardDay } from "@/components/leaderboard/LeaderboardShared";

interface LeaderboardPageClientProps {
  universeId: string;
  name: string;
  backgroundImage: string | null;
  kinds: { kind: GameModeKind; href: string }[];
}

/** Onglet « univers » : tous les défis du jour de l'univers (temps total). */
const ALL = "univers";
type Tab = GameModeKind | typeof ALL;

export function LeaderboardPageClient({ universeId, name, backgroundImage, kinds }: LeaderboardPageClientProps) {
  const skin = getUniverseSkin(universeId);
  const { offset, setOffset, day, me } = useLeaderboardDay();
  // Un seul mode à défi du jour : le classement de l'univers est le même que celui du mode.
  const hasUniverseTab = kinds.length > 1;
  const [tab, setTab] = useState<Tab>(hasUniverseTab ? ALL : (kinds[0]?.kind ?? "dle"));
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [totals, setTotals] = useState<AggregateRankingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const modes = useMemo(() => kinds.map((k) => k.kind), [kinds]);

  useEffect(() => {
    if (!day || !leaderboardEnabled) return;
    let cancelled = false;
    setRows(null);
    setTotals(null);
    setError(null);
    Promise.all([getDailyLeaderboard(universeId, day), hasUniverseTab ? getUniverseRanking(universeId, day, modes) : []])
      .then(([r, t]) => {
        if (cancelled) return;
        setRows(r);
        setTotals(t);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [universeId, day, hasUniverseTab, modes]);

  const countByKind = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.mode, (m.get(r.mode) ?? 0) + 1);
    return m;
  }, [rows]);
  const current = tab === ALL ? null : kinds.find((k) => k.kind === tab);
  const visible = rows === null ? null : rows.filter((r) => r.mode === tab);
  const playHref = current?.href ?? kinds[0]?.href ?? `/game/${universeId}`;
  const firstLink =
    offset === 0 ? (
      <Link href={playHref} className="font-semibold text-[var(--acc-link,#a99bff)] hover:text-white">
        {stripAccents("Sois le premier !")}
      </Link>
    ) : null;

  return (
    <div className="relative min-h-screen" data-skin={skin === "neon" ? undefined : skin}>
      {backgroundImage ? (
        <>
          <div
            className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
            style={{ backgroundImage: `url(${backgroundImage})` }}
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
              href="/classement"
              className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-[var(--acc-link)] transition hover:text-white"
            >
              {stripAccents("← Classements")}
            </Link>
          </div>
          <h1 className="wd-title order-first min-w-0 basis-full truncate py-1 text-center text-xl sm:order-none sm:basis-auto sm:flex-[2] sm:text-3xl">
            {stripAccents(name)}
          </h1>
          <div className="flex min-w-0 flex-1 justify-end">
            <Link
              href={playHref}
              className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-[var(--acc-link)] transition hover:text-white"
            >
              {stripAccents("Jouer →")}
            </Link>
          </div>
        </header>

        <h2 className="mb-4 flex items-center justify-center gap-2 text-center font-display text-lg font-bold uppercase tracking-[0.08em] text-white">
          <FaTrophy className="h-4 w-4 text-[#ffd23f]" aria-hidden />
          {stripAccents("Classement du défi du jour")}
        </h2>

        <div className="mb-3">
          <DaySelector offset={offset} onChange={setOffset} />
        </div>

        {kinds.length > 1 ? (
          <div className="mb-4">
            <PillTabs<Tab>
              label="Classements de l'univers"
              value={tab}
              onChange={setTab}
              tabs={[
                {
                  id: ALL,
                  label: "Tous les modes",
                  icon: <FaLayerGroup className="h-3.5 w-3.5" aria-hidden />,
                  badge: totals?.length,
                },
                ...kinds.map((k) => ({
                  id: k.kind as Tab,
                  label: gameModeLabel(k.kind),
                  icon: <GameModeIcon kind={k.kind} />,
                  badge: countByKind.get(k.kind),
                })),
              ]}
            />
          </div>
        ) : null}

        <section className="wd-panel p-3 sm:p-4">
          <p className="mb-3 text-center text-sm text-gray-400">
            {day
              ? stripAccents(
                  tab === ALL
                    ? `Défis du ${formatDailyDate(day)} · tous les modes (${kinds.length}) : classé par défis réussis, puis par temps total`
                    : `Défi du ${formatDailyDate(day)} · classé par ${tab === "carte" ? "points" : "essais"}, puis par temps`
                )
              : null}
          </p>
          {tab === ALL ? (
            <RankingTable
              rows={totals}
              error={error}
              me={me}
              empty={<>{stripAccents("Personne n'a encore réussi de défi dans cet univers. ")}{firstLink}</>}
              columns={[
                {
                  header: "Défis",
                  cell: (r) => (
                    <span className={r.count === kinds.length ? "text-emerald-300" : undefined}>
                      {r.count}/{kinds.length}
                    </span>
                  ),
                },
                { header: "Temps total", cell: (r) => formatDuration(r.durationMs) },
                { header: "Essais", cell: (r) => r.attempts },
              ]}
            />
          ) : (
            <RankingTable
              rows={visible}
              error={error}
              me={me}
              empty={<>{stripAccents("Personne n'a encore réussi ce défi. ")}{firstLink}</>}
              columns={[
                tab === "carte"
                  ? { header: "Points", cell: (r) => cartePointsFromAttempts(r.attempts).toLocaleString("fr-FR") }
                  : { header: "Essais", cell: (r) => r.attempts },
                { header: "Temps", cell: (r) => formatDuration(r.durationMs) },
              ]}
            />
          )}
        </section>
      </div>
    </div>
  );
}
