"use client";

import { useEffect, useMemo, useState } from "react";
import { FaArrowRight, FaCheck } from "react-icons/fa";
import type { NenModeData } from "@/types/nen";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { DAILY_SLOTS, DAILY_SLOT_COUNT, dailyRanking, getParisDateKey } from "@/lib/daily";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-nen";

/** Indice (capacités Nen) après ce nombre d'erreurs sur un perso. */
const CLUE_AFTER = 2;

interface NenGameState {
  /** Premier perso (celui du défi du jour). */
  targetId: string;
  /** Persos de la partie, dans l'ordre. */
  ids: string[];
  /** Types proposés pour chaque perso. */
  guesses: string[][];
  /** Perso affiché. */
  round: number;
}

/** Couleur de chaque type (schéma des 6 types de Nen). */
const TYPE_COLORS: Record<string, string> = {
  Renforcement: "#ef4444",
  Transformation: "#a855f7",
  "Matérialisation": "#f59e0b",
  "Spécialisation": "#e5e7eb",
  Manipulation: "#22c55e",
  "Émission": "#38bdf8",
};
const colorOf = (type: string) => TYPE_COLORS[type] ?? "#94a3b8";

function shuffle<T>(list: T[], rand: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Position d'un type sur l'hexagone (en % du carré), sens horaire depuis le haut. */
function hexPoint(index: number, count: number, radius = 38) {
  const angle = (-90 + (360 / count) * index) * (Math.PI / 180);
  return { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) };
}

interface NenGuessBoardProps {
  universeId: string;
  nen: NenModeData;
  modes?: GameModes | null;
}

