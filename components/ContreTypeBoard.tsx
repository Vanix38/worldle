"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FaCheck, FaRedo, FaTimes, FaTrophy } from "react-icons/fa";
import type { ContreTypeData, ContreTypeRound } from "@/types/contretype";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { makeContreTypeRound } from "@/lib/contretype";
import { setupPageHref } from "@/lib/setup-return";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

const BEST_KEY = "worlddle-contretype-best";
/** Pause avant la manche suivante, le temps de lire les types et les multiplicateurs. */
const NEXT_DELAY_MS = 1700;
/** Un Pokémon déjà vu ne revient pas avant ce nombre de manches. */
const RECENT_COUNT = 50;

/** Couleurs des types [fond, texte]. */
const TYPE_COLORS: Record<string, [string, string]> = {
  Normal: ["#9fa19f", "#111"],
  Combat: ["#ff8000", "#111"],
  Vol: ["#81b9ef", "#111"],
  Poison: ["#9141cb", "#fff"],
  Sol: ["#915121", "#fff"],
  Roche: ["#afa981", "#111"],
  Insecte: ["#91a119", "#111"],
  Spectre: ["#704170", "#fff"],
  Acier: ["#60a1b8", "#111"],
  Feu: ["#e62829", "#fff"],
  Eau: ["#2980ef", "#fff"],
  Plante: ["#3fa129", "#111"],
  "Électrik": ["#fac000", "#111"],
  Psy: ["#ef4179", "#111"],
  Glace: ["#3dcef3", "#111"],
  Dragon: ["#5060e1", "#fff"],
  "Ténèbres": ["#624d4e", "#fff"],
  "Fée": ["#ef70ef", "#111"],
};

const FACTOR_LABELS: Record<number, string> = { 0: "×0", 0.25: "×¼", 0.5: "×½", 1: "×1", 2: "×2", 4: "×4" };

function readBest(universeId: string): number {
  try {
    return Number((JSON.parse(localStorage.getItem(BEST_KEY) || "{}") as Record<string, number>)[universeId]) || 0;
  } catch {
    return 0;
  }
}

