"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaGlobeEurope, FaThLarge, FaTrophy } from "react-icons/fa";
import { formatDailyDate } from "@/lib/daily";
import {
  formatDuration,
  getDailyActivity,
  getGeneralResults,
  leaderboardEnabled,
  type GeneralResultRow,
} from "@/lib/leaderboard";
import { stripAccents } from "@/lib/utils";
import { gameModeLabel } from "@/components/GameModeSwitch";
import { DaySelector, PillTabs, RankingTable, useLeaderboardDay } from "@/components/leaderboard/LeaderboardShared";

interface UniverseCard {
  id: string;
  name: string;
  logo: string | null;
  banner: string | null;
}

interface ClassementHomeClientProps {
  groups: { id: string; label: string; universes: UniverseCard[] }[];
}

type Tab = "general" | "univers";

export function ClassementHomeClient({ groups }: ClassementHomeClientProps) {
  const { offset, setOffset, day, me } = useLeaderboardDay();
  const [tab, setTab] = useState<Tab>("general");
  const [general, setGeneral] = useState<GeneralResultRow[] | null>(null);
  const [activity, setActivity] = useState<Record<string, number> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const universeNames = useMemo(
    () => new Map(groups.flatMap((g) => g.universes.map((u) => [u.id, u.name] as const))),
    [groups]
  );

  useEffect(() => {
    if (!day || !leaderboardEnabled) return;
    let cancelled = false;
    setGeneral(null);
    setActivity(null);
    setError(null);
    Promise.all([getGeneralResults(day, "dle"), getDailyActivity(day)])
      .then(([g, a]) => {
        if (cancelled) return;
        setGeneral(g);
        setActivity(a);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [day]);

  return (
    <div className="mx-auto min-w-0 max-w-5xl px-2 py-6 sm:px-6 sm:py-10">
      <header className="mb-6 text-center">
        <h1 className="flex items-center justify-center gap-3 font-display text-3xl font-bold text-white sm:text-5xl">
          <FaTrophy className="h-7 w-7 text-[#ffd23f] sm:h-9 sm:w-9" aria-hidden />
          {stripAccents("Classement")}
        </h1>
        <p className="mt-2 text-sm text-gray-400 sm:text-base">
          {stripAccents("Les meilleurs joueurs des défis du jour (même défi pour tout le monde, nouveau défi à minuit).")}
        </p>
      </header>

      <div className="mb-3">
        <DaySelector offset={offset} onChange={setOffset} />
      </div>
      <div className="mb-5">
        <PillTabs<Tab>
          label="Type de classement"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "general", label: "Général", icon: <FaGlobeEurope className="h-3.5 w-3.5" aria-hidden /> },
            { id: "univers", label: "Par univers", icon: <FaThLarge className="h-3.5 w-3.5" aria-hidden /> },
          ]}
        />
      </div>

      {tab === "general" ? (
        <section className="wd-panel mx-auto max-w-3xl p-3 sm:p-4">
          <h2 className="mb-1 text-center font-display text-base font-bold sm:text-lg uppercase tracking-[0.08em] text-white">
            {stripAccents(`Mode ${gameModeLabel("dle")} · tous les univers`)}
          </h2>
          <p className="mb-3 text-center text-sm text-gray-400">
            {day
              ? stripAccents(
                  `Défis du ${formatDailyDate(day)} : chaque défi réussi, classé par essais, puis par temps`
                )
              : null}
          </p>
          <RankingTable
            rows={general}
            error={error}
            me={me}
            empty={stripAccents("Personne n'a encore réussi de défi du jour.")}
            subline={(r) => (
              <Link href={`/classement/${r.universeId}`} className="text-[var(--acc-link,#a99bff)]">
                {stripAccents(universeNames.get(r.universeId) ?? r.universeId)}
              </Link>
            )}
            columns={[
              { header: "Essais", cell: (r) => r.attempts },
              { header: "Temps", cell: (r) => formatDuration(r.durationMs) },
              {
                header: "Univers",
                wide: true,
                cell: (r) => (
                  <Link href={`/classement/${r.universeId}`} className="text-[var(--acc-link,#a99bff)] hover:text-white">
                    {stripAccents(universeNames.get(r.universeId) ?? r.universeId)}
                  </Link>
                ),
              },
            ]}
          />
        </section>
      ) : (
        <div>
          <p className="mb-5 text-center text-sm text-gray-400">
            {stripAccents("Choisis un univers : classement de chaque mode et classement de tous ses défis du jour (temps total).")}
          </p>
          {groups.map((g) => (
            <section key={g.id} aria-labelledby={`cl-${g.id}`} className="mb-8">
              <h2
                id={`cl-${g.id}`}
                className="mb-3 text-center font-display text-lg font-bold uppercase tracking-[0.08em] text-white"
              >
                {stripAccents(g.label)}
              </h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4">
                {g.universes.map((u) => {
                  const players = activity?.[u.id] ?? 0;
                  return (
                    <li key={u.id}>
                      <Link
                        href={`/classement/${u.id}`}
                        className="relative flex h-[4.5rem] flex-col items-center justify-center overflow-hidden rounded-2xl border border-gray-700 px-3 py-2 transition hover:-translate-y-0.5 hover:border-ocean-500 sm:h-[5rem]"
                        style={
                          u.banner
                            ? {
                                backgroundImage: `linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.65)), url(${u.banner})`,
                                backgroundSize: "cover",
                                backgroundPosition: "center",
                              }
                            : { backgroundColor: "rgba(16, 18, 27, 0.95)" }
                        }
                        aria-label={stripAccents(`Classement ${u.name}`)}
                      >
                        {u.logo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={u.logo} alt="" className="max-h-9 w-auto max-w-full object-contain sm:max-h-10" />
                        ) : (
                          <span className="text-center text-sm font-semibold text-white">{stripAccents(u.name)}</span>
                        )}
                        {players > 0 ? (
                          <span className="absolute bottom-1 right-1.5 rounded-full bg-black/70 px-1.5 text-[0.7rem] font-semibold text-[#ffd23f]">
                            {stripAccents(`${players} joueur${players > 1 ? "s" : ""}`)}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
