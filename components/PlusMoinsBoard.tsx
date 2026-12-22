"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaArrowDown, FaArrowUp, FaRedo, FaTrophy } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { StatDef, StatsData } from "@/types/stats";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

const BEST_KEY = "worlddle-plusmoins-best";
/** Pause avant la manche suivante, le temps de voir la valeur révélée. */
const NEXT_DELAY_MS = 1300;

interface Round {
  stat: StatDef;
  leftId: string;
  rightId: string;
}

interface PlusMoinsBoardProps {
  universeId: string;
  data: StatsData;
  modes?: GameModes | null;
}

function formatValue(value: number, stat: StatDef): string {
  const decimals = stat.decimals ?? (Number.isInteger(value) ? 0 : 1);
  return value.toLocaleString("fr-FR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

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

const pickOne = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

function ChampionCard({
  universeId,
  character,
  value,
  state,
}: {
  universeId: string;
  character: Character;
  value: string | null;
  state: "known" | "hidden" | "right" | "wrong";
}) {
  const image = useCharacterImage(universeId, character.id);
  const ring =
    state === "right"
      ? "border-emerald-400 shadow-emerald-500/30"
      : state === "wrong"
        ? "border-red-400 shadow-red-500/30"
        : "border-white/15 shadow-black/50";
  return (
    <div className={`flex min-w-0 flex-1 flex-col items-center gap-2 rounded-2xl border-2 bg-gray-950/85 p-3 shadow-2xl ${ring}`}>
      <div className="relative aspect-square w-full max-w-[11rem] overflow-hidden rounded-xl bg-gray-900">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" draggable={false} className="pointer-events-none h-full w-full select-none object-cover object-top" />
        ) : null}
      </div>
      <p className="w-full truncate text-center font-semibold text-white sm:text-lg">{stripAccents(character.name)}</p>
      <p
        className={`min-h-[2.25rem] text-center text-2xl font-bold tabular-nums sm:text-3xl ${
          state === "hidden" ? "text-gray-500" : state === "wrong" ? "text-red-300" : state === "right" ? "text-emerald-300" : "text-white"
        }`}
      >
        {value ?? "?"}
      </p>
    </div>
  );
}

/**
 * Mode « Plus ou moins » (toujours libre) : deux persos, une statistique ; le second en a-t-il plus
 * ou moins que le premier ? Une série jusqu'à la première erreur, record gardé sur l'appareil.
 */
export function PlusMoinsBoard({ universeId, data, modes }: PlusMoinsBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();

  const pool = useMemo(
    () => playableCharacters.filter((c) => data.characters[c.id]),
    [playableCharacters, data.characters]
  );
  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);

  const [round, setRound] = useState<Round | null>(null);
  const [answer, setAnswer] = useState<"plus" | "moins" | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);

  useEffect(() => setBest(readBest(universeId)), [universeId]);

  /** Manche suivante : nouvelle stat, nouveau perso à droite (valeur différente de celle de gauche). */
  const makeRound = useCallback(
    function makeRound(leftId?: string): Round | null {
      if (pool.length < 2) return null;
      for (let tries = 0; tries < 200; tries++) {
        const stat = pickOne(data.stats);
        const left = leftId ?? pickOne(pool).id;
        const right = pickOne(pool).id;
        const a = data.characters[left]?.[stat.key];
        const b = data.characters[right]?.[stat.key];
        if (right === left || typeof a !== "number" || typeof b !== "number" || a === b) continue;
        return { stat, leftId: left, rightId: right };
      }
      // Perso de gauche sans assez de valeurs comparables (stats incomplètes) : nouvelle paire.
      return leftId ? makeRound() : null;
    },
    [pool, data]
  );

  const restart = useCallback(() => {
    setScore(0);
    setOver(false);
    setAnswer(null);
    setRound(makeRound());
  }, [makeRound]);

  useEffect(() => {
    if (hydrated && !round) setRound(makeRound());
  }, [hydrated, round, makeRound]);

  const left = round ? byId.get(round.leftId) : undefined;
  const right = round ? byId.get(round.rightId) : undefined;
  const leftValue = round ? data.characters[round.leftId]?.[round.stat.key] : undefined;
  const rightValue = round ? data.characters[round.rightId]?.[round.stat.key] : undefined;
  const correct =
    answer && typeof leftValue === "number" && typeof rightValue === "number"
      ? (answer === "plus") === rightValue > leftValue
      : null;

  const choose = (choice: "plus" | "moins") => {
    if (!round || answer || over || typeof leftValue !== "number" || typeof rightValue !== "number") return;
    setAnswer(choice);
    const ok = (choice === "plus") === rightValue > leftValue;
    if (ok) {
      const nextScore = score + 1;
      setScore(nextScore);
      if (nextScore > best) {
        setBest(nextScore);
        writeBest(universeId, nextScore);
      }
      window.setTimeout(() => {
        setAnswer(null);
        setRound((r) => (r ? makeRound(r.rightId) : makeRound()));
      }, NEXT_DELAY_MS);
    } else {
      setOver(true);
    }
  };

  if (!round || !left || !right || typeof leftValue !== "number" || typeof rightValue !== "number") {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && pool.length < 2 ? "Pas assez de personnages disponibles à ta progression." : "Chargement…")}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Série :")} <strong className="text-white">{score}</strong>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FaTrophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
          {stripAccents("Record :")} <strong className="text-white">{best}</strong>
        </span>
      </div>

      <div className="w-full max-w-xl rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-3 text-center shadow-xl shadow-black/40">
        <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Statistique")}</p>
        <p className="wd-title text-xl sm:text-2xl">{stripAccents(round.stat.label)}</p>
      </div>

      <div className="flex w-full max-w-xl items-stretch gap-3">
        <ChampionCard universeId={universeId} character={left} value={formatValue(leftValue, round.stat)} state="known" />
        <ChampionCard
          universeId={universeId}
          character={right}
          value={answer ? formatValue(rightValue, round.stat) : null}
          state={answer ? (correct ? "right" : "wrong") : "hidden"}
        />
      </div>

      {over ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-3 rounded-2xl border-2 border-red-400/50 bg-red-950/60 px-4 py-4 text-center">
          <p className="text-lg text-gray-100">
            {stripAccents(
              `Raté ! ${right.name} a ${rightValue > leftValue ? "plus" : "moins"} que ${left.name}. Série de ${score}${
                score > 0 && score >= best ? " : nouveau record !" : "."
              }`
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
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <p className="text-center text-gray-200">
            {stripAccents(`${right.name} en a-t-il plus ou moins que ${left.name} ?`)}
          </p>
          <div className="grid w-full grid-cols-2 gap-3">
            <Button type="button" size="lg" variant="success" disabled={Boolean(answer)} onClick={() => choose("plus")}>
              <span className="inline-flex items-center justify-center gap-2">
                <FaArrowUp className="h-4 w-4" aria-hidden />
                {stripAccents("Plus")}
              </span>
            </Button>
            <Button type="button" size="lg" variant="danger" disabled={Boolean(answer)} onClick={() => choose("moins")}>
              <span className="inline-flex items-center justify-center gap-2">
                <FaArrowDown className="h-4 w-4" aria-hidden />
                {stripAccents("Moins")}
              </span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
