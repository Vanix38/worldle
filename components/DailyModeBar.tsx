"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaCalendarDay, FaInfinity, FaRedo, FaTrophy } from "react-icons/fa";
import type { DailyInfo } from "@/hooks/useDailyGame";
import { formatDailyDate, msUntilParisMidnight } from "@/lib/daily";
import { formatDuration } from "@/lib/leaderboard";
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
 * Bandeau au-dessus de chaque plateau : « Défi du jour » tant qu'il n'est pas terminé,
 * puis « Mode infini » (sans retour possible au défi avant minuit).
 */
export function DailyModeBar({ daily, className }: { daily: DailyInfo | null; className?: string }) {
  const countdown = useCountdown();
  if (!daily) return null;
  const { mode, dateKey, dailyDone, dailyWon } = daily;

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
      <span className="wd-btn-primary inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-full px-4 text-sm font-semibold shadow-lg shadow-black/30">
        {mode === "daily" ? (
          <FaCalendarDay className="h-3.5 w-3.5 shrink-0" aria-hidden />
        ) : (
          <FaInfinity className="h-3.5 w-3.5 shrink-0" aria-hidden />
        )}
        {stripAccents(mode === "daily" ? "Défi du jour" : "Mode infini")}
      </span>
      <p className="text-center text-xs text-gray-400">
        {stripAccents(status)}
        {daily.ranking ? (
          <>
            {" · "}
            <Link
              href={`/classement/${daily.ranking.themeId}`}
              className="font-semibold text-[var(--acc-link,#a99bff)] hover:text-white"
            >
              {stripAccents("Classement")}
            </Link>
          </>
        ) : null}
      </p>
      {mode === "daily" || (dailyWon && !daily.ranking?.result) ? (
        <DailyRankingCard daily={daily} className="mt-2" />
      ) : null}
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

/**
 * Après un défi du jour réussi : demande un pseudo (une seule fois, gardé ensuite), envoie le
 * résultat et affiche la place obtenue. Rien si le classement est désactivé.
 */
export function DailyRankingCard({ daily, className }: { daily: DailyInfo | null; className?: string }) {
  const [pseudo, setPseudo] = useState("");
  const ranking = daily?.ranking;
  if (!daily || !daily.dailyWon || !ranking) return null;
  const href = `/classement/${ranking.themeId}`;

  let body: React.ReactNode;
  if (ranking.result) {
    const { rank, total, durationMs } = ranking.result;
    body = (
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-gray-200">
        <FaTrophy className="h-4 w-4 text-[#ffd23f]" aria-hidden />
        <span>
          {stripAccents(`${rank === 1 ? "1er" : `${rank}e`} sur ${total} · ${formatDuration(durationMs)}`)}
          {ranking.player ? (
            <span className="text-gray-400">{stripAccents(` (${ranking.player.pseudo})`)}</span>
          ) : null}
        </span>
        <Link href={href} className="font-semibold text-[var(--acc-link,#a99bff)] hover:text-white">
          {stripAccents("Voir le classement")}
        </Link>
      </p>
    );
  } else if (ranking.unranked) {
    body = (
      <p className="text-center text-sm text-gray-400">
        {stripAccents("Défi commencé hors connexion : il n'est pas classé.")}{" "}
        <Link href={href} className="font-semibold text-[var(--acc-link,#a99bff)] hover:text-white">
          {stripAccents("Classement")}
        </Link>
      </p>
    );
  } else if (!ranking.player) {
    body = (
      <form
        className="flex w-full flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (pseudo.trim().length >= 3) ranking.submit(pseudo);
        }}
      >
        <label htmlFor="daily-pseudo" className="text-center text-sm text-gray-200">
          {stripAccents("Choisis un pseudo pour entrer dans le classement du jour")}
        </label>
        <div className="flex gap-2">
          <input
            id="daily-pseudo"
            value={pseudo}
            onChange={(e) => setPseudo(e.target.value)}
            maxLength={20}
            minLength={3}
            autoComplete="nickname"
            placeholder={stripAccents("Ton pseudo")}
            className="min-h-[2.75rem] min-w-0 flex-1 rounded-xl border border-white/15 bg-gray-950/80 px-3 text-white placeholder:text-gray-500 focus:border-ocean-500 focus:outline-none"
          />
          <Button type="submit" variant="primary" disabled={ranking.pending || pseudo.trim().length < 3}>
            {stripAccents(ranking.pending ? "Envoi…" : "Valider")}
          </Button>
        </div>
      </form>
    );
  } else {
    body = (
      <p className="text-center text-sm text-gray-300">
        {ranking.pending ? stripAccents("Envoi du résultat…") : null}
        {!ranking.pending && ranking.error ? (
          <button type="button" className="font-semibold text-[var(--acc-link,#a99bff)] hover:text-white" onClick={() => ranking.submit()}>
            {stripAccents("Réessayer")}
          </button>
        ) : null}
      </p>
    );
  }

  return (
    <div className={`w-full max-w-md rounded-2xl border border-white/10 bg-gray-950/70 px-4 py-3 ${className ?? ""}`}>
      {body}
      {ranking.error ? <p className="mt-2 text-center text-sm text-red-300">{stripAccents(ranking.error)}</p> : null}
    </div>
  );
}
