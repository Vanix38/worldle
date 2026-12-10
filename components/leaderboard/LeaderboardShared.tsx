"use client";

import { useEffect, useState, type ReactNode } from "react";
import { getParisDateKey } from "@/lib/daily";
import { getLocalPlayer, leaderboardEnabled, PLAYER_CHANGE_EVENT } from "@/lib/leaderboard";
import { stripAccents } from "@/lib/utils";

/** Jour de Paris décalé de `offset` jours (AAAA-MM-JJ). */
export function dayKey(offset: number): string {
  const today = getParisDateKey();
  const [y, m, d] = today.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

/** Jour affiché (Aujourd'hui / Hier) + pseudo du joueur de cet appareil (pour surligner sa ligne). */
export function useLeaderboardDay() {
  const [offset, setOffset] = useState(0);
  const [day, setDay] = useState("");
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => {
    setDay(dayKey(offset));
  }, [offset]);
  useEffect(() => {
    const read = () => setMe(getLocalPlayer()?.pseudo ?? null);
    read();
    window.addEventListener(PLAYER_CHANGE_EVENT, read);
    return () => window.removeEventListener(PLAYER_CHANGE_EVENT, read);
  }, []);
  return { offset, setOffset, day, me };
}

export function DaySelector({ offset, onChange }: { offset: number; onChange: (o: number) => void }) {
  return (
    <div className="flex justify-center gap-1">
      {[0, -1].map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          aria-pressed={offset === o}
          className={`min-h-[2.25rem] rounded-full px-4 text-sm font-semibold transition ${
            offset === o ? "wd-btn-primary" : "text-gray-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          {stripAccents(o === 0 ? "Aujourd'hui" : "Hier")}
        </button>
      ))}
    </div>
  );
}

/** Onglets en pilule (Général / Par univers, modes d'un univers...). */
export function PillTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: { id: T; label: string; icon?: ReactNode; badge?: number }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <nav aria-label={stripAccents(label)} className="flex justify-center">
      <ul className="inline-flex max-w-full flex-wrap justify-center gap-1 rounded-3xl border border-white/10 bg-gray-950/70 p-1">
        {tabs.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              onClick={() => onChange(t.id)}
              aria-pressed={value === t.id}
              className={`inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition ${
                value === t.id ? "wd-btn-primary" : "text-gray-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {t.icon}
              {stripAccents(t.label)}
              {t.badge ? <span className="text-xs opacity-70">{t.badge}</span> : null}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const MEDALS = ["🥇", "🥈", "🥉"];

export interface RankingColumn<R> {
  header: string;
  cell: (row: R) => ReactNode;
  /** Colonne cachée sur petit écran. */
  wide?: boolean;
}

/** Tableau de classement : rang (médailles), pseudo, puis les colonnes données. */
export function RankingTable<R extends { rank: number; pseudo: string }>({
  rows,
  error,
  me,
  columns,
  empty,
  subline,
}: {
  /** Affiché sous le pseudo sur mobile seulement (à la place des colonnes `wide`). */
  subline?: (row: R) => ReactNode;
  rows: R[] | null;
  error: string | null;
  me: string | null;
  columns: RankingColumn<R>[];
  empty: ReactNode;
}) {
  if (!leaderboardEnabled) {
    return <p className="py-8 text-center text-gray-400">{stripAccents("Classement indisponible.")}</p>;
  }
  if (error) return <p className="py-8 text-center text-red-300">{stripAccents(error)}</p>;
  if (rows === null) return <p className="py-8 text-center text-gray-400">{stripAccents("Chargement…")}</p>;
  if (rows.length === 0) return <p className="py-8 text-center text-gray-400">{empty}</p>;
  return (
    <table className="w-full border-separate border-spacing-y-1 text-left text-sm">
      <thead>
        <tr className="text-xs uppercase tracking-wide text-gray-400">
          <th className="w-12 px-2 py-1 text-center">#</th>
          <th className="px-2 py-1">{stripAccents("Pseudo")}</th>
          {columns.map((c) => (
            <th key={c.header} className={`px-1.5 py-1 text-right ${c.wide ? "hidden sm:table-cell" : ""}`}>
              {stripAccents(c.header)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const mine = me !== null && r.pseudo.toLowerCase() === me.toLowerCase();
          return (
            <tr
              key={`${r.pseudo}-${i}`}
              className={mine ? "bg-white/20 font-bold text-white" : "bg-gray-950/60 text-gray-200"}
            >
              <td className="rounded-l-lg px-2 py-2 text-center font-bold">
                {r.rank <= 3 ? MEDALS[r.rank - 1] : r.rank}
              </td>
              <td className="max-w-[10rem] truncate px-2 py-2 font-semibold sm:max-w-none">
                {r.pseudo}
                {subline ? <div className="truncate text-xs font-normal sm:hidden">{subline(r)}</div> : null}
              </td>
              {columns.map((c, ci) => (
                <td
                  key={c.header}
                  className={`whitespace-nowrap px-2 py-2 text-right tabular-nums ${ci === columns.length - 1 ? "rounded-r-lg" : ""} ${
                    ci === columns.length - 2 && columns[columns.length - 1].wide ? "max-sm:rounded-r-lg" : ""
                  } ${
                    c.wide ? "hidden sm:table-cell" : ""
                  }`}
                >
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
