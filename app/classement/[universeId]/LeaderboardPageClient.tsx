"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaTrophy } from "react-icons/fa";
import type { GameModeKind } from "@/types/game-modes";
import { getParisDateKey, formatDailyDate } from "@/lib/daily";
import {
  formatDuration,
  getDailyLeaderboard,
  getLocalPlayer,
  leaderboardEnabled,
  type LeaderboardRow,
} from "@/lib/leaderboard";
import { getUniverseSkin } from "@/lib/universe-skin";
import { stripAccents } from "@/lib/utils";
import { GameModeIcon, gameModeLabel } from "@/components/GameModeSwitch";

interface LeaderboardPageClientProps {
  universeId: string;
  name: string;
  backgroundImage: string | null;
  kinds: { kind: GameModeKind; href: string }[];
}

/** Jour de Paris décalé de `offset` jours. */
function dayKey(offset: number): string {
  const today = getParisDateKey();
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + offset));
  return date.toISOString().slice(0, 10);
}

const MEDALS = ["🥇", "🥈", "🥉"];

export function LeaderboardPageClient({ universeId, name, backgroundImage, kinds }: LeaderboardPageClientProps) {
  const skin = getUniverseSkin(universeId);
  const [offset, setOffset] = useState(0);
  const [kind, setKind] = useState<GameModeKind>(kinds[0]?.kind ?? "dle");
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState("");
  const [me, setMe] = useState<string | null>(null);

  useEffect(() => {
    setDay(dayKey(offset));
    setMe(getLocalPlayer()?.pseudo ?? null);
  }, [offset]);

  useEffect(() => {
    if (!day || !leaderboardEnabled) return;
    let cancelled = false;
    setRows(null);
    setError(null);
    getDailyLeaderboard(universeId, day)
      .then((r) => !cancelled && setRows(r))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [universeId, day]);

  const countByKind = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.mode, (m.get(r.mode) ?? 0) + 1);
    return m;
  }, [rows]);
  const visible = (rows ?? []).filter((r) => r.mode === kind);
  const current = kinds.find((k) => k.kind === kind);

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
              href={current?.href ?? `/game/${universeId}`}
              className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-[var(--acc-link)] transition hover:text-white"
            >
              {stripAccents("← Jouer")}
            </Link>
          </div>
          <h1 className="wd-title order-first min-w-0 basis-full truncate py-1 text-center text-xl sm:order-none sm:basis-auto sm:flex-[2] sm:text-3xl">
            {stripAccents(name)}
          </h1>
          <div className="flex min-w-0 flex-1 justify-end" aria-hidden />
        </header>

        <h2 className="mb-4 flex items-center justify-center gap-2 text-center font-display text-lg font-bold uppercase tracking-[0.08em] text-white">
          <FaTrophy className="h-4 w-4 text-[#ffd23f]" aria-hidden />
          {stripAccents("Classement du défi du jour")}
        </h2>

        <div className="mb-3 flex justify-center gap-1">
          {[0, -1].map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setOffset(o)}
              aria-pressed={offset === o}
              className={`min-h-[2.25rem] rounded-full px-4 text-sm font-semibold transition ${
                offset === o ? "wd-btn-primary" : "text-gray-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {stripAccents(o === 0 ? "Aujourd'hui" : "Hier")}
            </button>
          ))}
        </div>

        {kinds.length > 1 ? (
          <nav aria-label={stripAccents("Modes")} className="mb-4 flex justify-center">
            <ul className="inline-flex max-w-full flex-wrap justify-center gap-1 rounded-full border border-white/10 bg-gray-950/70 p-1">
              {kinds.map((k) => (
                <li key={k.kind}>
                  <button
                    type="button"
                    onClick={() => setKind(k.kind)}
                    aria-pressed={kind === k.kind}
                    className={`inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition ${
                      kind === k.kind ? "wd-btn-primary" : "text-gray-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <GameModeIcon kind={k.kind} />
                    {stripAccents(gameModeLabel(k.kind))}
                    {countByKind.get(k.kind) ? (
                      <span className="text-xs opacity-70">{countByKind.get(k.kind)}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}

        <section className="wd-panel p-3 sm:p-4">
          <p className="mb-3 text-center text-sm text-gray-400">
            {day ? stripAccents(`Défi du ${formatDailyDate(day)} · classé par essais, puis par temps`) : null}
          </p>
          {!leaderboardEnabled ? (
            <p className="py-8 text-center text-gray-400">{stripAccents("Classement indisponible.")}</p>
          ) : error ? (
            <p className="py-8 text-center text-red-300">{stripAccents(error)}</p>
          ) : rows === null ? (
            <p className="py-8 text-center text-gray-400">{stripAccents("Chargement…")}</p>
          ) : visible.length === 0 ? (
            <p className="py-8 text-center text-gray-400">
              {stripAccents("Personne n'a encore réussi ce défi. ")}
              {offset === 0 && current ? (
                <Link href={current.href} className="font-semibold text-[var(--acc-link,#a99bff)] hover:text-white">
                  {stripAccents("Sois le premier !")}
                </Link>
              ) : null}
            </p>
          ) : (
            <table className="w-full border-separate border-spacing-y-1 text-left text-sm">
              <thead>
                <tr className="text-xs uppercase tracking-wide text-gray-400">
                  <th className="w-14 px-2 py-1 text-center">#</th>
                  <th className="px-2 py-1">{stripAccents("Pseudo")}</th>
                  <th className="px-2 py-1 text-right">{stripAccents("Essais")}</th>
                  <th className="px-2 py-1 text-right">{stripAccents("Temps")}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, i) => {
                  const mine = me !== null && r.pseudo.toLowerCase() === me.toLowerCase();
                  return (
                    <tr
                      key={`${r.pseudo}-${i}`}
                      className={mine ? "bg-[var(--acc-link,#a99bff)]/20 text-white" : "bg-gray-950/60 text-gray-200"}
                    >
                      <td className="rounded-l-lg px-2 py-2 text-center font-bold">
                        {r.rank <= 3 ? MEDALS[r.rank - 1] : r.rank}
                      </td>
                      <td className="px-2 py-2 font-semibold">{r.pseudo}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{r.attempts}</td>
                      <td className="rounded-r-lg px-2 py-2 text-right tabular-nums">{formatDuration(r.durationMs)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