function writeBest(universeId: string, best: number) {
  try {
    const all = JSON.parse(localStorage.getItem(BEST_KEY) || "{}") as Record<string, number>;
    all[universeId] = best;
    localStorage.setItem(BEST_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible
  }
}

function TypeBadge({ type }: { type: string }) {
  const [background, color] = TYPE_COLORS[type] ?? ["#374151", "#fff"];
  return (
    <span className="inline-block rounded-full px-3 py-0.5 text-sm font-bold" style={{ background, color }}>
      {stripAccents(type)}
    </span>
  );
}

interface ContreTypeBoardProps {
  universeId: string;
  data: ContreTypeData;
  modes?: GameModes | null;
}

/**
 * Mode « Contre-type » (toujours libre) : un Pokémon, quatre attaques de types différents ; laquelle
 * est la plus efficace ? Une série jusqu'à la première erreur, record gardé sur l'appareil.
 * Les types du Pokémon ne s'affichent qu'avec la réponse.
 */
export function ContreTypeBoard({ universeId, data, modes }: ContreTypeBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, progressField, hydrated } = useSpoilerProgress();
  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);

  const [round, setRound] = useState<ContreTypeRound | null>(null);
  const [answer, setAnswer] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [isRecord, setIsRecord] = useState(false);
  const recent = useRef<string[]>([]);

  useEffect(() => setBest(readBest(universeId)), [universeId]);

  const nextRound = useCallback(() => {
    const skip = new Set(recent.current.slice(-Math.min(RECENT_COUNT, Math.floor(playableCharacters.length / 2))));
    const pool = playableCharacters.filter((c) => !skip.has(c.id));
    let made: ContreTypeRound | null = null;
    for (let tries = 0; tries < 50 && !made && pool.length > 0; tries++) {
      made = makeContreTypeRound(pool[Math.floor(Math.random() * pool.length)], data);
    }
    if (made) recent.current = [...recent.current, made.characterId].slice(-RECENT_COUNT);
    setAnswer(null);
    setRound(made);
  }, [playableCharacters, data]);

  const restart = useCallback(() => {
    setScore(0);
    setIsRecord(false);
    nextRound();
  }, [nextRound]);

  // Première manche, une fois les réglages (générations) relus.
  useEffect(() => {
    if (hydrated && !round) nextRound();
  }, [hydrated, round, nextRound]);

  const correct = round !== null && answer !== null ? answer === round.bestIndex : null;
  const over = correct === false;

  useEffect(() => {
    if (!correct) return;
    const timer = window.setTimeout(nextRound, NEXT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [correct, nextRound]);

  const target = round ? byId.get(round.characterId) : undefined;
  const image = useCharacterImage(universeId, round?.characterId ?? "");

  const choose = (index: number) => {
    if (!round || answer !== null) return;
    setAnswer(index);
    if (index !== round.bestIndex) return;
    const nextScore = score + 1;
    setScore(nextScore);
    if (nextScore > best) {
      setBest(nextScore);
      setIsRecord(true);
      writeBest(universeId, nextScore);
    }
  };

  if (!round || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && playableCharacters.length === 0 ? "Aucun Pokémon disponible avec tes réglages." : "Chargement…")}
      </p>
    );
  }

  const bestOption = round.options[round.bestIndex];

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex w-full max-w-xl items-center justify-between gap-2 whitespace-nowrap text-sm text-gray-300">
        <span>
          {stripAccents("Série :")} <strong className="text-white">{score}</strong>
        </span>
        {progressField ? (
          <Link
            href={setupPageHref(universeId, `/contretype/${universeId}`)}
            className="inline-flex min-h-[2.75rem] items-center text-[var(--acc-link)] transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
          >
            {stripAccents(progressField.key === "generation" ? "Générations" : "Réglages")}
          </Link>
        ) : null}
        <span className="inline-flex items-center gap-1.5">
          <FaTrophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
          {stripAccents("Record :")} <strong className="text-white">{best}</strong>
        </span>
      </div>

      <div
        className={`flex w-full max-w-xl items-center gap-3 rounded-2xl border-2 bg-gray-950/85 p-3 text-center sm:flex-col sm:gap-2 sm:p-4 shadow-2xl shadow-black/50 ${
          correct === null ? "border-white/15" : correct ? "border-emerald-400" : "border-red-400"
        }`}
      >
        <div className="h-32 w-32 shrink-0 sm:h-56 sm:w-56">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={target.id}
              src={image}
              alt={stripAccents(target.name)}
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-contain"
            />
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
          <p className="max-w-full break-words text-xl font-bold text-white sm:text-2xl">{stripAccents(target.name)}</p>
          <div className="flex min-h-[2.5rem] flex-wrap items-center justify-center gap-2 sm:min-h-[1.75rem]">
            {answer === null ? (
              <span className="text-sm text-gray-400">{stripAccents("Quelle attaque est la plus efficace ?")}</span>
            ) : (
              round.types.map((t) => <TypeBadge key={t} type={t} />)
            )}
          </div>
        </div>
      </div>

      <div className="grid w-full max-w-xl grid-cols-2 gap-2 sm:gap-3">
        {round.options.map((option, i) => {
          const isBest = i === round.bestIndex;
          const state = answer === null ? "idle" : isBest ? "right" : i === answer ? "wrong" : "other";
          return (
            <button
              key={`${round.characterId}-${option.type}`}
              type="button"
              disabled={answer !== null}
              onClick={() => choose(i)}
              className={`flex min-h-[4.25rem] items-center justify-between gap-1.5 rounded-xl border-2 px-2.5 py-2 text-left sm:px-3.5 sm:py-2.5 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 ${
                state === "idle"
                  ? "border-white/20 bg-gray-950/85 hover:border-white/60 hover:bg-gray-900"
                  : state === "right"
                    ? "border-emerald-400 bg-emerald-900/70"
                    : state === "wrong"
                      ? "border-red-400 bg-red-950/80"
                      : "border-white/10 bg-gray-950/85"
              }`}
            >
              <span className="flex min-w-0 flex-col items-start gap-1">
                <span className="text-sm font-semibold leading-tight text-white sm:text-base">{stripAccents(option.move)}</span>
                <TypeBadge type={option.type} />
              </span>
              {answer !== null ? (
                <span className="inline-flex shrink-0 flex-col items-center gap-1 text-lg sm:flex-row sm:gap-1.5 sm:text-xl font-bold tabular-nums text-white">
                  {state === "right" ? (
                    <FaCheck className="h-4 w-4 text-emerald-300" aria-label={stripAccents("bonne réponse")} />
                  ) : state === "wrong" ? (
                    <FaTimes className="h-4 w-4 text-red-300" aria-label={stripAccents("ta réponse")} />
                  ) : null}
                  {FACTOR_LABELS[option.factor] ?? `×${option.factor}`}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {over ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-3 rounded-2xl border-2 border-red-400/50 bg-red-950/80 px-4 py-4 text-center" role="status">
          <p className="text-lg text-gray-100">
            {stripAccents(
              `Raté ! Il fallait choisir ${bestOption.move} (${bestOption.type}). Série de ${score}${isRecord ? " : nouveau record !" : "."}`
            )}
          </p>
          <Button type="button" onClick={restart}>
            <span className="inline-flex items-center gap-2">
              <FaRedo className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Rejouer")}
            </span>
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      ) : (
        <p className="text-center text-xs text-gray-400">
          {stripAccents("Seul le type de l'attaque compte, pas sa puissance.")}
        </p>
      )}
    </div>
  );
}
