"use client";

import { useEffect, useState } from "react";
import { FaCalendarDay, FaCheck, FaInfinity, FaLock, FaRedo } from "react-icons/fa";
import type { DailyInfo } from "@/hooks/useDailyGame";
import { formatDailyDate, msUntilParisMidnight } from "@/lib/daily";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";

function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 60_000);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
}

function useCountdown(): string {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(msUntilParisMidnight());
    tick();
    const timer = window.setInterval(tick, 20_000);
    return () => window.clearInterval(timer);
  }, []);
  return left === null ? "" : formatCountdown(left);
}

/**
 * Onglets « Défi du jour » / « Mode infini » au-dessus de chaque plateau.
 * Le mode infini est verrouillé tant que le défi du jour n'est pas terminé.
 */
export function DailyModeBar({ daily, className }: { daily: DailyInfo | null; className?: string }) {
  const countdown = useCountdown();
  if (!daily) return null;
  const { mode, setMode, dateKey, dailyDone, dailyWon } = daily;

  const tab =
    "inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500";
  const active = "wd-btn-primary";
  const idle = "font-medium text-gray-300 hover:bg-white/10 hover:text-white";

  let status: string;
  if (mode === "daily") {
    status = dailyDone
      ? `${dailyWon ? "Défi du jour réussi" : "Défi du jour terminé"} · prochain dans ${countdown}`
      : `Défi du ${formatDailyDate(dateKey)} · le même pour tout le monde`;
  } else {
    status = `Parties aléatoires à volonté · prochain défi dans ${countdown}`;
  }

  return (
    <div className={`flex flex-col items-center gap-1.5 ${className ?? ""}`}>
      <div
        role="tablist"
        aria-label={stripAccents("Défi du jour ou mode infini")}
        className="inline-flex gap-1 rounded-full border border-white/10 bg-gray-950/70 p-1 shadow-lg shadow-black/30 backdrop-blur"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "daily"}
          onClick={() => setMode("daily")}
          className={`${tab} ${mode === "daily" ? active : idle}`}
        >
          {dailyDone ? (
            <FaCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden />
          ) : (
            <FaCalendarDay className="h-3.5 w-3.5 shrink-0" aria-hidden />
          )}
          {stripAccents("Défi du jour")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "infinite"}
          aria-disabled={!dailyDone}
          disabled={!dailyDone}
          title={dailyDone ? undefined : stripAccents("Termine le défi du jour pour débloquer le mode infini")}
          onClick={() => setMode("infinite")}
          className={`${tab} ${mode === "infinite" ? active : idle} disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-gray-300`}
        >
          {dailyDone ? (
            <FaInfinity className="h-3.5 w-3.5 shrink-0" aria-hidden />
          ) : (
            <FaLock className="h-3 w-3 shrink-0" aria-hidden />
          )}
          {stripAccents("Mode infini")}
        </button>
      </div>
      <p className="text-center text-xs text-gray-400">{stripAccents(status)}</p>
    </div>
  );
}

/**
 * Bouton de fin de partie : « Nouvelle partie » en mode infini,
 * « Jouer en mode infini » quand on vient de finir le défi du jour.
 */
export function NextGameButton({
  daily,
  onNewGame,
  className,
}: {
  daily: DailyInfo | null;
  onNewGame: () => void;
  className?: string;
}) {
  const fromDaily = daily?.mode === "daily";
  return (
    <Button
      type="button"
      variant="primary"
      className={className}
      onClick={() => (fromDaily ? daily!.setMode("infinite") : onNewGame())}
    >
      <span className="inline-flex items-center gap-2">
        {fromDaily ? (
          <FaInfinity className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <FaRedo className="h-3.5 w-3.5" aria-hidden />
        )}
        {stripAccents(fromDaily ? "Jouer en mode infini" : "Nouvelle partie")}
      </span>
    </Button>
  );
}