export function NenGuessBoard({ universeId, nen, modes }: NenGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà fini).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidateIds = useMemo(
    () => playableCharacters.filter((c) => Boolean(nen.targets[c.id])).map((c) => c.id),
    [playableCharacters, nen]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => Boolean(nen.targets[c.id])).map((c) => c.id),
    [dailyPoolCharacters, nen]
  );
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const roundsFor = (ids: string[]) => Math.max(1, Math.min(nen.rounds, ids.length || 1));

  const isSolved = (s: NenGameState, i: number) =>
    (s.guesses[i] ?? []).some((t) => nen.targets[s.ids[i]]?.types.includes(t));
  const isDone = (s: NenGameState) => s.ids.every((_, i) => isSolved(s, i));

  const { state, update, newGame, daily } = useDailyGame<NenGameState>({
    kind: "nen",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand, mode) => {
      // Défi du jour : manches tirées dans le pool commun (le même pour tous).
      const from = mode === "daily" ? dailyCandidateIds : candidateIds;
      const rounds = roundsFor(from);
      const pool = from.filter((id) => id !== targetId);
      let ordered: string[];
      if (mode === "infinite") {
        ordered = shuffle(pool, rand);
      } else {
        // Défi du jour : d'abord les persos du créneau du mode dans le classement du jour, puis
        // un tirage qui évite les premiers persos des autres créneaux (défis des autres modes).
        const ranking = dailyRanking(rankingIds, getParisDateKey(), universeId);
        const slot = DAILY_SLOTS.nen;
        const inPool = new Set(pool);
        const own = ranking.filter((id, i) => i % DAILY_SLOT_COUNT === slot && inPool.has(id));
        const avoid = new Set(ranking.slice(0, DAILY_SLOT_COUNT * 3).filter((_, i) => i % DAILY_SLOT_COUNT !== slot));
        const ownSet = new Set(own);
        const rest = pool.filter((id) => !ownSet.has(id));
        ordered = [
          ...own,
          ...shuffle(rest.filter((id) => !avoid.has(id)), rand),
          ...shuffle(rest.filter((id) => avoid.has(id)), rand),
        ];
      }
      const ids = [targetId, ...ordered.slice(0, rounds - 1)];
      return { targetId, ids, guesses: ids.map(() => []), round: 0 };
    },
    isValid: (s) => Array.isArray(s.ids) && s.ids.length > 0 && s.ids.every((id) => Boolean(nen.targets[id])),
    isFinished: isDone,
    isWon: isDone,
    getAttempts: (s) => s.guesses.reduce((n, g) => n + g.length, 0),
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const round = state ? Math.min(state.round, state.ids.length - 1) : 0;
  const currentId = state?.ids[round];
  const current = currentId ? byId.get(currentId) : undefined;
  const target = currentId ? nen.targets[currentId] : undefined;
  const imageSrc = useCharacterImage(universeId, currentId);

  if (!state || !current || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidateIds.length === 0 ? "Aucun personnage disponible." : "Chargement…")}
      </p>
    );
  }

  const finished = isDone(state);
  const attempts = state.guesses.reduce((n, g) => n + g.length, 0);
  const guesses = state.guesses[round] ?? [];
  const solved = isSolved(state, round);
  const wrong = guesses.filter((t) => !target.types.includes(t)).length;
  const showClue = solved || wrong >= CLUE_AFTER;
  const clue =
    target.abilities.length > 0
      ? target.abilities.join(", ")
      : typeof current.affiliation === "string" || Array.isArray(current.affiliation)
        ? `Affiliation : ${[current.affiliation].flat().join(", ")}`
        : "";
  const isLast = round >= state.ids.length - 1;

  const handleGuess = (type: string) => {
    if (solved || guesses.includes(type)) return;
    const nextGuesses = state.guesses.map((g, i) => (i === round ? [...g, type] : g));
    const next = { ...state, guesses: nextGuesses };
    update(next);
    if (isDone(next)) setVictoryDismissed(false);
  };

  const handleNext = () => {
    if (!solved || isLast) return;
    update({ ...state, round: round + 1 });
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Personnage")}{" "}
          <strong className="text-white">
            {round + 1}/{state.ids.length}
          </strong>
        </span>
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{attempts}</strong>
        </span>
      </div>

      <ol className="flex items-center gap-2" aria-label={stripAccents("Progression")}>
        {state.ids.map((id, i) => {
          const done = isSolved(state, i);
          const tries = state.guesses[i]?.length ?? 0;
          return (
            <li
              key={id}
              className={`h-2.5 w-8 rounded-full ${
                done ? (tries === 1 ? "bg-emerald-400" : tries <= 3 ? "bg-amber-400" : "bg-red-400") : i === round ? "bg-white/70" : "bg-white/15"
              }`}
              title={done ? stripAccents(`${tries} essai${tries > 1 ? "s" : ""}`) : undefined}
            />
          );
        })}
      </ol>

      <div className="relative aspect-square w-full max-w-[21rem] sm:max-w-[26rem]">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
          <polygon
            points={nen.types.map((_, i) => hexPoint(i, nen.types.length)).map((p) => `${p.x},${p.y}`).join(" ")}
            fill="rgba(3,7,18,0.55)"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="0.6"
          />
        </svg>

        <div className="absolute left-1/2 top-1/2 flex w-[40%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5">
          <div
            className="aspect-square w-full overflow-hidden rounded-full border-4 bg-gray-900 shadow-xl shadow-black/60"
            style={{ borderColor: solved ? colorOf(target.types[0]) : "rgba(255,255,255,0.2)" }}
            role="img"
            aria-label={stripAccents(current.name)}
          >
            {imageSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageSrc}
                alt=""
                draggable={false}
                className="pointer-events-none h-full w-full select-none object-cover object-top"
              />
            ) : null}
          </div>
        </div>

        {nen.types.map((type, i) => {
          const p = hexPoint(i, nen.types.length);
          const tried = guesses.includes(type);
          const ok = target.types.includes(type);
          const reveal = solved && ok;
          const color = colorOf(type);
          let cls = "border-2 bg-gray-950/90 text-white hover:scale-105";
          if (reveal) cls = "border-2 bg-emerald-600 text-white scale-105 shadow-lg shadow-emerald-900/60";
          else if (tried) cls = "border-2 border-red-500/60 bg-red-950/70 text-red-200/70 line-through";
          else if (solved) cls = "border-2 bg-gray-950/70 text-gray-500 opacity-60";
          return (
            <button
              key={type}
              type="button"
              onClick={() => handleGuess(type)}
              disabled={solved || tried}
              className={`absolute w-[7.2rem] -translate-x-1/2 -translate-y-1/2 rounded-full px-2 py-2 text-xs font-semibold transition sm:w-[8.5rem] sm:text-sm ${cls} focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default`}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                borderColor: reveal || tried ? undefined : color,
                boxShadow: !tried && !solved ? `0 0 14px ${color}55` : undefined,
              }}
            >
              <span className="inline-flex items-center gap-1">
                {reveal ? <FaCheck className="h-3 w-3" aria-hidden /> : null}
                {stripAccents(type)}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-2 text-center">
        <p className="wd-title text-2xl sm:text-3xl">{stripAccents(current.name)}</p>
        {showClue && clue ? (
          <p className="max-w-md rounded-lg border border-white/15 bg-gray-950/70 px-3 py-1.5 text-sm text-gray-200">
            <span className="text-gray-400">{stripAccents(target.abilities.length > 0 ? "Capacités : " : "Indice : ")}</span>
            {stripAccents(clue)}
          </p>
        ) : !solved ? (
          <p className="text-sm text-gray-400">
            {stripAccents(
              clue
                ? `Quel est son type de Nen ? Indice dans ${CLUE_AFTER - wrong} erreur${CLUE_AFTER - wrong > 1 ? "s" : ""}`
                : "Quel est son type de Nen ?"
            )}
          </p>
        ) : null}
        {solved && target.types.length > 1 ? (
          <p className="text-sm text-gray-400">
            {stripAccents(`Types acceptés : ${target.types.join(" ou ")}`)}
          </p>
        ) : null}
      </div>

      {solved && !isLast ? (
        <Button type="button" onClick={handleNext}>
          <span className="inline-flex items-center gap-2">
            {stripAccents("Personnage suivant")}
            <FaArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </Button>
      ) : null}

      {finished ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
          <NenRecap state={state} nen={nen} byId={byId} />
          <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
        </div>
      ) : null}

      <Modal
        isOpen={finished && !victoryDismissed}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé les ${state.ids.length} types de Nen en ${attempts} essai${attempts > 1 ? "s" : ""} !`
            )}
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}

function NenRecap({
  state,
  nen,
  byId,
}: {
  state: NenGameState;
  nen: NenModeData;
  byId: Map<string, import("@/types/game").Character>;
}) {
  return (
    <ul className="flex w-full flex-col gap-2" aria-label={stripAccents("Récapitulatif")}>
      {state.ids.map((id, i) => {
        const c = byId.get(id);
        const t = nen.targets[id];
        if (!c || !t) return null;
        const tries = state.guesses[i]?.length ?? 0;
        return (
          <li key={id} className="flex items-center gap-3 rounded-xl border border-white/15 bg-gray-950/70 px-3 py-2">
            <CharacterAvatar character={c} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-medium text-white">{stripAccents(c.name)}</span>
              <span className="text-xs" style={{ color: colorOf(t.types[0]) }}>
                {stripAccents(t.types.join(" / "))}
              </span>
            </div>
            <span className={`text-sm font-semibold ${tries === 1 ? "text-emerald-400" : tries <= 3 ? "text-amber-300" : "text-red-300"}`}>
              {stripAccents(`${tries} essai${tries > 1 ? "s" : ""}`)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
